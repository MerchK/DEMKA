const { app, BrowserWindow, ipcMain, dialog, shell, session, desktopCapturer, net, globalShortcut } = require('electron');
const rec = require('./recorder');
const gamecfg = require('./gamecfg');
const steam = require('./steam');
const friends = require('./friends');
const profile = require('./profileStore');
const settings = require('./settings');
const cleanup = require('./cleanup');
const setupBackground = require('./background');
let back = null, quitting = false;
const { icons } = require('./icons');
const setupUpdater = require('./updater');
let win;
// Не даём запустить вторую копию: она спорит с первой за файлы кэша (ошибка 0x20)
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => { if (back) back.open(); });
const path = require('path');
const fs = require('fs');
const os = require('os');
// Убирает ошибки кэша Chromium в терминале (нет прав на перенос кэша)
app.commandLine.appendSwitch('disk-cache-dir', path.join(os.tmpdir(), 'demo-clipper-cache'));
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

// Окно поверх игры и горячие клавиши (настройки хранятся в ui.json)
const uiFile = () => path.join(app.getPath('userData'), 'ui.json');
let ui = { toggle: 'Control+Alt+Shift+F8', stop: 'Control+Alt+Shift+F9', ontop: true };
const loadUi = () => { try { ui = { ...ui, ...JSON.parse(fs.readFileSync(uiFile(), 'utf8')) }; } catch {} };
// Поверх всех окон только пока открыта игра (и если это включено в настройках)
let gameOpen = false;
const applyTop = () => { if (win && !win.isDestroyed()) win.setAlwaysOnTop(!!ui.ontop && gameOpen, 'screen-saver'); };
// Возврат окна поверх полноэкранной игры: Windows не любит отдавать фокус, поэтому временно ставим окно выше всех и повторяем
function showWin() {
  if (!win || win.isDestroyed()) return;
  const go = () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.setAlwaysOnTop(true, 'screen-saver');
    win.show(); win.moveTop(); win.focus();
    try { app.focus({ steal: true }); } catch {}
  };
  go();
  setTimeout(go, 400);
  setTimeout(() => { if (win && !win.isDestroyed()) { win.flashFrame(false); applyTop(); } }, 900);
}
function toggleWin() { if (!win || win.isDestroyed() || (back && back.isBg())) { if (back) back.open(); return; } if (win.isMinimized() || !win.isVisible() || !win.isFocused()) showWin(); else win.minimize(); }
async function stopAll() { try { await rec.cancel(); } catch {} try { rec.stopPreview(); } catch {} showWin(); }
function applyHotkeys() {
  globalShortcut.unregisterAll();
  const res = {};
  for (const [k, fn] of [['toggle', toggleWin], ['stop', stopAll]]) {
    try { res[k] = !!ui[k] && globalShortcut.register(ui[k], fn); } catch { res[k] = false; }
  }
  return res;
}
function createWindow(bg) {
  const w = win = new BrowserWindow({
    width: 1180, height: 820, minWidth: 640, minHeight: 480, frame: false, show: false, backgroundColor: '#0d0b0c', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false },
  });
  w.on('maximize', () => w.webContents.send('win-state', { max: true }));
  w.on('unmaximize', () => w.webContents.send('win-state', { max: false }));
  if (!bg) {
    w.once('ready-to-show', () => w.show());
    setTimeout(() => { if (!w.isDestroyed() && !w.isVisible()) w.show(); }, 3000);
  }
  // С треем крестик закрывает окно, но не программу. Пока открыта игра или идёт запись, окно только прячется
  w.on('close', e => { if (!quitting && settings.all().tray && (rec.isSpawned() || recording)) { e.preventDefault(); w.hide(); } });
  w.on('closed', () => { if (win === w) win = null; if (back) back.gone(); });
  w.loadFile(path.join(__dirname, 'renderer', 'index.html'), bg ? { query: { bg: '1' } } : undefined);
}

ipcMain.handle('pick', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Демо CS2', extensions: ['dem'] }] });
  return r.canceled ? null : r.filePaths[0];
});

const { Worker } = require('worker_threads');
const parseInWorker = (file, me) => new Promise((res, rej) => {
  const w = new Worker(path.join(__dirname, 'parseWorker.js'), { workerData: { file, me } });
  w.once('message', x => (x.error ? rej(new Error(x.error)) : res(x.ok)));
  w.once('error', rej);
});
ipcMain.handle('parse', async (_e, file) => {
  const me = await steam.me();
  let r;
  try { r = await parseInWorker(file, me); } catch { r = require('./parser').parseDemo(file, me); } // запасной путь, если поток не запустился
  steam.saveMetaFor(file, r);
  try { profile.save(file, r, me, matchTime(file)); } catch {}
  delete r.stats; // в окно статистика идёт отдельно, из сохранённых файлов
  return r;
});

