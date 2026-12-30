const dp = require('@laihoe/demoparser2');
const W = require('./weaponNames');
const { compute } = require('./stats');
const TICK = 64;
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const safe = (f, d) => { try { return f() ?? d; } catch { return d; } };
const ev = (file, name, pe, oe) => safe(() => dp.parseEvent(file, name, pe, oe), []);
const human = id => id && id !== '0';

const EVENT_NAMES = ['begin_new_match', 'round_freeze_end', 'round_end', 'player_death', 'player_hurt', 'player_blind', 'hegrenade_detonate', 'flashbang_detonate', 'smokegrenade_detonate', 'molotov_detonate', 'weapon_fire'];
// Один проход по демке вместо десяти. Если формат ответа неожиданный, возвращаем null и работаем по-старому.
function batchEvents(file, pe) {
  const raw = safe(() => dp.parseEvents(file, EVENT_NAMES, pe, []), null);
  if (!Array.isArray(raw)) return null;
  const out = {};
  for (const it of raw) {
    const n = it && (it.event_name || it.name), rows = it && (it.game_events || it.events || it.data || it.rows);
    if (!n) continue;
    (out[n] ??= []).push(...(Array.isArray(rows) ? rows : [it]));
  }
  const d = out.player_death;
  return d && d.length && d[0].tick != null ? out : null;
}
function parseDemo(file, me) {
  const header = safe(() => dp.parseHeader(file), {});
  const info = safe(() => dp.parsePlayerInfo(file), []).filter(p => human(p.steamid));
  if (!info.length) throw new Error('В файле не найдено игроков: это точно демка CS2?');
  const batch = batchEvents(file, ['team_num', 'health']);
  const E = (name, pe) => (batch ? batch[name] || [] : ev(file, name, ['team_num', 'health']));
  const T = ['team_num'];

  // Раунды: отсчёт от конца заморозки, разминка отбрасывается
  const start = E('begin_new_match').map(e => e.tick).pop() ?? 0;
  const freeze = E('round_freeze_end').map(e => e.tick).filter(t => t >= start).sort((a, b) => a - b);
  const ends = E('round_end').map(e => e.tick).filter(t => t >= start);
  const roundOf = t => Math.max(1, freeze.filter(f => f <= t).length);
  const when = t => { const r = roundOf(t); return { round: r, time: fmt(Math.max(0, (t - (freeze[r - 1] ?? t)) / TICK)) }; };

  const deaths = E('player_death', T).filter(e => e.tick >= start);
  const hurts = E('player_hurt', T).filter(e => e.tick >= start);
  const blinds = E('player_blind', T).filter(e => e.tick >= start);
  const rounds = Math.max(1, freeze.length);

  // Команда = сторона, с которой начинали матч; счёт на конец матча и по половинам
  const startSide = {}, finalOf = {};
  let scores = null, firstHalf = null;
  const lastTick = (ends.at(-1) ?? 0) + 128;
  safe(() => dp.parseTicks(file, ['team_num', 'team_rounds_total'], [lastTick]), []).forEach(r => { if (human(r.steamid)) finalOf[r.steamid] = r.team_rounds_total; });
  safe(() => dp.parseTicks(file, ['team_num'], [(freeze[0] ?? start) + 1]), []).forEach(r => { if (human(r.steamid)) startSide[r.steamid] = r.team_num; });
  const sideAt = id => startSide[id] ?? info.find(p => p.steamid === id)?.team_number;
  const xs = info.find(p => sideAt(p.steamid) === 2), ys = info.find(p => sideAt(p.steamid) === 3);
  if (xs && ys && finalOf[xs.steamid] != null && finalOf[ys.steamid] != null) scores = [finalOf[xs.steamid], finalOf[ys.steamid]]; // [начинали за T, начинали за CT]
  const half = info.length <= 4 ? 8 : 12;
  const winSide = e => { const w = String(e.winner).toUpperCase(); return w === '2' || w === 'T' ? 2 : w === '3' || w === 'CT' ? 3 : 0; };
  const rEnds = E('round_end').filter(e => e.tick >= start).slice(0, half);
  if (rEnds.length) firstHalf = [rEnds.filter(e => winSide(e) === 2).length, rEnds.filter(e => winSide(e) === 3).length];

  const stats = {};
  info.forEach(p => { stats[p.steamid] = { steamid: p.steamid, name: p.name, team: sideAt(p.steamid), k: 0, d: 0, a: 0, dmg: 0 }; });
  const S = id => stats[id];
  const slotOf = {}; // номер для spec_player = userid + 1
  deaths.forEach(d => { for (const k of ['user', 'attacker']) { const id = d[k + '_steamid'], u = d[k + '_userid']; if (human(id) && Number.isInteger(u)) slotOf[id] = u + 1; } });
  // Свои = та же команда по стороне старта (не зависит от смены сторон и от полей team_num в событиях)
  const sameTeam = (a, b) => a !== b && sideAt(a) != null && sideAt(a) === sideAt(b);
  const teamkill = d => sameTeam(d.attacker_steamid, d.user_steamid);

  const events = [];
  const add = (sid, type, tick, title, sub, end, extra) => { if (S(sid)) events.push({ sid, type, tick, endTick: end || tick, title, sub, ...when(tick), ...extra }); };
  const dealt = {}; // урон игрока по раундам: ключ "steamid:раунд"
  hurts.forEach(h => {
    if (!S(h.attacker_steamid) || h.attacker_steamid === h.user_steamid || sameTeam(h.attacker_steamid, h.user_steamid)) return;
    S(h.attacker_steamid).dmg += h.dmg_health || 0;
    dealt[h.attacker_steamid + ':' + roundOf(h.tick)] = true;
  });

  // Подробная статистика для вкладки «Профиль»
  const matchStats = () => {
    const sides = {};
    safe(() => dp.parseTicks(file, ['team_num'], freeze), []).forEach(r => { sides[r.steamid + ':' + roundOf(r.tick)] = r.team_num; });
    const winners = {};
    E('round_end').filter(e => e.tick >= start).forEach(e => { winners[roundOf(e.tick)] = winSide(e); });
    const P = compute({ ids: info.map(p => p.steamid), rounds: freeze.length, roundOf, same: sameTeam, deaths, hurts, blinds,
      fires: E('weapon_fire').filter(e => e.tick >= start), sideOf: (id, r) => sides[id + ':' + r], winnerOf: r => winners[r] });
    safe(() => dp.parseTicks(file, ['rank', 'comp_rank_type', 'mvps', 'damage_total', 'utility_damage_total', 'enemies_flashed_total'], [lastTick]), []).forEach(r => {
      const s = P[r.steamid];
      if (!s) return;
      Object.assign(s, { rank: r.rank || 0, rankType: r.comp_rank_type || 0, mvps: r.mvps || 0 });
      if (r.damage_total > 0) Object.assign(s, { dmg: r.damage_total, utilDmg: r.utility_damage_total ?? s.utilDmg, flashed: r.enemies_flashed_total ?? s.flashed });
    });
    return P;
  };

  const multi = {};
  deaths.forEach(d => {
    const a = d.attacker_steamid, v = d.user_steamid, r = roundOf(d.tick);
    if (S(v)) S(v).d++;
    if (S(d.assister_steamid) && !teamkill(d)) S(d.assister_steamid).a++;
    if (a && a !== v && S(a)) {
      if (teamkill(d)) { add(a, 'err', d.tick, 'Убийство тиммейта', `Раунд ${r} · ${d.user_name}`); return; }
      S(a).k++;
      const flags = [d.headshot && 'в голову', d.noscope && 'ноускоп', d.thrusmoke && 'сквозь смок', d.attackerinair && 'в прыжке', d.attackerblind && 'вслепую'].filter(Boolean);
      add(a, 'kill', d.tick, `${W.name(d.weapon)}${flags.length ? ' · ' + flags.join(', ') : ''}`, `Раунд ${r} · ${d.user_name}`, undefined, { w: W.key(d.weapon) });
      (multi[a + ':' + r] ??= []).push(d.tick);
    }
    if (S(v)) {
      add(v, 'death', d.tick, 'Смерть', `${W.name(d.weapon || 'world')}${d.attacker_name ? ' · ' + d.attacker_name : ''}`, undefined, { w: W.key(d.weapon) });
      if (!dealt[v + ':' + r]) add(v, 'err', d.tick, 'Смерть без урона', `Раунд ${r} · не нанёс урона до смерти`);
    }
  });
  const HL = { 3: 'Тройное убийство', 4: 'Четверное убийство', 5: 'Эйс' };
  Object.entries(multi).forEach(([k, ticks]) => {
    if (ticks.length >= 3) add(k.split(':')[0], 'hl', ticks[0], HL[Math.min(ticks.length, 5)], `${ticks.length} убийств за раунд`, ticks[ticks.length - 1], { kills: ticks });
  });

  // Флешки: одна граната = одно событие. Самофлеш и ослеплённые свои (от 1 с)
  const nameOf = {}; info.forEach(p => { nameOf[p.steamid] = p.name; });
  const fl = {};
  blinds.forEach(b => {
    const dur = b.blind_duration || 0, a = b.attacker_steamid, u = b.user_steamid;
    if (!S(a) || dur < 1 || (a !== u && !sameTeam(a, u))) return;
    const g = (fl[a + ':' + b.tick] ??= { a, tick: b.tick, self: 0, mates: [] });
    if (a === u) g.self = Math.max(g.self, dur); else g.mates.push([b.user_name || nameOf[u] || '?', dur]);
  });
  Object.values(fl).forEach(g => {
    if (g.self) add(g.a, 'err', g.tick, 'Самофлеш', `Ослеп на ${g.self.toFixed(1)} с`);
    if (g.mates.length) add(g.a, 'err', g.tick, 'Флешка по своим', g.mates.map(m => `${m[0]} ${m[1].toFixed(1)} с`).join(', '));
  });
  // Урон по своим: суммируем по паре «кто → кому» внутри раунда
  const tdm = {};
  hurts.forEach(h => {
    if (!S(h.attacker_steamid) || !sameTeam(h.attacker_steamid, h.user_steamid) || !(h.dmg_health > 0)) return;
    const g = (tdm[h.attacker_steamid + ':' + h.user_steamid + ':' + roundOf(h.tick)] ??= { a: h.attacker_steamid, v: h.user_name, first: h.tick, last: h.tick, dmg: 0, w: h.weapon });
    g.dmg += h.dmg_health; g.last = h.tick;
  });
  Object.values(tdm).forEach(g => add(g.a, 'err', g.first, `Урон по своим: ${g.dmg}`, `${g.v || '?'}${g.w ? ' · ' + W.name(g.w) : ''}`, g.last, { w: W.key(g.w) }));
  const NADES = { hegrenade_detonate: 'Осколочная', flashbang_detonate: 'Флешка', smokegrenade_detonate: 'Дымовая', molotov_detonate: 'Молотов' };
  const NADE_KEY = { hegrenade_detonate: 'hegrenade', flashbang_detonate: 'flashbang', smokegrenade_detonate: 'smokegrenade', molotov_detonate: 'molotov' };
  Object.entries(NADES).forEach(([name, title]) => E(name).filter(e => e.tick >= start).forEach(e => add(e.user_steamid, 'nade', e.tick, title, `Раунд ${when(e.tick).round}`, undefined, { w: NADE_KEY[name] })));

  events.sort((a, b) => a.tick - b.tick);
  const stats4 = safe(() => matchStats(), null);
  const players = Object.values(stats).map(p => ({
    steamid: p.steamid, name: p.name, slot: slotOf[p.steamid], t: p.team === 3 ? 'CT' : 'T',
    k: p.k, d: p.d, a: p.a, adr: Math.round((stats4 && stats4[p.steamid] ? stats4[p.steamid].dmg : p.dmg) / rounds),
  })).sort((a, b) => b.k - a.k);

  return { stats: stats4, map: header.map_name || 'карта неизвестна', duration: fmt((ends.at(-1) ?? 0) / TICK / 60 * 60), scores, firstHalf, half, me: me && stats[me] ? me : null, players, events, rounds: freeze };
}
module.exports = { parseDemo };
