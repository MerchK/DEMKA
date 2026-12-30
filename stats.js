// Статистика игроков за один матч, посчитанная по событиям демки.
const W = require('./weaponNames');
const TICK = 64;
const NADE = { hegrenade: 'he', flashbang: 'flash', smokegrenade: 'smoke', molotov: 'fire', incgrenade: 'fire' };
const HIT = { head: 'head', neck: 'head', chest: 'chest', stomach: 'stomach', left_arm: 'arms', right_arm: 'arms', left_leg: 'legs', right_leg: 'legs' };

// ctx: { ids, names, rounds: число, roundOf(tick), sideOf(id, round), winnerOf(round), deaths, hurts, blinds, fires, same(a,b) }
function compute(ctx) {
  const { ids, roundOf, sideOf, winnerOf, rounds, same } = ctx;
  const P = {};
  const side = () => ({ r: 0, w: 0, k: 0, d: 0 });
  ids.forEach(id => { P[id] = { rounds, k: 0, d: 0, a: 0, fa: 0, hs: 0, dmg: 0, utilDmg: 0, kast: 0, openK: 0, openD: 0, tradeK: 0, traded: 0,
    multi: [0, 0, 0, 0, 0, 0], clutch: [0, 1, 2, 3, 4, 5].map(() => [0, 0]), wallbang: 0, smoke: 0, noscope: 0, air: 0, blindKills: 0,
    flashed: 0, flashTime: 0, matesFlashed: 0, selfFlash: 0, teamDmg: 0, teamKills: 0, thrown: { he: 0, flash: 0, smoke: 0, fire: 0 },
    shots: 0, hits: 0, zones: { head: 0, chest: 0, stomach: 0, arms: 0, legs: 0 }, weapons: {}, sides: { T: side(), CT: side() } }; });
  const sideKey = (id, r) => (sideOf(id, r) === 2 ? 'T' : sideOf(id, r) === 3 ? 'CT' : null);
  const weapon = (p, w) => (p.weapons[W.name(w)] ??= { key: W.key(w), k: 0, hs: 0, shots: 0, hits: 0, dmg: 0 });
  const enemy = (a, b) => a && b && a !== b && !same(a, b);

  // Выстрелы и гранаты
  const lastGun = {};
  const timeline = [...ctx.fires.map(e => ({ e, fire: true })), ...ctx.hurts.map(e => ({ e, fire: false }))].sort((x, y) => x.e.tick - y.e.tick || (x.fire ? -1 : 1));
  const hp = {};
  for (const { e, fire } of timeline) {
    if (fire) {
      const id = e.user_steamid, p = P[id], k = W.key(e.weapon);
      if (!p) continue;
      if (NADE[k]) p.thrown[NADE[k]]++;
      else if (W.GUNS.has(k)) { p.shots++; weapon(p, k).shots++; lastGun[id] = { k, tick: e.tick }; }
      continue;
    }
    // Урон: не больше оставшегося здоровья жертвы
    const hk = e.user_steamid + ':' + roundOf(e.tick), before = hp[hk] ?? 100, dmg = Math.max(0, Math.min(e.dmg_health || 0, before));
    hp[hk] = before - dmg;
    const a = e.attacker_steamid, v = e.user_steamid, p = P[a];
    if (!p || a === v) continue;
    if (same(a, v)) { p.teamDmg += dmg; continue; }
    p.dmg += dmg;
    let k = W.key(e.weapon);
    if (k === 'hegrenade' || k === 'inferno' || NADE[k]) { p.utilDmg += dmg; continue; }
    // В событии урона USP-S записан как P2000, M4A1-S как M4A4: берём оружие из последнего выстрела
    const g = lastGun[a];
    if (W.GUNS.has(k) && g && e.tick - g.tick <= TICK / 2) k = g.k;
    const w = weapon(p, k);
    w.dmg += dmg;
    if (W.GUNS.has(k)) { p.hits++; w.hits++; const z = HIT[e.hitgroup]; if (z) p.zones[z]++; }
  }
  for (const e of ctx.blinds) {
    const a = e.attacker_steamid, v = e.user_steamid, p = P[a], t = e.blind_duration || 0;
    if (!p || t < 1) continue;
    if (a === v) p.selfFlash++;
    else if (same(a, v)) p.matesFlashed++;
    else { p.flashed++; p.flashTime += t; }
  }

  const byRound = Array.from({ length: rounds + 1 }, () => []);
  ctx.deaths.forEach(d => { const r = roundOf(d.tick); if (byRound[r]) byRound[r].push(d); });
  for (let r = 1; r <= rounds; r++) {
    const list = byRound[r].sort((a, b) => a.tick - b.tick), win = winnerOf(r);
    const present = ids.filter(id => sideKey(id, r));
    const alive = new Set(present), kills = {}, kast = new Set(), clutch = {};
    let opened = false;
    present.forEach(id => { const s = P[id].sides[sideKey(id, r)]; s.r++; if (win && sideOf(id, r) === win) s.w++; });
    for (const d of list) {
      const a = d.attacker_steamid, v = d.user_steamid, s = d.assister_steamid;
      if (P[v]) { P[v].d++; const k = sideKey(v, r); if (k) P[v].sides[k].d++; }
      alive.delete(v);
      if (enemy(a, v) && P[a]) {
        const p = P[a];
        p.k++; kills[a] = (kills[a] || 0) + 1; kast.add(a);
        const k = sideKey(a, r); if (k) p.sides[k].k++;
        if (d.headshot) p.hs++;
        if (d.penetrated > 0) p.wallbang++;
        if (d.thrusmoke) p.smoke++;
        if (d.noscope) p.noscope++;
        if (d.attackerinair) p.air++;
        if (d.attackerblind) p.blindKills++;
        const w = weapon(p, d.weapon); w.k++; if (d.headshot) w.hs++;
        if (!opened) { opened = true; p.openK++; if (P[v]) P[v].openD++; }
        // Размен: убили того, кто за последние 5 секунд убил нашего
        const traded = list.filter(x => x !== d && x.attacker_steamid === v && x.tick <= d.tick && d.tick - x.tick <= 5 * TICK && same(x.user_steamid, a));
        if (traded.length) { p.tradeK++; traded.forEach(x => { if (P[x.user_steamid]) { P[x.user_steamid].traded++; kast.add(x.user_steamid); } }); }
      } else if (a && a !== v && P[a]) P[a].teamKills++;
      if (P[s] && enemy(s, v)) { P[s].a++; kast.add(s); if (d.assistedflash) P[s].fa++; }
      // Клатч: в команде остался один живой игрок
      for (const t of [2, 3]) {
        const mine = [...alive].filter(id => sideOf(id, r) === t), foes = [...alive].filter(id => sideOf(id, r) === (t === 2 ? 3 : 2)).length;
        if (mine.length === 1 && foes > 0 && !clutch[t]) clutch[t] = { id: mine[0], n: Math.min(foes, 5) };
      }
    }
    present.forEach(id => { if (alive.has(id) || kast.has(id)) P[id].kast++; });
    Object.entries(kills).forEach(([id, n]) => P[id].multi[Math.min(n, 5)]++);
    Object.entries(clutch).forEach(([t, c]) => { if (!win) return; P[c.id].clutch[c.n][1]++; if (+t === win) P[c.id].clutch[c.n][0]++; });
  }
  return P;
}
module.exports = { compute };
