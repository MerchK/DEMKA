// Вход в Steam по QR и загрузка демок из истории матчей CS2 (без запуска игры).
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { app, net, safeStorage } = require('electron');
const session = require('./session');
const coordinators = new WeakMap();

const tokenFile = () => path.join(app.getPath('userData'), 'steam-token.bin');
const demosDir = () => path.join(app.getPath('userData'), 'demos');
const g = (o, a, b) => o && (o[a] ?? o[b]); // поля бывают в snake_case и camelCase

// Токен входа хранится зашифрованным (Windows DPAPI). Пароль приложение не видит и не хранит.
const asyncSS = () => typeof safeStorage.isAsyncEncryptionAvailable === 'function'; // новые версии Electron
async function loadToken() {
  try {
    const b = fs.readFileSync(tokenFile());
    if (asyncSS() && await safeStorage.isAsyncEncryptionAvailable()) {
      try { const r = await safeStorage.decryptStringAsync(b); return JSON.parse(typeof r === 'string' ? r : r.result); } catch {}
    }
    return JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString());
  } catch { return null; }
}
async function saveToken(o) {
  const s = JSON.stringify(o);
  let data;
  if (asyncSS() && await safeStorage.isAsyncEncryptionAvailable()) data = await safeStorage.encryptStringAsync(s);
  else data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(s) : Buffer.from(s);
  fs.writeFileSync(tokenFile(), data);
}
let qrSession = null;
function cancelQR() { try { qrSession && qrSession.cancelLoginAttempt(); } catch {} qrSession = null; }
session.setup(() => loadToken(), () => logout());
function logout() { session.stop(); cancelQR(); try { fs.unlinkSync(tokenFile()); } catch {} try { fs.unlinkSync(path.join(app.getPath('userData'), 'profile.json')); } catch {} }
async function status() { const t = await loadToken(); return { loggedIn: !!t, name: t && t.name }; }

async function startQR(send) {
  cancelQR();
  const { LoginSession, EAuthTokenPlatformType } = require('steam-session');
  const QRCode = require('qrcode');
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const s = qrSession = new LoginSession(EAuthTokenPlatformType.SteamClient);
      s.loginTimeout = 120000;
      const outcome = new Promise(res => {
        s.on('remoteInteraction', () => send({ state: 'scanned' }));
        s.on('authenticated', () => res({ ok: true }));
        s.on('timeout', () => res({ timeout: true }));
        s.on('error', e => res({ error: e.message }));
      });
      const r = await s.startWithQR();
      send({ state: 'qr', qr: await QRCode.toDataURL(r.qrChallengeUrl, { margin: 2, width: 240 }) });
      const o = await outcome;
      if (qrSession !== s) return; // отменили
      if (o.ok) { await saveToken({ refreshToken: s.refreshToken, name: s.accountName, steamId: String(s.steamID) }); qrSession = null; return send({ state: 'done', name: s.accountName }); }
      if (o.error) return send({ state: 'error', error: o.error });
      // истекло время: выпускаем новый код
    }
    send({ state: 'error', error: 'время ожидания истекло, попробуйте ещё раз' });
  } catch (e) { send({ state: 'error', error: e.message }); }
}

const metaFile = id => path.join(demosDir(), `match_${id}.json`);
const readMeta = id => { try { return JSON.parse(fs.readFileSync(metaFile(id), 'utf8')); } catch { return null; } };
const cacheFile = () => path.join(app.getPath('userData'), 'matches-cache.json');

