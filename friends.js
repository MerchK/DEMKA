// Друзья и мессенджер. Своего сервера нет:
//  - текст и приглашения идут личными сообщениями Steam;
//  - само видео передаётся напрямую между двумя программами (WebRTC);
//  - «договорённости» о передаче идут мимо чата Steam, зашифрованными через публичный узел (relay.js).
//    В чате остаётся только одно приглашение на клип.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { app } = require('electron');
const session = require('./session');
const { createRelay, topicOf, seal, unseal } = require('./relay');
const transcode = require('./transcode');

const ud = f => path.join(app.getPath('userData'), f);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(ud(f), 'utf8')); } catch { return d; } };
const writeJson = (f, v) => { try { fs.writeFileSync(ud(f), JSON.stringify(v)); } catch {} };
const TYPE_RU = { kill: 'Убийство', death: 'Смерть', nade: 'Граната', hl: 'Хайлайт', err: 'Ошибка' };
const MAX_SIZE = 2 * 1024 ** 3;      // больше 2 ГБ не принимаем
const SIGNAL_TTL = 15 * 60e3;        // с запасом на расхождение часов
const KEEP = 30 * 864e5;             // сколько дней отправленный клип можно загрузить
const INVITE = /#DC3-([A-Za-z0-9_-]{12})\.([A-Za-z0-9_-]{22})/;
const OLD = /DC2:[A-Za-z0-9_-]{8,}/; // сообщения прошлой версии
function parseInvite(text) {
  const m = String(text).match(INVITE);
  if (!m) return null;
  const parts = String(text).slice(0, m.index).replace(/^\s*🎬\s*/u, '').split(' · ').map(x => x.trim()).filter(x => x && x !== 'Demo Clipper');
  const mb = parts.findIndex(x => /^\d+ МБ$/.test(x));
  const size = mb >= 0 ? parseInt(parts[mb], 10) * 1048576 : 0, head = mb >= 0 ? parts.slice(0, mb) : parts;
  return { id: m[1], key: m[2], size, map: head.length > 1 ? head[0].slice(0, 40) : '', title: (head[head.length - 1] || 'Момент').slice(0, 120) };
}
const plain = m => String(m.message_no_bbcode ?? m.message ?? '').replace(/\[\/?(url|og|emoticon|sticker)[^\]]*\]/gi, '').replace(/\\\[/g, '[');

let client = null, status = { state: 'off', error: '' }, emit = () => {}, unreadMap = null, relay = null;
const setOnEvent = f => { emit = f; };
const unreadAll = () => unreadMap || (unreadMap = readJson('unread.json', {}));
const unread = () => Object.values(unreadAll()).reduce((a, b) => a + b, 0);
const setState = (state, error = '') => { status = { state, error }; emit('friends-state', getStatus()); };
const getStatus = () => ({ ...status, unread: unread() });
const isFriend = id => !!(client && client.myFriends && client.myFriends[id] === 3);

let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  session.onState(s => { client = session.current(); status = { state: s.state, error: s.error, way: s.way }; emit('friends-state', getStatus()); if (client) refreshPersonas(); });
  session.onClient(c => {
    c.on('friendsList', () => { client = c; refreshPersonas(); });
    c.on('user', () => emit('friends-changed', {}));
    c.chat.on('friendMessage', m => { client = c; incoming(String(m.steamid_friend), plain(m), +new Date(m.server_timestamp || Date.now()), true); });
  });
}
let busy = () => false;
const setBusy = f => { busy = f; };
async function start() {
  wire();
  transcode.clean();
  startRelay();
  client = session.current();
  if (!client) session.get().catch(() => {}); // ошибки приходят через состояние
  else refreshPersonas();
  return getStatus();
}
function stop() { pend.clear(); if (relay) relay.stop(); relay = null; client = null; session.stop(); }
function reconnect() { wire(); if (relay) relay.stop(); relay = null; startRelay(); return session.reconnect(); }
function refreshPersonas() {
  if (!client) return;
  if (client.steamID) writeJson('me.json', String(client.steamID));
  try { client.getPersonas(Object.keys(client.myFriends || {}).filter(isFriend)); } catch {}
  emit('friends-changed', {});
}
function list() {
  if (!client) return readJson('friends.json', []).map(f => ({ ...f, online: false, unread: unreadAll()[f.id] || 0 }));
  const users = client.users || {}, u0 = unreadAll();
  const res = Object.keys(client.myFriends || {}).filter(isFriend).map(id => {
    const u = users[id] || {};
    return { id, name: u.player_name || id, online: (u.persona_state || 0) > 0, game: u.game_name || '', unread: u0[id] || 0 };
  }).sort((a, b) => (b.unread - a.unread) || (b.online - a.online) || a.name.localeCompare(b.name));
  if (res.some(f => f.name !== f.id)) writeJson('friends.json', res.map(f => ({ id: f.id, name: f.name })));
  return res;
}
function needOnline() { if (!client || status.state !== 'on') throw new Error('Нет связи со Steam. Подождите подключения.'); }

