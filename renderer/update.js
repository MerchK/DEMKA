// Полоска «доступна новая версия»
(() => {
  const el = id => document.getElementById(id);
  let manual = false, hidden = '';
  const show = (text, button, later = true) => {
    el('updtext').textContent = text;
    el('updgo').hidden = !button; el('updgo').textContent = button || '';
    el('updlater').hidden = !later;
    el('upd').hidden = false;
  };
  const render = s => {
    if (s.state === 'available') { if (manual || hidden !== s.version) show(`Доступна новая версия ${s.version}`, 'Обновить'); }
    else if (s.state === 'downloading') show(`Скачиваю версию ${s.version}: ${s.percent}%`, '', false);
    else if (s.state === 'ready') show(`Версия ${s.version} скачана. Программа перезапустится.`, 'Установить');
    else if (s.state === 'latest' && manual) show('У вас последняя версия.', '');
    else if (s.state === 'off' && manual) show('Обновления работают в программе, установленной через setup.exe.', '');
    else if (s.state === 'error' && (manual || s.version)) show('Не удалось проверить или скачать обновление: ' + s.error, '');
    if (['latest', 'off', 'error'].includes(s.state)) manual = false;
  };
  const get = async () => {
    const r = await api.updGet();
    if (r && r.error) show(r.error, 'Установить');
  };
  el('updgo').onclick = get;
  el('updlater').onclick = async () => { el('upd').hidden = true; hidden = (await api.updState()).version || ''; };
  el('ver').title = 'Проверить обновления';
  el('ver').onclick = e => { e.stopPropagation(); manual = true; api.updCheck(); };
  api.onUpdate(render);
  api.updState().then(render);
})();
