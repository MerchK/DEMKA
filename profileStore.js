// Статистика вошедшего игрока по каждому разобранному матчу: userData/stats/<матч>.json
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const VERSION = 1;
const dir = () => path.join(app.getPath('userData'), 'stats');
const idOf = file => (path.basename(file).match(/^match_(\d+)\.dem$/) || [])[1] || crypto.createHash('md5').update(path.basename(file)).digest('hex').slice(0, 16);
const fileOf = (me, id) => path.join(dir(), `${String(me).replace(/\D/g, '')}_${id}.json`);

function save(file, r, me, time) {
  const s = me && r.stats && r.stats[me], p = r.players.find(x => x.steamid === me);
  if (!s || !p) return;
  const mineX = p.t === 'T', score = r.scores ? (mineX ? r.scores : [r.scores[1], r.scores[0]]) : null;
  const id = idOf(file);
  let at = time;
  if (!at) try { at = fs.statSync(file).mtimeMs; } catch { at = Date.now(); }
  const side = t => r.players.filter(x => x.t === t && x.steamid !== me).map(x => ({ id: x.steamid, name: x.name }));
  const rec = { v: VERSION, id, time: at, map: r.map, score, result: score ? (score[0] > score[1] ? 'win' : score[0] < score[1] ? 'loss' : 'draw') : null, mates: side(p.t), stats: s };
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(fileOf(me, id), JSON.stringify(rec));
}
function list(me) {
  if (!me) return [];
  try {
    return fs.readdirSync(dir()).filter(f => f.startsWith(me + '_') && f.endsWith('.json'))
      .map(f => { try { return JSON.parse(fs.readFileSync(path.join(dir(), f), 'utf8')); } catch { return null; } })
      .filter(x => x && x.v === VERSION).sort((a, b) => b.time - a.time);
  } catch { return []; }
}
// Скачанные демки, по которым статистики ещё нет
function missing(me, demos) {
  try {
    return fs.readdirSync(demos).filter(f => /\.dem$/i.test(f)).map(f => path.join(demos, f)).filter(f => !fs.existsSync(fileOf(me, idOf(f))));
  } catch { return []; }
}
const has = (me, id) => fs.existsSync(fileOf(me, id));
// История матчей из Steam. Steam отдаёт только последние несколько, поэтому накапливаем их здесь
const histFile = me => path.join(app.getPath('userData'), `history_${String(me).replace(/\D/g, '')}.json`);
const history = me => { try { return JSON.parse(fs.readFileSync(histFile(me), 'utf8')); } catch { return []; } };
function remember(me, matches) {
  if (!me || !Array.isArray(matches)) return;
  const all = new Map(history(me).map(m => [m.id, m]));
  for (const m of matches) {
    const { url, downloaded, ...keep } = m;
    const old = all.get(m.id) || {};
    all.set(m.id, { ...old, ...keep, map: keep.map || old.map || '' });
  }
  try { fs.writeFileSync(histFile(me), JSON.stringify([...all.values()].sort((a, b) => b.time - a.time))); } catch {}
}
module.exports = { save, list, missing, idOf, has, history, remember };
