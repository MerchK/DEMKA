// Настройки программы (userData/settings.json)
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const DEFAULTS = { tray: false, notify: true, outDir: '', cleanDays: 0, maxClipsGB: 0, autoMatches: false, lang: '' };
const file = () => path.join(app.getPath('userData'), 'settings.json');
let data = null;
const all = () => { if (!data) { try { data = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }; } catch { data = { ...DEFAULTS }; } } return data; };
function set(patch) {
  for (const [k, v] of Object.entries(patch || {})) if (k in DEFAULTS && typeof v === typeof DEFAULTS[k]) all()[k] = v;
  try { fs.writeFileSync(file(), JSON.stringify(all())); } catch {}
  return all();
}
const outDir = () => all().outDir || path.join(app.getPath('videos'), 'Demo Clipper');
const lang = () => all().lang || (/^(ru|en|es|de|fr|pt|zh)/.exec(app.getLocale() || '') || [, 'en'])[1];
module.exports = { all, set, outDir, lang };