// ===== Клипы: что я отправлял и что уже скачал =====
const outbox = () => readJson('outbox.json', {});   // id -> { file, size, friends: [] }
const received = () => readJson('received.json', {}); // друг:id -> путь к скачанному файлу
function titleOf(file) { // de_mirage_Имя_r8_hl_35433.mp4
  const m = path.basename(file, '.mp4').match(/^((?:de|cs|ar)_[^_]+|[^_]+)_(.+)_r(\d+)_(\w+?)_\d+$/);
  return m ? { map: m[1], t: `${TYPE_RU[m[4]] || m[4]}, раунд ${m[3]}` } : { map: '', t: path.basename(file, '.mp4').slice(0, 100) };
}
function clips(dir) {
  try {
    return fs.readdirSync(dir).filter(f => /\.mp4$/i.test(f) && !/\.(part\d+|up|v)\.mp4$/i.test(f)).map(f => {
      const p = path.join(dir, f), s = fs.statSync(p);
      return { file: p, name: f, size: s.size, mtime: s.mtimeMs, ...titleOf(p) };
    }).sort((a, b) => b.mtime - a.mtime).slice(0, 60);
  } catch { return []; }
}
async function sendClip(friend, file, dir) {
  needOnline();
  if (!isFriend(friend)) throw new Error('Это не ваш друг в Steam.');
  const c = clips(dir).find(x => x.file === file); // отправляются только файлы из папки записей
  if (!c) throw new Error('Клип не найден.');
  const box = outbox();
  let id = Object.keys(box).find(k => box[k].file === file && box[k].size === c.size && box[k].friend === friend);
  if (!id) id = crypto.randomBytes(9).toString('base64url');
  const key = (box[id] && box[id].key) || crypto.randomBytes(16).toString('base64url'); // свой ключ для каждого друга
  box[id] = { file, size: c.size, friend, key, time: Date.now() };
  writeJson('outbox.json', box);
  startRelay();
  relay.subscribe(topicOf(key) + '/req');
  await client.chat.sendFriendMessage(friend, `🎬 ${c.map ? c.map + ' · ' : ''}${c.t} · ${Math.max(1, Math.round(c.size / 1048576))} МБ · Demo Clipper #DC3-${id}.${key}`);
}
async function sendText(friend, text) {
  needOnline();
  if (!isFriend(friend)) throw new Error('Это не ваш друг в Steam.');
  await client.chat.sendFriendMessage(friend, String(text).slice(0, 2000));
}

