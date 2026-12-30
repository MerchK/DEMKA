// Вкладка «Настройки»
(async () => {
  const keys = ['tray', 'notify', 'autoMatches', 'cleanDays', 'maxClipsGB'];
  const s = await api.settingsGet();
  const show = v => { $('#s-dir').textContent = v.dir; };
  for (const k of keys) {
    const e = $('#s-' + k), box = e.type === 'checkbox';
    if (box) e.checked = !!s[k]; else e.value = String(s[k]);
    e.onchange = () => api.settingsSet({ [k]: box ? e.checked : +e.value });
  }
  show(s);
  $('#s-lang').value = s.lang;
  setLang(s.lang); // окно перезагрузится, если язык отличается от сохранённого
  $('#s-lang').onchange = async e => { await api.settingsSet({ lang: e.target.value }); setLang(e.target.value); };
  $('#s-pick').onclick = async () => show({ dir: await api.pickDir() });
  $('#s-default').onclick = async () => show(await api.settingsSet({ outDir: '' }));
})();
