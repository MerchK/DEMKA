// Защита настроек игры. Перед запуском CS2 копируем её конфиги и на время сеанса делаем файлы «только чтение»,
// чтобы игра не могла их перезаписать. После закрытия игры возвращаем всё как было (содержимое и атрибуты).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const run = (c, a) => new Promise(r => execFile(c, a, { windowsHide: true }, (e, o) => r(e ? '' : String(o))));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let dir = null;
const init = d => { dir = d; };
const manifest = () => path.join(dir, 'manifest.json');
const hash = f => { try { return crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex'); } catch { return null; } };
const setRO = (f, ro) => { try { const m = fs.statSync(f).mode; fs.chmodSync(f, ro ? m & ~0o222 : m | 0o222); } catch {} };

async function steamPath() {
  const o = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath']);
  const m = o.match(/SteamPath\s+REG_SZ\s+(.+)/);
  return m ? m[1].trim().replace(/\//g, '\\') : null;
}
// Папка установленной CS2 (в любой библиотеке Steam)
async function gameDir() {
  const steam = await steamPath();
  if (!steam) return null;
  const libs = [steam];
  try { for (const m of fs.readFileSync(path.join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8').matchAll(/"path"\s+"([^"]+)"/g)) libs.push(m[1].replace(/\\\\/g, '\\')); } catch {}
  const l = libs.find(x => fs.existsSync(path.join(x, 'steamapps', 'appmanifest_730.acf')));
  return l ? path.join(l, 'steamapps', 'common', 'Counter-Strike Global Offensive') : null;
}
async function gameFiles() {
  const steam = await steamPath();
  if (!steam) return [];
  const libs = [steam], out = [];
  try { for (const m of fs.readFileSync(path.join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8').matchAll(/"path"\s+"([^"]+)"/g)) libs.push(m[1].replace(/\\\\/g, '\\')); } catch {}
  for (const l of libs) {
    if (!fs.existsSync(path.join(l, 'steamapps', 'appmanifest_730.acf'))) continue;
    const cfg = path.join(l, 'steamapps', 'common', 'Counter-Strike Global Offensive', 'game', 'csgo', 'cfg');
    try { for (const f of fs.readdirSync(cfg)) if (/^(cs2_video\.txt|autoexec\.cfg|config\.cfg|cs2_(user|machine).*)$/i.test(f)) out.push(path.join(cfg, f)); } catch {}
    break;
  }
  try {
    const ud = path.join(steam, 'userdata');
    for (const u of fs.readdirSync(ud)) {
      const c = path.join(ud, u, '730', 'local', 'cfg');
      if (!fs.existsSync(c)) continue;
      for (const f of fs.readdirSync(c)) if (/^(cs2_|autoexec|config\.cfg|video)/i.test(f)) out.push(path.join(c, f));
    }
  } catch {}
  return out;
}
const gameRunning = async () => /cs2\.exe/i.test(await run('tasklist', ['/FI', 'IMAGENAME eq cs2.exe', '/NH']));

async function backup() {
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(manifest())) { await restore(true); } // прошлая копия не была возвращена: сначала вернём её
  const list = (await gameFiles()).map((src, i) => {
    const n = i + '_' + path.basename(src);
    fs.copyFileSync(src, path.join(dir, n));
    return { src, n, h: hash(src), ro: !(fs.statSync(src).mode & 0o200) };
  });
  fs.writeFileSync(manifest(), JSON.stringify(list));
  for (const f of list) setRO(f.src, true); // игра не сможет перезаписать файл
}
// force: вернуть, даже если игра ещё работает (используется только перед новой копией)
async function restore(force) {
  if (!dir || !fs.existsSync(manifest())) return;
  // Ждём полного закрытия игры (до 3 минут): она дописывает конфиги в самый последний момент
  if (!force) for (let i = 0; i < 360 && await gameRunning(); i++) await sleep(500);
  const list = JSON.parse(fs.readFileSync(manifest(), 'utf8'));
  const apply = () => {
    for (const { src, n, h, ro } of list) {
      try {
        setRO(src, false);
        if (hash(src) !== h) fs.copyFileSync(path.join(dir, n), src);
        setRO(src, !!ro);
      } catch {}
    }
  };
  apply();
  await sleep(1500); // Steam/игра могут записать файл с задержкой: проверяем второй раз
  apply();
  fs.renameSync(manifest(), path.join(dir, 'last-restored.json'));
}
// На случай аварийного закрытия приложения: при старте возвращаем настройки, если игра не запущена
async function restoreStale() {
  if (!dir || !fs.existsSync(manifest())) return;
  if (await gameRunning()) return;
  await restore(true);
}
module.exports = { gameDir, init, backup, restore, restoreStale };
