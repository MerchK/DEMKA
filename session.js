// Одно общее подключение к Steam для истории матчей и чата.
// Если связь «полуживая» (вход прошёл, а ответы не приходят), переподключаемся другим способом.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const steamApi = require('./steamApi');

const WAYS = [
  { name: 'обычное', opt: {} },
  { name: 'через порт 443', opt: { webCompatibilityMode: true } },
  { name: 'TCP', opt: { protocol: 1 } },
];
const FATAL = /AccessDenied|InvalidPassword|Expired|InvalidLoginAuthCode/i;
const logFile = () => path.join(app.getPath('userData'), 'chat.log');
function log(m) {
  try {
    if (fs.existsSync(logFile()) && fs.statSync(logFile()).size > 200000) fs.unlinkSync(logFile());
    fs.appendFileSync(logFile(), `${new Date().toISOString()} ${m}\n`);
  } catch {}
}
let client = null, connecting = null, way = 0, retry = null, wanted = false, tokenFn = null, fatalFn = null;
let state = { state: 'off', error: '', way: '' };
const subs = { client: [], state: [] };
const onClient = f => subs.client.push(f);
const onState = f => subs.state.push(f);
const setState = (s, error = '') => { state = { state: s, error, way: WAYS[way].name }; subs.state.forEach(f => f(state)); };
const setup = (token, fatal) => { tokenFn = token; fatalFn = fatal; };

function destroy() {
  const c = client; client = null;
  if (c) { c.removeAllListeners(); c.on('error', () => {}); try { c.logOff(); } catch {} }
}
function later(ms) { clearTimeout(retry); if (wanted) retry = setTimeout(() => get().catch(() => {}), ms); }
// Связь испорчена: пробуем следующий способ
function fail(why) {
  log('переподключение: ' + why);
  destroy(); way = (way + 1) % WAYS.length; setState('connecting', why); later(1500);
}
function connect(tok) {
  const SteamUser = require('steam-user');
  const w = WAYS[way];
  const c = new SteamUser({ dataDirectory: null, autoRelogin: false, ...w.opt });
  steamApi.attach(c, log);
  log(`подключаюсь (${w.name}), steam-user ${c.packageVersion || '?'}`);
  return new Promise((resolve, reject) => {
    let done = false;
    const stop = (e, again) => {
      clearTimeout(t); log('не вышло: ' + e.message);
      if (client === c) { destroy(); if (again) { way = (way + 1) % WAYS.length; later(3000); } }
      setState('error', e.message);
      if (!done) { done = true; reject(e); }
    };
    const t = setTimeout(() => stop(new Error('Steam не ответил за 20 секунд.'), true), 20000);
    client = c;
    c.on('error', e => {
      if (FATAL.test(e.message)) { wanted = false; fatalFn && fatalFn(); return stop(new Error('Сессия Steam устарела. Войдите заново.'), false); }
      stop(e, true);
    });
    c.on('disconnected', (r, m) => { log(`разрыв ${r} ${m || ''}`); if (done && client === c) fail('Steam разорвал соединение'); });
    c.on('loggedOn', async () => {
      log('вход выполнен');
      c.setPersona(1); // «в сети»: иначе Steam не присылает статусы друзей и сообщения
      try {
        await c.chat.getActiveFriendMessageSessions(); // проверка, что ответы действительно приходят
      } catch (e) { return stop(new Error('Вход прошёл, но Steam не отвечает на запросы (' + e.message + ').'), true); }
      if (done || client !== c) return;
      done = true; clearTimeout(t); log('связь проверена'); setState('on'); resolve(c);
    });
    subs.client.forEach(f => f(c));
    c.logOn({ refreshToken: tok.refreshToken, logonID: 9000 + Math.floor(Math.random() * 90000), machineName: 'Demo Clipper' });
  });
}
async function get() {
  wanted = true;
  if (client && state.state === 'on') return client;
  if (connecting) return connecting;
  connecting = (async () => {
    const tok = await tokenFn();
    if (!tok) { setState('off', 'Войдите в Steam через QR.'); throw new Error('Вы не вошли в Steam.'); }
    clearTimeout(retry); destroy(); setState('connecting');
    return connect(tok);
  })();
  try { return await connecting; } finally { connecting = null; }
}
// Ждём рабочее подключение, перебирая способы
async function ready() {
  let last;
  for (let i = 0; i < WAYS.length; i++) { try { return await get(); } catch (e) { last = e; if (!wanted) break; } }
  throw last;
}
function stop() { wanted = false; clearTimeout(retry); destroy(); setState('off'); }
function reconnect() { clearTimeout(retry); destroy(); way = (way + 1) % WAYS.length; setState('connecting'); return get().catch(() => {}); }
module.exports = { setup, get, ready, stop, reconnect, fail, onClient, onState, log, logFile, current: () => (state.state === 'on' ? client : null), status: () => ({ ...state }) };