// ===== Статусы и лайки =====
// Идут тем же зашифрованным путём, что и передача видео, и хранятся на узле (retain), пока друг не заберёт.
const receipts = () => readJson('receipts.json', {});   // мои клипы: id -> { got, seen, like }
const myStates = () => readJson('states.json', {});     // клипы друзей: друг:id -> { got, seen, like }
const reads = () => readJson('reads.json', { mine: {}, theirs: {} }); // до какого времени прочитана переписка
const me = () => (client && client.steamID ? String(client.steamID) : readJson('me.json', ''));
// Ключи приглашений, общие с этим другом (в обе стороны)
function pairKeys(friend) {
  const a = Object.values(outbox()).filter(x => x.friend === friend && x.key).map(x => ({ key: x.key, time: x.time }));
  const b = Object.entries(readJson('invites.json', {})).filter(([k, v]) => k.startsWith(friend + ':') && v && v.key).map(([, v]) => ({ key: v.key, time: v.time || 0 }));
  return [...a, ...b].sort((x, y) => y.time - x.time).slice(0, 6).map(x => x.key);
}
const friendsWithKeys = () => [...new Set([...Object.values(outbox()).map(x => x.friend), ...Object.keys(readJson('invites.json', {})).map(k => k.split(':')[0])])];
const post = (key, tail, obj) => relay && relay.publish(topicOf(key) + tail, seal(key, obj), true);
const sendState = (friend, id, s) => { const key = keyOf(readJson('invites.json', {})[friend + ':' + id]); if (key) post(key, '/st', { id, got: s.got ? 1 : 0, seen: s.seen ? 1 : 0, like: s.like ? 1 : 0 }); };
const sendRead = (friend, time) => { const id = me(); if (id) pairKeys(friend).forEach(k => post(k, '/rd/' + id, { read: time })); };
function setMine(friend, id, patch) {
  const all = myStates(), k = friend + ':' + id, s = { ...all[k], ...patch };
  if (JSON.stringify(s) === JSON.stringify(all[k])) return;
  all[k] = s; writeJson('states.json', all);
  startRelay();
  relay.ready().then(ok => { if (ok) sendState(friend, id, myStates()[k]); });
}
const like = (friend, id, on) => setMine(friend, id, { like: !!on });
const viewed = (friend, id) => { if (received()[friend + ':' + id]) setMine(friend, id, { got: true, seen: true }); };
function seenChat(friend, time) {
  const r = reads();
  if (!(time > (r.mine[friend] || 0))) return;
  r.mine[friend] = time; writeJson('reads.json', r);
  startRelay();
  relay.ready().then(ok => { if (ok) sendRead(friend, time); });
}
// Подписываемся на статусы друзей и заново отправляем свои (узел мог их забыть, пока мы были не в сети)
let synced = 0;
function watchStates() {
  Object.values(outbox()).filter(x => x.key && Date.now() - x.time < KEEP).forEach(x => relay.subscribe(topicOf(x.key) + '/st'));
  for (const f of friendsWithKeys()) pairKeys(f).forEach(k => relay.subscribe(topicOf(k) + '/rd/' + f));
}
function syncStates() {
  if (!friendsWithKeys().length || Date.now() - synced < 5 * 60e3) return;
  synced = Date.now();
  startRelay();
  relay.ready().then(ok => {
    if (!ok) { synced = 0; return; }
    for (const [k, s] of Object.entries(myStates())) { const [friend, id] = k.split(':'); sendState(friend, id, s); }
    for (const [friend, time] of Object.entries(reads().mine)) sendRead(friend, time);
  });
}
function stateSignal(topic, text) {
  for (const [id, f] of Object.entries(outbox())) {
    if (!f.key || topic !== topicOf(f.key) + '/st') continue;
    const o = unseal(f.key, text);
    if (!o || o.id !== id) return true;
    const all = receipts(), s = { got: !!o.got, seen: !!o.seen, like: !!o.like };
    if (JSON.stringify(all[id]) !== JSON.stringify(s)) { all[id] = s; writeJson('receipts.json', all); emit('friends-status', { friend: f.friend }); }
    return true;
  }
  if (!topic.includes('/rd/')) return false;
  const friend = topic.split('/rd/')[1];
  for (const key of pairKeys(friend)) {
    if (topic !== topicOf(key) + '/rd/' + friend) continue;
    const o = unseal(key, text), r = reads();
    if (o && o.read > (r.theirs[friend] || 0)) { r.theirs[friend] = +o.read; writeJson('reads.json', r); emit('friends-status', { friend }); }
    break;
  }
  return true;
}
// Добавляет к сообщениям свежие статусы
function decorate(friend, msgs) {
  const rc = receipts(), st = myStates(), read = reads().theirs[friend] || 0;
  return msgs.map(m => {
    if (m.clip && !m.mine) return { ...m, like: !!(st[friend + ':' + m.clip.id] || {}).like };
    if (!m.mine) return m;
    const s = (m.clip && rc[m.clip.id]) || {};
    return { ...m, like: !!s.like, status: s.seen ? 'Просмотрено' : read >= m.time ? 'Прочитано' : s.got ? 'Загружено' : 'Отправлено' };
  });
}
// Моменты, полученные от друзей
function moments() {
  const inv = readJson('invites.json', {}), st = myStates(), names = Object.fromEntries(list().map(f => [f.id, f.name]));
  return Object.entries(received()).filter(([, file]) => fs.existsSync(file)).map(([k, file]) => {
    const [friend, id] = k.split(':'), v = inv[k] || {}, s = fs.statSync(file);
    return { friend, id, name: names[friend] || friend, title: v.title || 'Момент', map: v.map || '', size: s.size, time: v.time || s.mtimeMs, url: pathToFileURL(file).href, like: !!(st[k] || {}).like };
  }).sort((a, b) => b.time - a.time);
}

