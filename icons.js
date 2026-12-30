// Значки оружия берутся из установленной у пользователя CS2 (архив pak01_dir.vpk), в программу они не вложены.
const fs = require('fs');
const path = require('path');
const DIR = 'panorama/images/icons/equipment';

// Разбор оглавления VPK: расширение → папка → имя → где лежат данные
function index(vpk) {
  const fd = fs.openSync(vpk, 'r');
  try {
    const head = Buffer.alloc(28); fs.readSync(fd, head, 0, 28, 0);
    if (head.readUInt32LE(0) !== 0x55aa1234) return null;
    const hl = head.readUInt32LE(4) === 2 ? 28 : 12, size = head.readUInt32LE(8);
    const tree = Buffer.alloc(size); fs.readSync(fd, tree, 0, size, hl);
    let p = 0;
    const str = () => { const e = tree.indexOf(0, p); const s = tree.toString('utf8', p, e); p = e + 1; return s; };
    const out = {};
    for (let ext = str(); ext; ext = str()) for (let dir = str(); dir; dir = str()) for (let name = str(); name; name = str()) {
      const pre = tree.readUInt16LE(p + 4), archive = tree.readUInt16LE(p + 6), offset = tree.readUInt32LE(p + 8), length = tree.readUInt32LE(p + 12);
      p += 18;
      if (ext === 'vsvg_c' && dir === DIR) out[name] = { archive, offset: archive === 0x7fff ? hl + size + offset : offset, length, preload: tree.subarray(p, p + pre) };
      p += pre;
    }
    return out;
  } finally { fs.closeSync(fd); }
}
function svgOf(vpk, e) {
  const body = Buffer.alloc(e.length);
  if (e.length) {
    const file = e.archive === 0x7fff ? vpk : vpk.replace(/_dir\.vpk$/, '_' + String(e.archive).padStart(3, '0') + '.vpk');
    const fd = fs.openSync(file, 'r');
    try { fs.readSync(fd, body, 0, e.length, e.offset); } finally { fs.closeSync(fd); }
  }
  const all = Buffer.concat([e.preload, body]), a = all.indexOf('<svg'), b = all.lastIndexOf('</svg>');
  return a >= 0 && b > a ? all.subarray(a, b + 6) : null;
}
let found = null, toc = null;
const cache = new Map();
async function icons(keys, gameDir) {
  const out = {};
  try {
    if (!toc) {
      const dir = await gameDir();
      if (!dir) return out;
      found = path.join(dir, 'game', 'csgo', 'pak01_dir.vpk');
      toc = index(found);
    }
    for (const k of keys.map(String).slice(0, 100)) {
      if (!cache.has(k)) {
        const e = toc[k] || (/^(knife|bayonet)/.test(k) ? toc.knife : null) || (k === 'world' ? null : toc[k.replace(/_off$/, '')]);
        const svg = e && svgOf(found, e);
        cache.set(k, svg ? 'data:image/svg+xml;base64,' + svg.toString('base64') : null);
      }
      if (cache.get(k)) out[k] = cache.get(k);
    }
  } catch {}
  return out;
}
module.exports = { icons, index, svgOf };