function mapMatch(m, acc) {
  const rs = m.roundstatsall || [];
  const last = rs[rs.length - 1] || g(m, 'roundstats_legacy', 'roundstatsLegacy') || {};
  const ids = g(g(last, 'reservation', 'reservation') || {}, 'account_ids', 'accountIds') || [];
  const i = ids.indexOf(acc);
  const at = (a, b) => { const x = g(last, a, b); return i >= 0 && x ? x[i] : null; };
  const wm = g(m, 'watchablematchinfo', 'watchableMatchInfo') || {};
  const ts = g(last, 'team_scores', 'teamScores') || [];
  const myTeam = i >= 0 ? (i < ids.length / 2 ? 0 : 1) : -1; // допущение: первая половина списка игроков это первая команда
  const score = ts.length === 2 && myTeam >= 0 ? [ts[myTeam], ts[1 - myTeam]] : ts; // сначала ваша команда
  const k = at('kills', 'kills'), hs = at('enemy_headshots', 'enemyHeadshots');
  return {
    id: String(m.matchid), time: m.matchtime || 0, url: last.map || '', map: g(wm, 'game_map', 'gameMap') || '',
    score, duration: g(last, 'match_duration', 'matchDuration') || 0,
    result: score.length === 2 && myTeam >= 0 ? (score[0] > score[1] ? 'win' : score[0] < score[1] ? 'loss' : 'draw') : null,
    k, d: at('deaths', 'deaths'), a: at('assists', 'assists'), mvps: at('mvps', 'mvps'),
    hs: k > 0 && hs != null ? Math.round((hs / k) * 100) : null,
  };
}
// Данные из самой демки точнее данных Steam: после открытия демки результат сохраняется и показывается в истории
const KNOWN_MAPS = ['dust2', 'mirage', 'inferno', 'nuke', 'overpass', 'ancient', 'anubis', 'vertigo', 'train', 'office', 'italy', 'cache', 'agency', 'basalt', 'edin', 'grail', 'jura', 'palais', 'cobblestone', 'canals', 'lake', 'safehouse', 'shoots', 'baggage', 'monastery', 'vineyard', 'stmarc', 'sugarcane', 'insertion', 'rooftop'].sort((a, b) => b.length - a.length);
// После строки в протобуфе идёт байт следующего поля (бывает «2»), поэтому «de_dust2» превращался в «de_dust22». Лишний символ убираем.
function cleanMap(n) {
  const m = String(n || '').match(/^((?:de|cs|ar|gd)_)([a-z0-9_]+)$/);
  if (!m || KNOWN_MAPS.includes(m[2])) return n;
  const k = KNOWN_MAPS.find(x => m[2].startsWith(x) && m[2].length - x.length <= 1);
  return k ? m[1] + k : n;
}
const mapsFile = () => path.join(app.getPath('userData'), 'maps.json');
const readMaps = () => { try { const o = JSON.parse(fs.readFileSync(mapsFile(), 'utf8')); for (const k in o) o[k] = cleanMap(o[k]); return o; } catch { return {}; } };
function decorate(b) {
  const meta = readMeta(b.id);
  return { ...b, map: (meta && meta.map) || readMaps()[b.id] || b.map, ...(meta ? { score: meta.score || b.score, result: meta.result || b.result } : {}),
    downloaded: fs.existsSync(path.join(demosDir(), `match_${b.id}.dem`)) };
}
const cached = () => { try { return JSON.parse(fs.readFileSync(cacheFile(), 'utf8')).map(decorate); } catch { return []; } };
async function me() { const t = await loadToken(); return t && t.steamId ? String(t.steamId) : null; }
function saveMetaFor(file, m) {
  const id = (path.basename(file).match(/^match_(\d+)\.dem$/) || [])[1];
  if (!id || !m.scores) return;
  const p = m.players.find(x => x.steamid === m.me), mineX = !p || p.t === 'T';
  const mine = mineX ? m.scores[0] : m.scores[1], theirs = mineX ? m.scores[1] : m.scores[0];
  try { fs.writeFileSync(metaFile(id), JSON.stringify({ map: m.map, score: [mine, theirs], result: p ? (mine > theirs ? 'win' : mine < theirs ? 'loss' : 'draw') : null })); } catch {}
}