// ===== Переписка =====
async function history(friend) {
  needOnline();
  const me = String(client.steamID);
  let r;
  try { r = await client.chat.getFriendMessageHistory(friend, { maxCount: 80, wantBbcode: false }); }
  catch (e) { session.log('история: ' + e.message); if (/timed? ?out/i.test(e.message)) session.fail('Steam не прислал переписку'); throw new Error('Steam не прислал переписку: ' + e.message); }
  const got = received(), box = outbox(), invites = readJson('invites.json', {}), out = [];
  for (const m of r.messages) {
    const mine = String(m.sender) === me, text = plain(m), time = +m.server_timestamp;
    const c = parseInvite(text);
    if (c) {
      if (!mine) invites[friend + ':' + c.id] = { key: c.key, time, size: c.size, map: c.map, title: c.title };
      const local = mine ? box[c.id] && box[c.id].file : got[friend + ':' + c.id];
      out.push({ mine, time, ord: m.ordinal, clip: { id: c.id, title: c.title, map: c.map, size: local && fs.existsSync(local) ? fs.statSync(local).size : c.size, url: local && fs.existsSync(local) ? pathToFileURL(local).href : null } });
    } else if (OLD.test(text)) {
      if (/^🎬/u.test(text)) out.push({ mine, time, ord: m.ordinal, text: text.split('\n')[0].replace(/Откройте программу.*$/, '') + '(отправлено старой версией, отправьте заново)' });
    } else out.push({ mine, time, ord: m.ordinal, text });
  }
  writeJson('invites.json', invites);
  out.sort((a, b) => a.time - b.time || a.ord - b.ord);
  writeJson(cacheName(friend), out);
  if (relay) watchStates();
  return decorate(friend, out);
}
const cacheName = friend => 'chat-' + String(friend).replace(/\D/g, '') + '.json';
// Сохранённая переписка показывается сразу, даже без связи
const cachedHistory = friend => decorate(friend, readJson(cacheName(friend), [])).map(m => (m.clip && m.clip.url && !fs.existsSync(require('url').fileURLToPath(m.clip.url)) ? { ...m, clip: { ...m.clip, url: null } } : m));
function markRead(friend) { const u = unreadAll(); if (u[friend]) { delete u[friend]; writeJson('unread.json', u); emit('friends-unread', { unread: unread() }); } }

// ===== Что ещё не загружено (для автоматической загрузки) =====
const keyOf = v => (v && typeof v === 'object' ? v.key : v);
let scanned = 0;
async function scan() { // приглашения, пришедшие, пока программа была закрыта
  if (!client || status.state !== 'on' || Date.now() - scanned < 10 * 60e3) return;
  if (!Object.keys(client.myFriends || {}).length) return; // список друзей ещё не пришёл
  scanned = Date.now();
  try {
    const r = await client.chat.getActiveFriendMessageSessions();
    const ids = r.sessions.filter(x => x.time_last_message && Date.now() - x.time_last_message < KEEP)
      .sort((a, b) => b.time_last_message - a.time_last_message).map(x => String(x.steamid_friend)).filter(isFriend).slice(0, 15);
    for (const id of ids) await history(id);
  } catch (e) { scanned = 0; session.log('поиск приглашений: ' + e.message); }
}
async function pending() {
  await scan();
  const got = received();
  return Object.entries(readJson('invites.json', {}))
    .filter(([k, v]) => v && v.time && !got[k] && Date.now() - v.time < KEEP && isFriend(k.split(':')[0]))
    .sort((a, b) => b[1].time - a[1].time)
    .map(([k, v]) => ({ friend: k.split(':')[0], clip: { id: k.split(':')[1], size: v.size, map: v.map, title: v.title } }));
}