// Профиль: статистика по разобранным демкам
const demosDir = () => path.join(app.getPath('userData'), 'demos');
const matchTime = file => { const m = steam.cached().find(x => file.endsWith(`match_${x.id}.dem`)); return m && m.time ? m.time * 1000 : 0; };
ipcMain.handle('profile-data', async () => {
  const me = await steam.me();
  if (me) profile.remember(me, steam.cached());
  return { me, matches: profile.list(me), history: me ? profile.history(me) : [], missing: me ? profile.missing(me, demosDir()).length : 0 };
});
let scanning = false;
ipcMain.handle('profile-scan', async e => {
  const me = await steam.me();
  if (!me || scanning) return { failed: 0 };
  scanning = true;
  let failed = 0;
  try {
    const files = profile.missing(me, demosDir());
    for (let i = 0; i < files.length; i++) {
      e.sender.send('profile-progress', { i: i + 1, n: files.length });
      try { const r = await parseInWorker(files[i], me); steam.saveMetaFor(files[i], r); profile.save(files[i], r, me, matchTime(files[i])); } catch { failed++; }
    }
  } finally { scanning = false; }
  return { failed };
});
ipcMain.handle('weapon-icons', (_e, keys) => icons(Array.isArray(keys) ? keys : [], gamecfg.gameDir));

// Аватарки Steam. Способы по очереди: API-ключ (если есть steam-key.txt), XML профиля, страница профиля.
const cache = new Map();
const HDR = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36', 'Accept-Language': 'en' };
const get = async u => {
  const o = { headers: HDR, signal: AbortSignal.timeout(12000) };
  try { return await net.fetch(u, o); } catch (e) { try { return await fetch(u, o); } catch { throw e; } }
};