// Подключаемся к серверу CS2 как «игра», берём список последних матчей и сразу выходим, чтобы не занимать аккаунт
const logFile = () => path.join(app.getPath('userData'), 'steam.log');
async function fetchMatches() {
  const tok = await loadToken();
  if (!tok) throw new Error('Вы не вошли в Steam.');
  try { JSON.parse(Buffer.from(String(tok.refreshToken).split('.')[1], 'base64url').toString()); } // повреждённый токен роняет библиотеку
  catch { logout(); throw new Error('Сохранённый вход повреждён. Войдите через QR заново.'); }
  const SteamUser = require('steam-user'), GO = require('globaloffensive');
  let suVer = '?', goVer = '?';
  try { suVer = require('steam-user/package.json').version; } catch {}
  try { goVer = require('globaloffensive/package.json').version; } catch {}
  if (Number(String(suVer).split('.')[0]) < 5) throw new Error(`Установлена устаревшая библиотека steam-user ${suVer} (нужна 5.x). Запустите setup.bat: он заново поставит все модули нужных версий.`);
  fs.writeFileSync(logFile(), `steam-user ${suVer}, globaloffensive ${goVer}\n`);
  const log = m => { try { fs.appendFileSync(logFile(), `${new Date().toISOString()} ${m}\n`); } catch {} };
  log('вход в Steam');
  const client = await session.ready(); // общее подключение с чатом
  // Новые версии steam-user могут не отдавать packageName/packageVersion, по которым globaloffensive проверяет совместимость
  if (client.packageName !== 'steam-user') Object.defineProperty(client, 'packageName', { value: 'steam-user', configurable: true });
  if (!client.packageVersion) Object.defineProperty(client, 'packageVersion', { value: suVer, configurable: true });
  let csgo = coordinators.get(client);
  if (!csgo) {
    try { csgo = new GO(client); } catch (e) { throw new Error(`${e.message} (steam-user ${suVer}, globaloffensive ${goVer})`); }
    coordinators.set(client, csgo);
  }
  let stage = 'подключение к серверу CS2';
  const off = [];
  const on = (em, ev, fn) => { em.on(ev, fn); off.push(() => em.removeListener(ev, fn)); };
  try {
    return await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`CS2 не ответила за 60 секунд (остановились на этапе: ${stage}). Закройте CS2 на этом аккаунте или повторите через пару минут. Подробности: ${logFile()}`)), 60000);
      const fail = e => { clearTimeout(t); reject(e); };
      on(client, 'error', e => { log('error ' + e.message); fail(new Error('Steam: ' + e.message)); });
      on(client, 'disconnected', (r, m) => { log(`disconnected ${r} ${m}`); fail(new Error('Steam разорвал соединение: ' + (m || r))); });
      on(client, 'playingState', (blocked, app2) => { log(`playingState blocked=${blocked} app=${app2}`); if (blocked) fail(new Error('На этом аккаунте уже идёт игра (appid ' + app2 + '). Закройте её и повторите.')); });
      const ask = () => {
        log('connectedToGC'); stage = 'запрос матчей';
        if (csgo.requestRecentGames(String(client.steamID)) === false) fail(new Error('Не удалось запросить матчи.'));
      };
      on(csgo, 'connectedToGC', ask);
      on(csgo, 'matchList', ms => {
        log('matchList ' + ((ms && ms.length) || 0));
        clearTimeout(t);
        const base = (ms || []).map(m => mapMatch(m, client.steamID.accountid)).sort((x, y) => y.time - x.time);
        try { fs.writeFileSync(cacheFile(), JSON.stringify(base)); } catch {}
        resolve(base.map(decorate));
      });
      if (csgo.haveGCSession) ask(); else client.gamesPlayed([730]);
    });
  } finally { off.forEach(f => f()); try { client.gamesPlayed([]); } catch {} }
}
// Запросы списка матчей не должны идти одновременно
let matchesBusy = null;
const listMatches = () => matchesBusy || (matchesBusy = fetchMatches().finally(() => { matchesBusy = null; }));

