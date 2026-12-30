// Лимит места: старые демки удаляются, старые клипы уходят в корзину. По умолчанию всё выключено.
const fs = require('fs');
const path = require('path');
const { app, shell } = require('electron');
const settings = require('./settings');
const profile = require('./profileStore');
// Только файлы, которые создала сама программа: в выбранной папке могут лежать чужие видео
const OURS = /^(((de|cs|ar|gd)_[^_]+|[^_]+)_.+_r\d+_[a-z]+_\d+|clip_\d+_[A-Za-z0-9_-]+)\.mp4$/;

async function run(me) {
  const s = settings.all(), now = Date.now();
  if (s.cleanDays > 0 && me) {
    const dir = path.join(app.getPath('userData'), 'demos');
    let files = [];
    try { files = fs.readdirSync(dir); } catch {}
    for (const f of files.filter(f => /^match_\d+\.dem$/.test(f))) {
      const p = path.join(dir, f);
      try { if (now - fs.statSync(p).mtimeMs > s.cleanDays * 864e5 && profile.has(me, profile.idOf(p))) fs.unlinkSync(p); } catch {} // только разобранные
    }
  }
  if (s.maxClipsGB > 0) {
    const out = settings.outDir(), list = [];
    for (const dir of [out, path.join(out, 'Получено')]) {
      try {
        for (const f of fs.readdirSync(dir)) if (OURS.test(f)) { const p = path.join(dir, f), st = fs.statSync(p); list.push({ p, size: st.size, time: st.mtimeMs }); }
      } catch {}
    }
    let total = list.reduce((t, x) => t + x.size, 0);
    for (const x of list.sort((a, b) => a.time - b.time)) {
      if (total <= s.maxClipsGB * 1024 ** 3) break;
      if (now - x.time < 3600e3) continue; // только что записанное не трогаем
      try { await shell.trashItem(x.p); total -= x.size; } catch {}
    }
  }
}
module.exports = { run, OURS };