// ===== Служебный обмен: договариваемся о прямой передаче =====
const seen = new Set();   // уже обработанные запросы и ответы
const pend = new Map();   // rid -> { friend, id, key }: ждём ответ на свой запрос
function incoming(friend, text) {
  if (!isFriend(friend) || (OLD.test(text) && !/^🎬/u.test(text))) return;
  const c = parseInvite(text);
  if (c) {
    const inv = readJson('invites.json', {});
    inv[friend + ':' + c.id] = { key: c.key, time: Date.now(), size: c.size, map: c.map, title: c.title };
    writeJson('invites.json', inv);
  }
  const u = unreadAll(); u[friend] = (u[friend] || 0) + 1; writeJson('unread.json', u);
  emit('friends-message', { friend, unread: unread(), clip: !!c, text: c ? [c.map, c.title].filter(Boolean).join(' · ') : String(text).slice(0, 120) });
}
function startRelay() {
  if (!relay) relay = createRelay(signal, session.log);
  relay.start();
  Object.values(outbox()).filter(x => x.key && Date.now() - x.time < KEEP).forEach(x => relay.subscribe(topicOf(x.key) + '/req'));
  watchStates();
}
function signal(topic, text) {
  if (stateSignal(topic, text)) return;
  // Друг просит видео: отдаём только тому, кому сами отправляли (ключ есть лишь у него)
  for (const [id, f] of Object.entries(outbox())) {
    if (!f.key || topic !== topicOf(f.key) + '/req') continue;
    const o = unseal(f.key, text), rid = o && String(o.rid || '');
    if (!rid || o.id !== id || seen.has(rid) || Math.abs(Date.now() - o.t) > SIGNAL_TTL) return;
    seen.add(rid);
    serve(f, id, rid, o);
    return;
  }
  for (const [rid, p] of pend) {
    if (topic !== topicOf(p.key) + '/ans/' + rid) continue;
    const o = unseal(p.key, text);
    if (!o) return;
    if (p.prep) { // ответ на просьбу подготовить копию
      if (o.wait) return p.prep.wait();
      pend.delete(rid);
      return p.prep.done(o.ready ? null : String(o.why || 'Друг не смог подготовить клип.').slice(0, 200));
    }
    if (o.wait || o.ready) return;
    pend.delete(rid);
    emit('p2p-answer', { rid, sdp: o.sdp ? String(o.sdp) : null, size: +o.size || 0, why: String(o.why || '').slice(0, 200) });
    return;
  }
}
// Отправитель: готовим копию нужного качества, затем отдаём
const serving = new Map(); // rid -> путь к отдаваемому файлу
async function serve(f, id, rid, o) {
  const q = String(o.q || 'orig');
  if (!fs.existsSync(f.file)) return answer(f.friend, rid, null, id, 'Файл у друга удалён или не найден.');
  if (busy()) return answer(f.friend, rid, null, id, 'Друг сейчас записывает клип. Повторю позже.');
  try {
    if (o.prep) {
      tell(f, rid, { wait: 1 });
      await transcode.variant(f.file, q);
      return tell(f, rid, { ready: 1 });
    }
    serving.set(rid, await transcode.variant(f.file, q));
    setTimeout(() => serving.delete(rid), 3600e3).unref?.();
    emit('p2p-serve', { friend: f.friend, rid, sdp: String(o.sdp || ''), id });
  } catch (e) { session.log('отправка: ' + e.message); answer(f.friend, rid, null, id, e.message); }
}
function tell(f, rid, obj) {
  if (relay) relay.publish(topicOf(f.key) + '/ans/' + String(rid).replace(/[^A-Za-z0-9_-]/g, ''), seal(f.key, obj));
}