// Steam не отдаёт название карты в списке, но оно записано в самом начале файла демки: докачиваем ~1,5 МБ и читаем заголовок
async function detectMap(url) {
  if (!/^https?:\/\/[\w.-]+\.valve\.net\//i.test(url)) return null;
  const ac = new AbortController();
  const res = await (net ? net.fetch(url, { headers: { Range: 'bytes=0-1572863' }, signal: ac.signal }) : fetch(url, { headers: { Range: 'bytes=0-1572863' }, signal: ac.signal }));
  if (!res.ok) return null;
  const src = Readable.fromWeb(res.body), bz = require('unbzip2-stream')();
  return new Promise(resolve => {
    let out = '', done = false;
    const fin = v => { if (done) return; done = true; try { ac.abort(); } catch {} try { src.destroy(); } catch {} resolve(v); };
    bz.on('data', c => {
      out += c.toString('latin1');
      for (const m of out.matchAll(/(?:de|cs|ar|gd)_[a-z0-9_]{3,}/g)) {
        const len = m.index > 0 ? out.charCodeAt(m.index - 1) : 0; // перед строкой в протобуфе стоит её длина: по ней отрезаем точно
        if (len >= 5 && len <= m[0].length) return fin(m[0].slice(0, len));
      }
      const m = out.match(/(?:de|cs|ar|gd)_[a-z0-9_]{3,}/);
      if (m) return fin(cleanMap(m[0]));
      if (out.length > 65536) fin(null);
    });
    bz.on('error', () => fin(null)); bz.on('end', () => fin(null)); src.on('error', () => fin(null));
    src.pipe(bz);
  });
}
const inflight = new Set();
async function resolveMaps(list, send) {
  const known = readMaps();
  const todo = list.filter(m => !m.map && m.url && !known[m.id] && !inflight.has(m.id));
  let i = 0;
  const work = async () => {
    while (i < todo.length) {
      const m = todo[i++]; inflight.add(m.id);
      try { const name = await detectMap(m.url); if (name) { const k = readMaps(); k[m.id] = name; fs.writeFileSync(mapsFile(), JSON.stringify(k)); send({ id: m.id, map: name }); } } catch {}
      inflight.delete(m.id);
    }
  };
  await Promise.all([work(), work(), work()]);
}
// Имя и аватар вошедшего пользователя (обновляются раз в сутки)
async function profile() {
  const t = await loadToken();
  if (!t) return null;
  const f = path.join(app.getPath('userData'), 'profile.json');
  try { const c = JSON.parse(fs.readFileSync(f, 'utf8')); if (c.steamId === t.steamId && Date.now() - c.at < 864e5) return c; } catch {}
  let name = t.name, avatar = null;
  try {
    const x = await (await doFetch(`https://steamcommunity.com/profiles/${t.steamId}/?xml=1`)).text();
    const n = x.match(/<steamID><!\[CDATA\[(.*?)\]\]><\/steamID>/); if (n) name = n[1];
    const a = x.match(/<avatarFull>(?:<!\[CDATA\[)?\s*(https?:[^\s\]<]+)/);
    if (a) avatar = 'data:image/jpeg;base64,' + Buffer.from(await (await doFetch(a[1])).arrayBuffer()).toString('base64');
  } catch {}
  const p = { steamId: t.steamId, name, avatar, at: Date.now() };
  try { fs.writeFileSync(f, JSON.stringify(p)); } catch {}
  return p;
}
const doFetch = u => (net ? net.fetch(u) : fetch(u));
const loading = new Map(); // одна демка не скачивается дважды одновременно
function downloadDemo(url, id, send) {
  if (!loading.has(id)) loading.set(id, fetchDemo(url, id, send).finally(() => loading.delete(id)));
  return loading.get(id);
}
async function fetchDemo(url, id, send) {
  if (!/^https?:\/\/[\w.-]+\.valve\.net\//i.test(url)) throw new Error('Неожиданная ссылка на демку.'); // скачиваем только с серверов Valve
  fs.mkdirSync(demosDir(), { recursive: true });
  const out = path.join(demosDir(), `match_${id}.dem`);
  if (fs.existsSync(out)) return out;
  const res = await doFetch(url);
  if (!res.ok) throw new Error(res.status === 404 ? 'Демка уже удалена с серверов Valve.' : 'Ошибка загрузки: HTTP ' + res.status);
  const total = +res.headers.get('content-length') || 0;
  let got = 0, last = 0;
  const src = Readable.fromWeb(res.body);
  src.on('data', c => { got += c.length; if (Date.now() - last > 300) { last = Date.now(); send({ id, got, total }); } });
  try { await pipeline(src, require('unbzip2-stream')(), fs.createWriteStream(out + '.part')); }
  catch (e) { fs.unlink(out + '.part', () => {}); throw e; }
  fs.renameSync(out + '.part', out);
  return out;
}
module.exports = { token: loadToken, cleanMap, profile, resolveMaps, detectMap, me, saveMetaFor, cached, status, startQR, cancelQR, logout, listMatches, downloadDemo, mapMatch };