function readKey() {
  for (const f of [path.join(__dirname, 'steam-key.txt'), path.join(app.getPath('userData'), 'steam-key.txt')]) {
    try { const k = fs.readFileSync(f, 'utf8').trim(); if (k) return k; } catch {}
  }
  return process.env.STEAM_API_KEY || null;
}
async function toDataUri(url) {
  const r = await get(url);
  if (!r.ok) throw new Error('аватар: HTTP ' + r.status);
  return 'data:image/jpeg;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64');
}
async function urlsViaKey(ids, key) {
  const r = await get(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${ids.join(',')}`);
  if (!r.ok) throw new Error('Steam API: HTTP ' + r.status + (r.status === 403 ? ' (проверьте ключ)' : ''));
  const o = {};
  for (const p of (await r.json()).response.players) o[p.steamid] = p.avatarfull;
  return o;
}
async function urlViaProfile(id) {
  const r = await get(`https://steamcommunity.com/profiles/${id}/?xml=1`);
  if (r.ok) {
    const m = (await r.text()).match(/<avatarFull>(?:<!\[CDATA\[)?\s*(https?:[^\s\]<]+)/);
    if (m) return m[1];
  } else if (r.status !== 404) throw new Error('профиль: HTTP ' + r.status);
  const r2 = await get(`https://steamcommunity.com/profiles/${id}`);
  if (r2.ok) {
    const h = await r2.text();
    const m = h.match(/<link rel="image_src" href="([^"]+)"/) || h.match(/property="og:image" content="([^"]+)"/);
    if (m) return m[1];
  }
  throw new Error('в профиле не найден аватар');
}
ipcMain.handle('avatars', async (_e, ids) => {
  ids = ids.map(String);
  const out = {}, errs = new Set();
  let urls = {};
  const key = readKey();
  if (key) { try { urls = await urlsViaKey(ids, key); } catch (e) { errs.add(e.message); } }
  await Promise.all(ids.map(async id => {
    if (cache.has(id)) { out[id] = cache.get(id); return; }
    try { const d = await toDataUri(urls[id] || await urlViaProfile(id)); cache.set(id, d); out[id] = d; }
    catch (e) { errs.add((e.cause && e.cause.code) || e.message); }
  }));
  return { map: out, err: [...errs].join('; ') };
});

const OUT = () => settings.outDir();
ipcMain.handle('settings-get', () => ({ ...settings.all(), lang: settings.lang(), dir: OUT(), autostart: false }));
ipcMain.handle('settings-set', (_e, patch) => {
  const v = settings.set(patch);
  if (back) { back.makeTray(); if ('autoMatches' in patch && v.autoMatches) back.autoMatches(); }
  if ('cleanDays' in patch || 'maxClipsGB' in patch) steam.me().then(me => cleanup.run(me)).catch(() => {});
  return { ...v, dir: OUT() };
});
ipcMain.handle('pick-dir', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: OUT() });
  if (!r.canceled) settings.set({ outDir: r.filePaths[0] });
  return OUT();
});
ipcMain.handle('launch', async (_e, demo, res, mode, screen) => {
  fs.mkdirSync(OUT(), { recursive: true }); rec.setLog(path.join(OUT(), 'netcon.log'));
  const r = await rec.launch(demo, res, mode, screen);
  if (r.ok) { gameOpen = true; applyTop(); }
  return r;
});
ipcMain.handle('win-min', () => win && win.minimize());
ipcMain.handle('win-max', () => { if (win) { if (win.isMaximized()) win.unmaximize(); else win.maximize(); } });
ipcMain.handle('win-close', () => win && win.close());
// Звук: системный loopback через Electron, запись делает окно, файл сохраняем здесь
let pending = null;
const audio = {
  start: () => win.webContents.send('audio', 'start'),
  stop: () => new Promise(res => { pending = res; win.webContents.send('audio', 'stop'); setTimeout(() => { if (pending) { pending(null); pending = null; } }, 5000); }),
};
ipcMain.on('audio-data', (_e, buf) => {
  if (!pending) return;
  let f = null;
  if (buf && buf.byteLength) { f = path.join(os.tmpdir(), `dc_audio_${Date.now()}.webm`); fs.writeFileSync(f, Buffer.from(buf)); }
  pending(f); pending = null;
});
let recording = false;
friends.setBusy(() => recording);
ipcMain.handle('record', async (e, o) => {
  win.minimize(); // чтобы окно приложения не попало в кадр
  recording = true; // на время записи передача клипов друзьям и от друзей откладывается
  try { return { ...(await rec.record(o, p => e.sender.send('rec-progress', p), OUT(), o.audio ? audio : null)), dir: OUT() }; }
  catch (err) { return { error: err.message, done: [] }; }
  finally { recording = false; showWin(); }
});
ipcMain.handle('cancel', () => rec.cancel());
ipcMain.handle('preview', async (_e, o) => {
  if (win && !win.isDestroyed()) win.minimize(); // на время предпросмотра окно сворачивается
  try { return await rec.preview(o); } finally { showWin(); }
});
ipcMain.handle('restart-demo', (_e, o) => rec.restartDemo(o));
ipcMain.handle('ui-get', () => ui);
ipcMain.handle('ui-set', (_e, v) => {
  const prev = { ...ui };
  ui = { ...ui, ...v };
  if (ui.toggle && ui.toggle === ui.stop) { ui = prev; return { toggle: false, stop: false }; }
  const res = applyHotkeys();
  for (const k of ['toggle', 'stop']) if (k in v && !res[k]) ui[k] = prev[k]; // занятое сочетание не сохраняем
  applyHotkeys();
  try { fs.writeFileSync(uiFile(), JSON.stringify(ui)); } catch {}
  applyTop();
  return res;
});
ipcMain.handle('preview-stop', () => rec.stopPreview());
ipcMain.handle('xray', (_e, on) => rec.setXray(on));
ipcMain.handle('close-game', async () => { await rec.closeGame(); gameOpen = false; applyTop(); });
const toWin = ch => p => { if (win && !win.isDestroyed()) win.webContents.send(ch, p); };
ipcMain.handle('steam-status', () => steam.status());
ipcMain.handle('steam-qr', () => { steam.startQR(toWin('steam-qr')); });
ipcMain.handle('steam-matches', async () => { const l = await steam.listMatches(); profile.remember(await steam.me(), l); steam.resolveMaps(l, toWin('steam-map')); return l; });
ipcMain.handle('steam-cached', () => { const l = steam.cached(); steam.resolveMaps(l, toWin('steam-map')); return l; });
ipcMain.handle('steam-profile', () => steam.profile());
ipcMain.handle('steam-download', (_e, o) => steam.downloadDemo(o.url, o.id, toWin('steam-dl')));
ipcMain.handle('steam-logout', () => { friends.stop(); return steam.logout(); });
// Друзья
friends.setOnEvent((ch, p) => {
  if (back && back.friendEvent(ch, p)) return; // окно ещё открывается: событие отдадим, когда будет готово
  if (win && !win.isDestroyed()) win.webContents.send(ch, p);
});
ipcMain.handle('fr-start', () => friends.start());
ipcMain.handle('fr-list', () => friends.list());
ipcMain.handle('fr-clips', () => friends.clips(OUT()));
ipcMain.handle('fr-cached', (_e, id) => friends.cachedHistory(id));
ipcMain.handle('fr-reconnect', () => friends.reconnect());
ipcMain.handle('fr-log', () => shell.showItemInFolder(require('./session').logFile()));
ipcMain.handle('fr-show-clip', (_e, file) => { if (friends.clips(OUT()).some(c => c.file === file)) shell.showItemInFolder(file); });
ipcMain.handle('app-version', () => require('./package.json').version + ' · ' + __dirname);
const safe = fn => async (_e, ...a) => { try { return (await fn(...a)) || {}; } catch (err) { return { error: err.message }; } };
ipcMain.handle('fr-like', (_e, friend, id, on) => friends.like(friend, id, on));
ipcMain.handle('fr-viewed', (_e, friend, id) => friends.viewed(friend, id));
ipcMain.handle('fr-seen', (_e, friend, time) => friends.seenChat(friend, time));
ipcMain.handle('fr-moments', () => friends.moments());
ipcMain.handle('fr-history', safe(async id => ({ list: await friends.history(id) })));
ipcMain.handle('fr-read', (_e, id) => friends.markRead(id));
ipcMain.handle('fr-text', safe((id, t) => friends.sendText(id, t)));
ipcMain.handle('fr-send-clip', safe((id, file) => friends.sendClip(id, file, OUT())));
ipcMain.handle('fr-show', (_e, friend, id, mine) => { const p = friends.pathOf(friend, id, mine); if (p) shell.showItemInFolder(p); });
ipcMain.handle('p2p-request', safe(async (friend, id, sdp, q) => ({ rid: await friends.request(friend, id, sdp, q) })));
ipcMain.handle('p2p-prepare', safe((friend, id, q) => friends.prepare(friend, id, q)));
ipcMain.handle('fr-pending', safe(async () => { friends.syncStates(); return { list: await friends.pending() }; }));
ipcMain.handle('p2p-answer', (_e, friend, rid, sdp, id) => friends.answer(friend, rid, sdp, id));
ipcMain.handle('p2p-open', safe((rid, friend, id, size) => friends.openIn(rid, friend, id, size, path.join(OUT(), 'Получено'))));
ipcMain.handle('p2p-write', safe((rid, buf) => ({ got: friends.write(rid, buf) })));
ipcMain.handle('p2p-close', safe((rid, ok) => ({ url: friends.closeIn(rid, ok) })));
ipcMain.handle('p2p-info', (_e, rid) => friends.fileInfo(rid));
ipcMain.handle('p2p-read', (_e, rid, off, len) => friends.read(rid, off, len));
rec.setOnClose(() => { gameOpen = false; applyTop(); if (win && !win.isDestroyed()) win.webContents.send('game-closed'); });
ipcMain.handle('open-folder', () => shell.openPath(OUT()));

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    const s = await desktopCapturer.getSources({ types: ['screen'] });
    cb({ video: s[0], audio: 'loopback' });
  });
  gamecfg.init(path.join(app.getPath('userData'), 'game-backup'));
  rec.setHooks({ before: gamecfg.backup, after: gamecfg.restore });
  loadUi();
  app.setAppUserModelId('com.democlipper.app'); // без этого Windows не показывает уведомления
  createWindow();
  back = setupBackground({ win: () => (win && !win.isDestroyed() ? win : null), create: createWindow, show: showWin, friends, steam, profile, cleanup, parse: parseInWorker, busy: () => recording || rec.isSpawned() });
  back.makeTray();
  applyHotkeys();
  // Во время записи или при открытой игре обновление не ставим: сначала нужно вернуть настройки игры
  setupUpdater({ send: toWin('update'), busy: () => (recording ? 'Дождитесь окончания записи.' : rec.isSpawned() ? 'Сначала закройте игру кнопкой в программе.' : '') });
  setTimeout(() => gamecfg.restoreStale(), 1500); // не тормозим запуск
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('before-quit', async e => {
  quitting = true; if (rec.isSpawned()) { e.preventDefault(); await rec.closeGame(); app.exit(0); } });
app.on('window-all-closed', () => { if (!settings.all().tray) app.quit(); });