// ===== Приём файла (получатель) =====
const incomingFiles = new Map(); // rid -> { fd, part, out, size, got, key }
async function ask(friend, id, extra, more) {
  if (busy()) throw new Error('Идёт запись клипа, загружу позже.');
  const key = keyOf(readJson('invites.json', {})[friend + ':' + id]);
  if (!key) throw new Error('Приглашение не найдено. Откройте переписку ещё раз.');
  startRelay();
  if (!(await relay.ready())) throw new Error('Нет связи с узлом обмена. Проверьте интернет, VPN или zapret и повторите.');
  const rid = crypto.randomBytes(9).toString('base64url');
  pend.set(rid, { friend, id, key, ...more });
  relay.subscribe(topicOf(key) + '/ans/' + rid);
  await new Promise(r => setTimeout(r, 400)); // подписка должна дойти до узла раньше ответа
  relay.publish(topicOf(key) + '/req', seal(key, { id, rid, t: Date.now(), ...extra }));
  return rid;
}
const NO_ANSWER = 'Друг не ответил: его Demo Clipper должен быть открыт и обновлён.';
// Просим сжать клип и ждём, пока копия будет готова
async function prepare(friend, id, q) {
  let rid, timer, done;
  const result = new Promise((res, rej) => { done = why => { clearTimeout(timer); why ? rej(new Error(why)) : res(); }; });
  result.catch(() => {});
  const arm = (ms, why) => { clearTimeout(timer); timer = setTimeout(() => { pend.delete(rid); done(why); }, ms); };
  rid = await ask(friend, id, { prep: 1, q }, { prep: { done, wait: () => arm(5 * 60e3, 'Друг слишком долго сжимает клип.') } });
  if (pend.has(rid)) arm(30000, NO_ANSWER);
  return result;
}
const request = (friend, id, sdp, q) => ask(friend, id, { sdp, q });
function answer(friend, rid, sdp, id, why) {
  const f = outbox()[id];
  if (!f || f.friend !== friend) return;
  tell(f, rid, sdp ? { sdp, size: fs.statSync(serving.get(rid) || f.file).size } : { why });
}
function openIn(rid, friend, id, size, dir) {
  if (!(size > 0 && size <= MAX_SIZE)) throw new Error('Неверный размер файла.');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
  const out = path.join(dir, `clip_${String(friend).replace(/\D/g, '')}_${safe}.mp4`), part = out + '.part';
  incomingFiles.set(rid, { fd: fs.openSync(part, 'w'), part, out, size, got: 0, key: friend + ':' + id });
}
function write(rid, buf) {
  const f = incomingFiles.get(rid);
  if (!f) throw new Error('Загрузка отменена.');
  const b = Buffer.from(buf);
  if (f.got + b.length > f.size) { closeIn(rid, false); throw new Error('Друг прислал больше данных, чем обещал.'); }
  fs.writeSync(f.fd, b); f.got += b.length;
  return f.got;
}
function closeIn(rid, ok) {
  const f = incomingFiles.get(rid);
  if (!f) return null;
  incomingFiles.delete(rid);
  try { fs.closeSync(f.fd); } catch {}
  if (!ok || f.got !== f.size) { fs.unlink(f.part, () => {}); return null; }
  fs.renameSync(f.part, f.out);
  const got = received(); got[f.key] = f.out; writeJson('received.json', got);
  const [from, clipId] = f.key.split(':'); setMine(from, clipId, { got: true });
  return pathToFileURL(f.out).href;
}
// ===== Отдача файла (отправитель): только то, что сами приготовили для этого запроса =====
function fileInfo(rid) {
  try { return { size: fs.statSync(serving.get(rid)).size }; } catch { return null; }
}
function read(rid, offset, len) {
  const file = serving.get(rid);
  if (!file) throw new Error('Нет доступа.');
  const fd = fs.openSync(file, 'r');
  try { const b = Buffer.alloc(Math.min(len, 1 << 20)); const n = fs.readSync(fd, b, 0, b.length, offset); return b.subarray(0, n); }
  finally { fs.closeSync(fd); }
}
function pathOf(friend, id, mine) {
  const p = mine ? (outbox()[id] || {}).file : received()[friend + ':' + id];
  return p && fs.existsSync(p) ? p : null;
}
module.exports = { like, viewed, seenChat, syncStates, moments, setBusy, pending, prepare, start, stop, reconnect, cachedHistory, list, clips, sendClip, sendText, history, markRead, request, answer, openIn, write, closeIn, fileInfo, read, pathOf, setOnEvent, getStatus };
