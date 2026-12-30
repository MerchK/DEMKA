// Фоновая работа: значок в трее, уведомления, окно «по требованию» и автозагрузка матчей.
// В трее окно закрывается полностью (так программа занимает меньше памяти) и открывается невидимым, только когда нужно передать клип.
const path = require('path');
const { app, Tray, Menu, Notification, nativeImage, ipcMain } = require('electron');
const { execFile } = require('child_process');
const settings = require('./settings');
const { translate } = require('./renderer/i18n');

module.exports = function setupBackground(ctx) {
  // ctx: { win(), create(bg), show(), friends, steam, profile, parse(file, me), cleanup, busy() }
  const tr = s => translate(s, settings.lang());
  let tray = null, bg = false, idle = 0, born = 0, waiting = [], ready = false;

  function makeTray() {
    if (!settings.all().tray) { if (tray) { tray.destroy(); tray = null; } return; }
    if (!tray) {
      tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png')));
      tray.on('click', open);
    }
    tray.setToolTip('Demo Clipper');
    tray.setContextMenu(Menu.buildFromTemplate([{ label: tr('Открыть'), click: open }, { type: 'separator' }, { label: tr('Выход'), click: () => app.quit() }]));
  }
  function open() {
    const w = ctx.win();
    if (!w) { bg = false; ctx.create(false); return; }
    if (bg) { bg = false; w.webContents.send('foreground'); }
    ctx.show();
  }
  // Невидимое окно для передачи клипов
  function ensureWindow(then) {
    if (ctx.win() && (!bg || ready)) return then && then();
    if (then) waiting.push(then);
    if (ctx.win()) return;
    bg = true; idle = 0; born = Date.now(); ready = false;
    ctx.create(true);
  }
  ipcMain.handle('bg-ready', () => { ready = true; waiting.splice(0).forEach(f => f()); });
  ipcMain.handle('bg-idle', (_e, isIdle) => {
    idle = isIdle ? idle + 1 : 0;
    const w = ctx.win();
    if (bg && w && idle >= 3 && Date.now() - born > 40000 && !waiting.length) { bg = false; ready = false; w.destroy(); }
  });
  const gone = () => { ready = false; };

  function notify(title, body) {
    if (!settings.all().notify || !Notification.isSupported()) return;
    const w = ctx.win();
    if (w && !bg && w.isVisible() && w.isFocused()) return;
    const n = new Notification({ title, body, icon: path.join(__dirname, 'assets', 'tray.png'), silent: false });
    n.on('click', open);
    n.show();
  }
  // События от друзей приходят сюда даже без окна
  function friendEvent(channel, p) {
    if (channel === 'friends-message') {
      const name = (ctx.friends.list().find(f => f.id === p.friend) || {}).name || 'Steam';
      notify(name, p.clip ? tr('Прислал(а) момент') + ': ' + tr(p.text) : p.text);
      if (!ctx.win() && p.clip) ensureWindow();
    }
    if (channel === 'p2p-serve' && (!ctx.win() || (bg && !ready))) { ensureWindow(() => ctx.win().webContents.send(channel, p)); return true; }
    if (channel === 'p2p-serve') idle = 0;
    return false;
  }
  // Незагруженные клипы и статусы, пока окна нет
  setInterval(async () => {
    if (ctx.win() || !settings.all().tray) return;
    ctx.friends.syncStates();
    try { if ((await ctx.friends.pending()).length) ensureWindow(); } catch {}
  }, 5 * 60e3);

  // ===== Автоскачивание и разбор новых матчей =====
  const gameRunning = () => new Promise(r => execFile('tasklist', ['/FI', 'IMAGENAME eq cs2.exe', '/NH'], { windowsHide: true }, (e, out) => r(!e && /cs2\.exe/i.test(out))));
  let working = false;
  async function autoMatches() {
    const me = await ctx.steam.me();
    if (working || !me) return;
    if (ctx.busy() || await gameRunning()) return; // пока играете или записываете, ничего не трогаем
    working = true;
    try {
      if (settings.all().autoMatches) {
        const list = await ctx.steam.listMatches();
        ctx.profile.remember(me, list);
        const fresh = list.filter(m => (m.url || m.downloaded) && !ctx.profile.has(me, m.id)).slice(0, 3);
        for (const m of fresh) {
          if (ctx.busy() || await gameRunning()) break;
          try {
            const file = await ctx.steam.downloadDemo(m.url, m.id, () => {});
            const r = await ctx.parse(file, me);
            ctx.steam.saveMetaFor(file, r);
            ctx.profile.save(file, r, me, m.time * 1000);
            notify(tr('Новый матч разобран'), `${m.map || ''} ${m.score ? m.score.join(' : ') : ''}`.trim());
          } catch {}
        }
      }
      await ctx.cleanup.run(me);
    } catch {} finally { working = false; }
  }
  setTimeout(autoMatches, 90e3);
  setInterval(autoMatches, 20 * 60e3);

  return { makeTray, open, friendEvent, gone, autoMatches, isBg: () => bg };
};
