// Меню профиля, вкладка «Профиль» (статистика) и «Моменты друзей / Мои клипы».
(() => {
  const go = n => { if (curStep !== n) { if (curStep < 4) prevStep = curStep; step(n); } };
  const back = () => step(prevStep);
  $('#profback').onclick = $('#momback').onclick = back;

  // ===== Меню по щелчку на аватар =====
  const menu = $('#pmenu');
  $('#prof').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('#pm-logout').hidden = $('#slogout').style.display === 'none'; };
  addEventListener('click', e => { if (!menu.contains(e.target)) menu.hidden = true; });
  menu.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    menu.hidden = true;
    const w = b.dataset.go;
    if (w === 'profile') { go(6); loadProfile(); }
    if (w === 'friends') { if (curStep !== 5) { const p = curStep < 4 ? curStep : prevStep; $('#frbtn').click(); prevStep = p; } }
    if (w === 'moments' || w === 'mine') { go(7); tab = w; loadMoments(); }
    if (w === 'settings') go(4);
    if (w === 'update') $('#ver').click();
    if (w === 'logout') { $('#slogout').click(); step(1); }
  };

  // ===== Профиль =====
  let data = { matches: [], history: [] }, sec = 'main', who = null;
  const SECTIONS = [['main', 'Обзор'], ['weapons', 'Оружие'], ['maps', 'Карты'], ['clutch', 'Клатчи'], ['util', 'Гранаты'], ['matches', 'Матчи'], ['mates', 'Напарники']];
  const RANKS = ['Без звания', 'Silver I', 'Silver II', 'Silver III', 'Silver IV', 'Silver Elite', 'Silver Elite Master', 'Gold Nova I', 'Gold Nova II', 'Gold Nova III', 'Gold Nova Master',
    'Master Guardian I', 'Master Guardian II', 'Master Guardian Elite', 'Distinguished Master Guardian', 'Legendary Eagle', 'Legendary Eagle Master', 'Supreme Master First Class', 'Global Elite'];
  const RL = { win: 'ПОБЕДА', loss: 'ПОРАЖЕНИЕ', draw: 'НИЧЬЯ' };
  const div = (a, b) => (b ? a / b : 0), f1 = n => n.toFixed(1), f2 = n => n.toFixed(2), pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '–');

  // Складываем статистику нескольких матчей
  function total(list) {
    const add = (t, s) => {
      for (const [k, v] of Object.entries(s)) {
        if (k === 'key') t[k] = v;
        else if (typeof v === 'number') t[k] = (t[k] || 0) + v;
        else if (Array.isArray(v)) { t[k] ??= []; add(t[k], v); }
        else if (v && typeof v === 'object') { t[k] ??= {}; add(t[k], v); }
      }
      return t;
    };
    const t = list.reduce((acc, m) => add(acc, m.stats), {});
    t.matches = list.length;
    for (const r of ['win', 'loss', 'draw']) t[r] = list.filter(m => m.result === r).length;
    return t;
  }
  // Приближение рейтинга HLTV 2.0: точная формула HLTV не опубликована
  function rating(t) {
    if (!t.rounds) return 0;
    const kpr = t.k / t.rounds, dpr = t.d / t.rounds, apr = t.a / t.rounds, impact = 2.13 * kpr + 0.42 * apr - 0.41;
    return Math.max(0, 0.0073 * (t.kast / t.rounds * 100) + 0.3591 * kpr - 0.5329 * dpr + 0.2372 * impact + 0.0032 * (t.dmg / t.rounds) + 0.1587);
  }
  const cards = l => `<div class="cards">${l.map(([v, n]) => `<div class="card"><b>${v}</b><span>${n}</span></div>`).join('')}</div>`;
  const table = (head, rows) => `<div class="tscroll"><table class="tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const meter = (name, part, all, text) => `<div class="meter"><span>${name}</span><u><i style="width:${all ? Math.min(100, part / all * 100) : 0}%"></i></u><span>${text}</span></div>`;
  const clutchSum = t => (t.clutch || []).reduce((a, c) => [a[0] + (c[0] || 0), a[1] + (c[1] || 0)], [0, 0]);

  const VIEW = {
    main(t) {
      const sides = ['T', 'CT'].map(n => { const s = t.sides[n]; return [n, s.r, pct(s.w, s.r), s.k, s.d, f2(div(s.k, s.d))]; });
      const zones = [['head', 'Голова'], ['chest', 'Грудь'], ['stomach', 'Живот'], ['arms', 'Руки'], ['legs', 'Ноги']];
      return '<h3>Бой</h3>' + cards([[f2(rating(t)), 'Рейтинг (приблизительный)'], [f2(div(t.k, t.d)), 'K/D'], [Math.round(div(t.dmg, t.rounds)), 'ADR'], [pct(t.kast, t.rounds), 'KAST'],
        [pct(t.hs, t.k), 'Убийства в голову'], [pct(t.hits, t.shots), 'Точность'], [`${t.k} / ${t.d} / ${t.a}`, 'У / С / П'], [f2(div(t.k, t.rounds)), 'Убийств за раунд']])
        + '<h3>Первые контакты и размены</h3>' + cards([[t.openK, 'Первых убийств в раунде'], [t.openD, 'Умирал первым'], [pct(t.openK, t.openK + t.openD), 'Выиграно открывающих дуэлей'], [t.tradeK, 'Разменял тиммейта'], [t.traded, 'Вас разменяли'], [t.mvps || 0, 'MVP']])
        + '<h3>Особые убийства</h3>' + cards([[pct(t.wallbang, t.k), 'Сквозь стену'], [pct(t.smoke, t.k), 'Сквозь смок'], [pct(t.noscope, t.k), 'Без прицела'], [pct(t.air, t.k), 'В прыжке'], [pct(t.blindKills, t.k), 'Ослеплённым']])
        + '<h3>Серии за раунд</h3>' + cards([2, 3, 4, 5].map(n => [t.multi[n] || 0, n === 5 ? 'Эйсы' : `По ${n} убийства`]))
        + '<h3>Куда попадаете</h3>' + zones.map(([k, n]) => meter(n, t.zones[k], t.hits, pct(t.zones[k], t.hits))).join('')
        + '<h3>Стороны</h3>' + table(['Сторона', 'Раунды', 'Выиграно', 'Убийства', 'Смерти', 'K/D'], sides);
    },
    weapons(t) {
      const rows = Object.entries(t.weapons || {}).filter(([, w]) => w.k || w.shots).sort((a, b) => b[1].k - a[1].k || b[1].dmg - a[1].dmg)
        .map(([n, w]) => [`<img class="wic" data-w="${esc(w.key)}" alt="" hidden>${esc(n)}`, w.k, pct(w.hs, w.k), w.shots, pct(w.hits, w.shots), w.dmg]);
      return table(['Оружие', 'Убийства', 'В голову', 'Выстрелы', 'Точность', 'Урон'], rows);
    },
    maps(t, list) {
      const names = [...new Set(list.map(m => m.map))];
      const rows = names.map(n => { const l = list.filter(m => m.map === n), s = total(l); return [esc(mapTitle(n)), l.length, `${s.win} / ${s.loss} / ${s.draw}`, pct(s.win, l.length), f2(div(s.k, s.d)), Math.round(div(s.dmg, s.rounds)), pct(s.kast, s.rounds), f2(rating(s))]; })
        .sort((a, b) => b[1] - a[1]);
      return table(['Карта', 'Матчи', 'П / Пр / Н', 'Победы', 'K/D', 'ADR', 'KAST', 'Рейтинг'], rows);
    },
    clutch(t) {
      const [w, n] = clutchSum(t);
      return cards([[`${w} из ${n}`, 'Выиграно клатчей'], [pct(w, n), 'Успех']])
        + [1, 2, 3, 4, 5].map(i => { const c = t.clutch[i] || [0, 0]; return meter(`1 против ${i}`, c[0] || 0, c[1] || 0, `${c[0] || 0} из ${c[1] || 0}`); }).join('');
    },
    util(t) {
      const th = t.thrown;
      return '<h3>Брошено за матч в среднем</h3>' + cards([[f1(div(th.smoke, t.matches)), 'Дымовых'], [f1(div(th.flash, t.matches)), 'Световых'], [f1(div(th.he, t.matches)), 'Осколочных'], [f1(div(th.fire, t.matches)), 'Зажигательных']])
        + '<h3>Результат</h3>' + cards([[t.utilDmg, 'Урон гранатами'], [f1(div(t.utilDmg, t.rounds)), 'Урона гранатами за раунд'], [t.flashed, 'Ослеплено врагов'], [f2(div(t.flashed, th.flash)), 'Врагов на одну флешку'], [t.fa, 'Убийств по вашим флешкам']])
        + '<h3>Ошибки</h3>' + cards([[t.matesFlashed, 'Ослеплено своих'], [t.selfFlash, 'Самофлешей'], [t.teamDmg, 'Урон по своим'], [t.teamKills, 'Убийств своих']]);
    },
    matches(t, list) {
      return table(['Карта', 'Дата', 'Итог', 'Счёт', 'У / С / П', 'ADR', 'Рейтинг'], list.map(m => {
        const s = total([m]);
        return [esc(mapTitle(m.map)), new Date(m.time).toLocaleDateString(LOC()), m.result ? `<span class="badge ${m.result}">${RL[m.result]}</span>` : '–', m.score ? m.score.join(' : ') : '–', `${s.k} / ${s.d} / ${s.a}`, Math.round(div(s.dmg, s.rounds)), f2(rating(s))];
      }));
    },
    mates(t, list) {
      const all = {};
      list.forEach(m => m.mates.forEach(x => { const a = all[x.id] ??= { name: x.name, n: 0, w: 0 }; a.n++; a.name = x.name; if (m.result === 'win') a.w++; }));
      const rows = Object.values(all).filter(a => a.n > 1).sort((a, b) => b.n - a.n).slice(0, 20).map(a => [esc(a.name), a.n, a.w, pct(a.w, a.n)]);
      return rows.length ? table(['Напарник', 'Матчей вместе', 'Побед', 'Доля побед'], rows) : '<p class="hint">Здесь появятся игроки, с которыми вы сыграли хотя бы два разобранных матча.</p>';
    },
  };

  // Все матчи: история Steam (накопленная) плюс разобранные демки
  function merged() {
    const all = new Map();
    for (const m of data.history) all.set(m.id, { id: m.id, time: m.time * 1000, map: m.map, result: m.result, score: m.score, k: m.k, d: m.d, a: m.a, mvps: m.mvps || 0, hs: m.k > 0 && m.hs != null ? Math.round(m.hs * m.k / 100) : null });
    for (const m of data.matches) all.set(m.id, { id: m.id, time: m.time, map: m.map, result: m.result, score: m.score, k: m.stats.k, d: m.stats.d, a: m.stats.a, mvps: m.stats.mvps || 0, hs: m.stats.hs });
    return [...all.values()].filter(m => m.k != null).sort((a, b) => b.time - a.time);
  }
  function sum(list) {
    const t = { matches: list.length, k: 0, d: 0, a: 0, mvps: 0, hs: 0, hsKills: 0, win: 0, loss: 0, draw: 0 };
    for (const m of list) {
      t.k += m.k; t.d += m.d; t.a += m.a; t.mvps += m.mvps;
      if (m.hs != null) { t.hs += m.hs; t.hsKills += m.k; }
      if (m.result) t[m.result]++;
    }
    return t;
  }
  function renderAll(list) {
    const t = sum(list), names = [...new Set(list.map(m => m.map))];
    const maps = names.map(n => { const l = list.filter(m => m.map === n), s = sum(l); return [esc(mapTitle(n)), l.length, `${s.win} / ${s.loss} / ${s.draw}`, pct(s.win, l.length), f2(div(s.k, s.d)), f1(div(s.k, l.length))]; }).sort((a, b) => b[1] - a[1]);
    return '<h3>Итого</h3>' + cards([[t.matches, 'матчей'], [pct(t.win, t.matches), 'Доля побед'], [`${t.win} / ${t.loss} / ${t.draw}`, 'П / Пр / Н'], [f2(div(t.k, t.d)), 'K/D'], [`${t.k} / ${t.d} / ${t.a}`, 'У / С / П'],
      [f1(div(t.k, t.matches)), 'Убийств за матч'], [pct(t.hs, t.hsKills), 'Убийства в голову'], [t.mvps, 'MVP']])
      + '<h3>Карты</h3>' + table(['Карта', 'Матчи', 'П / Пр / Н', 'Победы', 'K/D', 'Убийств за матч'], maps)
      + '<h3>Матчи</h3>' + table(['Карта', 'Дата', 'Итог', 'Счёт', 'У / С / П', 'K/D'], list.map(m => [esc(mapTitle(m.map)), new Date(m.time).toLocaleDateString(LOC()), m.result ? `<span class="badge ${m.result}">${RL[m.result]}</span>` : '–', m.score && m.score.length === 2 ? m.score.join(' : ') : '–', `${m.k} / ${m.d} / ${m.a}`, f2(div(m.k, m.d))]));
  }
  let src = 'demos';
  function render() {
    const map = $('#pmap').value, n = +$('#pcount').value || Infinity;
    $('#psrc').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.src === src));
    const list = data.matches.filter(m => !map || m.map === map).slice(0, n);
    if (src === 'all') {
      const l = merged().filter(m => !map || m.map === map).slice(0, n), t = sum(l);
      $('#proftabs').innerHTML = '';
      $('#profhead').innerHTML = who ? `<div class="phead"><img src="${who.avatar || PHA}" alt=""><div><b>${esc(who.name)}</b></div></div>` : '';
      $('#profnote').textContent = `Всего накоплено матчей: ${merged().length}. Steam отдаёт только последние матчи, поэтому история растёт с этой версии.`;
      $('#profbody').innerHTML = t.matches ? renderAll(l) : '<p class="hint">Матчей пока нет. Войдите в Steam и обновите список матчей.</p>';
      return;
    }
    $('#profnote').textContent = `Статистика считается по демкам, разобранным на этом компьютере: ${data.matches.length}.`;
    $('#proftabs').innerHTML = SECTIONS.map(([k, n]) => `<button class="tab ${sec === k ? 'on' : ''}" data-s="${k}">${n}</button>`).join('');
    const t = list.length ? total(list) : null;
    const last = data.matches.find(m => m.stats.rank), rank = last ? (last.stats.rankType === 11 ? `Premier ${last.stats.rank.toLocaleString(LOC())}` : `${RANKS[last.stats.rank] || last.stats.rank} (${esc(mapTitle(last.map))})`) : '';
    $('#profhead').innerHTML = who ? `<div class="phead"><img src="${who.avatar || PHA}" alt=""><div><b>${esc(who.name)}</b><br><small>${esc(rank)}</small></div>${t ? `<div class="kpi">
      <div><b>${t.matches}</b><small>матчей</small></div><div><b>${pct(t.win, t.matches)}</b><small>${t.win} / ${t.loss} / ${t.draw}</small></div><div><b>${f2(rating(t))}</b><small>рейтинг</small></div><div><b>${f2(div(t.k, t.d))}</b><small>K/D</small></div></div>` : ''}</div>` : '';
    $('#profbody').innerHTML = t ? VIEW[sec](t, list) : `<p class="hint">${data.me ? 'Статистики пока нет. Скачайте и откройте матч из списка или нажмите «Разобрать».' : 'Войдите в Steam через QR-код, чтобы видеть свою статистику.'}</p>`;
    fillIcons($('#profbody'));
  }
  async function loadProfile() {
    data = await api.profileData();
    who = data.me ? (await api.steamProfile().catch(() => null)) || { name: 'Вы' } : null;
    const maps = [...new Set([...data.matches, ...data.history].map(m => m.map).filter(Boolean))], keep = $('#pmap').value;
    $('#pmap').innerHTML = '<option value="">Все карты</option>' + maps.map(m => `<option value="${esc(m)}">${esc(mapTitle(m))}</option>`).join('');
    $('#pmap').value = maps.includes(keep) ? keep : '';
    $('#profscan').hidden = !data.missing; $('#profscan').textContent = `Разобрать скачанные демки (${data.missing})`;
    render();
  }
  $('#pmap').onchange = $('#pcount').onchange = render;
  $('#psrc').onclick = e => { const b = e.target.closest('button'); if (b) { src = b.dataset.src; render(); } };
  $('#proftabs').onclick = e => { const b = e.target.closest('.tab'); if (b) { sec = b.dataset.s; render(); } };
  $('#profscan').onclick = async () => {
    $('#profscan').disabled = true;
    const r = await api.profileScan();
    $('#profscan').disabled = false;
    await loadProfile();
    if (r.failed) $('#profnote').textContent += ` Не удалось прочитать демок: ${r.failed}.`;
  };
  api.onProfileProgress(p => { $('#profscan').textContent = `Разбираю ${p.i} из ${p.n}…`; });

  // ===== Моменты друзей и мои клипы =====
  let tab = 'moments', items = [];
  async function loadMoments() {
    $('#momtitle').textContent = tab === 'mine' ? 'Мои клипы' : 'Моменты друзей';
    $('#momtabs').innerHTML = [['moments', 'От друзей'], ['mine', 'Мои']].map(([k, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('');
    const want = tab;
    const list = want === 'mine' ? await api.frClips() : await api.frMoments();
    if (tab !== want) return;
    items = list;
    $('#momgrid').innerHTML = items.length ? items.map((c, i) => want === 'mine'
      ? `<div class="mcard"><b>${esc(c.map ? mapTitle(c.map) + ' · ' : '')}${esc(c.t)}</b><small>${mb(c.size)} · ${new Date(c.mtime).toLocaleDateString(LOC())}</small><button class="ghost" data-i="${i}">Показать в папке</button></div>`
      : `<div class="mcard"><b>${esc(c.map ? mapTitle(c.map) + ' · ' : '')}${esc(c.title)}</b><small>от ${esc(c.name)} · ${new Date(c.time).toLocaleDateString(LOC())} · ${mb(c.size)}</small><video controls preload="metadata" src="${esc(c.url)}" data-i="${i}"></video>
         <div class="foot"><button class="like ${c.like ? 'on' : ''}" data-like="${i}" title="Нравится">${c.like ? '♥' : '♡'}</button><button class="ghost" data-i="${i}">Показать в папке</button></div></div>`).join('')
      : `<p class="hint">${want === 'mine' ? 'Пока нет записанных клипов.' : 'Здесь появятся моменты, которые вам прислали друзья.'}</p>`;
  }
  $('#momtabs').onclick = e => { const b = e.target.closest('.tab'); if (b) { tab = b.dataset.t; loadMoments(); } };
  $('#momgrid').onclick = e => {
    const h = e.target.closest('[data-like]');
    if (h) { const c = items[h.dataset.like]; c.like = !c.like; api.frLike(c.friend, c.id, c.like); h.classList.toggle('on', c.like); h.textContent = c.like ? '♥' : '♡'; return; }
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const c = items[b.dataset.i];
    if (tab === 'mine') api.frShowClip(c.file); else api.frShow(c.friend, c.id, false);
  };
  $('#momgrid').addEventListener('play', e => { const c = items[e.target.dataset.i]; if (c && tab === 'moments') api.frViewed(c.friend, c.id); }, true);
})();
