// Уменьшенная копия клипа для друга: он выбирает качество, сжимаем перед отправкой.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { app } = require('electron');

const PRESETS = { '1080': { h: 1080, fps: 60, rate: 12 }, '720': { h: 720, fps: 60, rate: 6 }, '480': { h: 480, fps: 30, rate: 2 } };
const dir = () => path.join(app.getPath('userData'), 'send-cache');
const ffmpegBin = require('./ffmpegPath');
const run = args => new Promise(res => {
  const p = spawn(ffmpegBin(), args, { windowsHide: true, stdio: 'ignore' });
  p.on('close', res); p.on('error', () => res(-1));
});
const jobs = new Map();
let chain = Promise.resolve(); // сжимаем по одному, чтобы не нагружать компьютер

async function make(file, p, out) {
  fs.mkdirSync(dir(), { recursive: true });
  const tmp = out.replace(/\.mp4$/, '.tmp.mp4');
  const head = ['-y', '-i', file, '-vf', `scale=-2:'min(${p.h},ih)',fps=${p.fps},format=yuv420p`];
  const tail = ['-maxrate', p.rate + 'M', '-bufsize', p.rate * 2 + 'M', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', tmp];
  let code = await run([...head, '-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '27', '-b:v', '0', ...tail]);
  if (code !== 0) code = await run([...head, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', ...tail]); // нет видеокарты NVIDIA
  if (code !== 0) { fs.rmSync(tmp, { force: true }); throw new Error('Не удалось сжать клип.'); }
  fs.renameSync(tmp, out);
}
// Путь к файлу в нужном качестве (или оригинал, если он и так меньше)
async function variant(file, q) {
  const p = PRESETS[q];
  if (!p) return file;
  const st = fs.statSync(file);
  const out = path.join(dir(), crypto.createHash('md5').update(`${file}|${st.size}|${q}`).digest('hex') + '.mp4');
  if (!fs.existsSync(out)) {
    if (!jobs.has(out)) {
      const j = chain.then(() => make(file, p, out));
      chain = j.catch(() => {});
      jobs.set(out, j.finally(() => jobs.delete(out)));
    }
    await jobs.get(out);
  }
  return fs.statSync(out).size < st.size ? out : file;
}
// Временные копии старше трёх дней удаляются
function clean() {
  try {
    for (const f of fs.readdirSync(dir())) {
      const p = path.join(dir(), f);
      if (Date.now() - fs.statSync(p).mtimeMs > 3 * 864e5) fs.rmSync(p, { force: true });
    }
  } catch {}
}
module.exports = { variant, clean };
