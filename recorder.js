const { spawn, execFile } = require('child_process');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 2121, TICK = 64;
const AUDIO_TRIM = 0.75; // сек: на сколько звук стартует раньше видео. Если звук опережает картинку, увеличьте; отстаёт, уменьшите
const CQ = { 1: 34, 2: 29, 3: 25, 4: 21, 5: 16 };            // качество NVENC (меньше число = лучше)
const MAXRATE = { 1: 10, 2: 20, 3: 35, 4: 60, 5: 130 };          // потолок битрейта, Мбит/с при 60 к/с
const sleep = ms => new Promise(r => setTimeout(r, ms));
const run = (c, a) => new Promise(res => execFile(c, a, { windowsHide: true }, (e, out) => res(e ? '' : out)));
const unknown = new Set();
let onClose = () => {}, loadedDemo = null, hooks = { before: async () => {}, after: async () => {} }, weSpawned = false, exitP = null;
const sent = new Set();
const CRITICAL = new Set(['spec_player', 'spec_player_by_accountid', 'spec_lock_to_accountid', 'spec_mode', 'spec_autodirector', 'demo_goto', 'demo_pause', 'demo_resume', 'demoui', 'spec_show_xray']);
let demoUiHidden = false, sock = null, ff = null, cancelled = false, logFile = null;

const log = s => { if (logFile) fs.appendFile(logFile, s, () => {}); };
// Ожидание конкретных сообщений игры в консоли: быстрее, чем ждать «на всякий случай»
const waiters = []; let tail = '';
const feed = t => { tail = (tail + t).slice(-600); for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].re.test(tail)) { waiters[i].res(waiters[i].re.exec(tail) || true); waiters.splice(i, 1); } };
const waitFor = (re, ms) => new Promise(res => { tail = ''; const w = { re, res }; waiters.push(w); setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); res(false); } }, ms); });
const nameRe = n => new RegExp('prediction for player slot \\d+ \\(' + String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\)');
const samePath = (a, b) => String(a || '').replace(/\\/g, '/').toLowerCase() === String(b || '').replace(/\\/g, '/').toLowerCase();
// Перемотка с проверкой: игра сообщает тик, на котором остановилась. Если не тот, пробуем ещё раз
async function gotoTick(t) {
  t = Math.max(1, Math.round(t));
  for (let k = 0; k < 2; k++) {
    const w = waitFor(/Demo Skipping finished at tick (\d+)/, 8000);
    cmd(`demo_goto ${t} 0`);
    const m = await w;
    const got = m && m[1] ? +m[1] : null;
    log(`[goto] нужно ${t}, игра ${got}\n`);
    if (got == null || Math.abs(got - t) <= 128) return { want: t, got };
  }
  return { want: t, got: null };
}
const setXray = on => cmd('spec_show_xray ' + (on ? 1 : 0)); // контуры игроков сквозь стены в демке
const setClean = () => { cmd('sv_cheats 1'); cmd('cl_draw_only_deathnotices 1'); for (const v of ['cl_showfps', 'cl_trueview_show_status', 'cl_hud_telemetry_frametime_show', 'cl_hud_telemetry_ping_show', 'cl_hud_telemetry_serverrecvmargin_graph_show', 'cl_hud_telemetry_net_misdelivery_show', 'net_graph']) cmd(v + ' 0'); };
const ffmpegBin = require('./ffmpegPath');
const cmd = c => { if (sock && !sock.destroyed) { sent.add(c.split(' ')[0]); sock.write(c + '\n'); log('> ' + c + '\n'); } };
const connect = () => new Promise(res => { const s = net.connect(PORT, '127.0.0.1'); s.once('connect', () => res(s)); s.once('error', () => res(null)); });
const setLog = f => { logFile = f; fs.writeFileSync(f, ''); };

async function steamExe() {
  const out = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamExe']);
  const m = out.match(/SteamExe\s+REG_SZ\s+(.+)/);
  const p = m ? m[1].trim().replace(/\//g, '\\') : 'C:\\Program Files (x86)\\Steam\\steam.exe';
  return fs.existsSync(p) ? p : null;
}

// Звук только игры (WASAPI process loopback, Windows 10 20348+): пишем сырой PCM, пропуски тишины заполняем нулями
const audioCls = () => { try { const m = require('loopback-capture'); return m.LoopbackCapture || (m.default && m.default.LoopbackCapture); } catch { return null; } };
async function cs2Pid() {
  const m = (await run('tasklist', ['/FI', 'IMAGENAME eq cs2.exe', '/FO', 'CSV', '/NH'])).match(/"cs2\.exe","(\d+)"/i);
  return m ? +m[1] : null;
}
function startAudio(pid, file) {
  const Cls = audioCls();
  if (!Cls) return null;
  try {
    const cap = new Cls(), fd = fs.openSync(file, 'w'), t0 = Date.now(); let frames = 0, started = false;
    const pad = target => { const n = target - frames; if (n > 480) { fs.writeSync(fd, Buffer.alloc(n * 4)); frames += n; } };
    // Тишина добавляется только перед первым куском и при настоящих паузах. Мелкие задержки доставки не считаются паузой,
    // иначе вставки накапливались бы и звук всё сильнее отставал.
    cap.start(pid, chunk => { const f = chunk.length >> 2, at = Math.round((Date.now() - t0) * 48) - f; if (!started || at - frames > 48 * 250) pad(at); started = true; fs.writeSync(fd, chunk); frames += f; });
    return { t0, stop() { try { cap.stop(); } catch {} pad(Math.round((Date.now() - t0) * 48)); fs.closeSync(fd); return file; } };
  } catch (e) { log('[audio] ' + e.message + '\n'); return null; }
}
function afterExit() {
  if (!weSpawned) return exitP || Promise.resolve();
  weSpawned = false;
  exitP = (async () => {
    await hooks.after(); // сам дождётся полного закрытия игры и вернёт настройки
  })();
  return exitP;
}
const playDemo = demo => { cmd(`playdemo "${demo.replace(/\\/g, '/')}"`); loadedDemo = demo; demoUiHidden = false; };
async function closeGame() {
  cmd('quit');
  for (let i = 0; i < 24 && sock; i++) await sleep(250);
  if (/cs2\.exe/i.test(await run('tasklist', ['/FI', 'IMAGENAME eq cs2.exe', '/NH']))) await run('taskkill', ['/IM', 'cs2.exe', '/F']);
  sock = null; loadedDemo = null;
  await afterExit();
}
async function launch(demo, res, mode, screen) {
  cancelled = false;
  if (sock) sock.destroy();
  sock = await connect();
  if (!sock) {
    if (/cs2\.exe/i.test(await run('tasklist', ['/FI', 'IMAGENAME eq cs2.exe', '/NH'])))
      return { ok: false, error: 'CS2 уже запущена без нужных параметров. Полностью закройте игру и повторите.' };
    const steam = await steamExe();
    if (!steam) return { ok: false, error: 'Не найден Steam. Установите его или запустите вручную.' };
    // fs: окно без рамок на весь экран (разрешение монитора); win: окно выбранного размера
    const [w, h] = (mode === 'fs' && screen ? screen : res || '1920×1080').split('×');
    await hooks.before(); weSpawned = true; // сохраняем настройки игры, вернём после закрытия
    spawn(steam, ['-applaunch', '730', '-insecure', '-novid', '-netconport', String(PORT), '-windowed', '-noborder', '-width', w, '-height', h], { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; i < 90 && !sock; i++) { await sleep(2000); sock = await connect(); }
    if (!sock) { await afterExit(); return { ok: false, error: 'Не удалось подключиться к игре за 3 минуты. Проверьте, что Steam запущен и CS2 открылась.' }; }
    await sleep(8000);
  }
  sock.on('error', () => {}); sock.on('data', d => { const t = String(d); log(t); for (const m of t.matchAll(/Unknown command '([^']+)'/g)) unknown.add(m[1]); feed(t); }); { const s = sock; s.on('close', () => { if (sock === s) { sock = null; loadedDemo = null; cancelled = true; onClose(); afterExit(); } }); }
  demoUiHidden = false; // после playdemo панель управления демкой показана
  playDemo(demo);
  return { ok: true };
}

// Находит окно CS2, ставит его поверх всех окон в левый верхний угол и возвращает область картинки
const PS = `param([string]$Mode = 'top')
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W {
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out R r);
 [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref P p);
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int c, uint f);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 public struct R { public int l, t, r, b; } public struct P { public int x, y; }
}
"@
[W]::SetProcessDPIAware() | Out-Null
$p = Get-Process cs2 -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) { $h = $p.MainWindowHandle } else { $h = [W]::FindWindow($null, "Counter-Strike 2") }
if ($h -eq [IntPtr]::Zero) { "none"; exit }
if ($Mode -eq 'normal') { [W]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, 3) | Out-Null; "ok"; exit }
[W]::ShowWindow($h, 9) | Out-Null
[W]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, 0x41) | Out-Null
[W]::SetForegroundWindow($h) | Out-Null
Start-Sleep -Milliseconds 500
$r = New-Object W+R; [W]::GetClientRect($h, [ref]$r) | Out-Null
$pt = New-Object W+P; [W]::ClientToScreen($h, [ref]$pt) | Out-Null
"$($pt.x) $($pt.y) $($r.r) $($r.b)"`;
async function gameRect(mode = 'top') {
  const f = path.join(os.tmpdir(), 'dc_win.ps1');
  fs.writeFileSync(f, '\ufeff' + PS);
  const raw = await new Promise(res => execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f, '-Mode', mode], { windowsHide: true },
    (e, out, err) => res(String(out) + String(err || '') + (e ? ' ' + e.message : ''))));
  log(`[window ${mode}] ${raw.trim()}\n`);
  const m = raw.match(/^(-?\d+) (-?\d+) (\d+) (\d+)/m);
  return m ? { x: +m[1], y: +m[2], w: +m[3] & ~1, h: +m[4] & ~1 } : null;
}

async function monitorHz() {
  const out = await run('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_VideoController | Where-Object { $_.CurrentRefreshRate } | Select-Object -First 1).CurrentRefreshRate']);
  const n = parseInt(out, 10);
  return n > 0 ? n : null;
}
function startFfmpeg(file, o, rect, enc) {
  const crop = rect ? `:video_size=${rect.w}x${rect.h}:offset_x=${rect.x}:offset_y=${rect.y}` : '';
  const src = `ddagrab=output_idx=0:framerate=${o.fps}:draw_mouse=0${crop}`;
  const mr = Math.min(240, Math.round(MAXRATE[o.q] * Math.max(1, o.fps / 60)) * (o.post ? 2 : 1)); // перед улучшением пишем почти без потерь
  const codec = o.codec === 'hevc' ? ['-c:v', 'hevc_nvenc', '-tag:v', 'hvc1', '-profile:v', 'main'] : ['-c:v', 'h264_nvenc', '-profile:v', 'high'];
  const best = o.q === 5;
  const nv = [...codec, '-preset', best ? 'p6' : 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(o.post ? (best ? 12 : 17) : CQ[o.q]), '-b:v', '0', '-maxrate', mr + 'M', '-bufsize', mr * 2 + 'M', '-spatial-aq', '1', ...(best ? ['-temporal-aq', '1'] : []), '-g', String(o.fps * 2)];
  const cpuVf = `hwdownload,format=bgra,scale=${o.w}:${o.h}:flags=bicubic,format=yuv420p`;
  let args;
  if (enc === 'nvenc') args = ['-y', '-f', 'lavfi', '-i', src, ...nv, '-movflags', '+faststart', file];            // всё на видеокарте
  else if (enc === 'nvenc-cpu') args = ['-y', '-f', 'lavfi', '-i', src, '-vf', cpuVf, ...nv, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file];
  else args = ['-y', '-f', 'lavfi', '-i', src, '-vf', cpuVf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(CQ[o.q]), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file];
  args.splice(1, 0, '-stats_period', '0.1');
  log(`[ffmpeg ${enc}] ` + args.join(' ') + '\n');
  ff = spawn(ffmpegBin(), args, { windowsHide: true });
  const me = ff;
  try { os.setPriority(ff.pid, os.constants.priority.PRIORITY_HIGH); } catch {}
  let err = '';
  ff.stderr.on('data', d => { err = (err + d).slice(-600); if (!me.tFirst && /frame=\s*[1-9]/.test(String(d))) me.tFirst = Date.now(); });
  ff.on('error', e => { err = e.message; });
  ff.exited = new Promise(res => ff.on('close', code => { log(`[ffmpeg exit ${code}] ${err}\n`); res({ code, err }); }));
}
async function stopFfmpeg() {
  if (!ff) return;
  const f = ff; ff = null;
  try { f.stdin.write('q'); } catch {}
  await Promise.race([f.exited, sleep(8000).then(() => f.kill())]);
}
const mux = (v, a, out, trim) => new Promise(res => {
  const p = spawn(ffmpegBin(), ['-y', '-i', v, ...(trim >= 0 ? ['-ss', trim.toFixed(3)] : ['-itsoffset', (-trim).toFixed(3)]), '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', a, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', out], { windowsHide: true });
  p.on('close', res); p.on('error', res);
});

// Камера на нужного игрока: сначала прямой выбор, затем фиксация камеры на нём
const pick = (o, full) => {
  if (full) { cmd('spec_autodirector 0'); cmd('spec_mode 1'); } // режим обязательно до выбора цели
  if (o.slot) cmd(`spec_player ${o.slot}`);
  if (!/^\d/.test(o.player)) cmd(`spec_player "${String(o.player).replace(/"/g, '')}"`);
  cmd(`spec_player_by_accountid ${o.account}`); cmd(`spec_lock_to_accountid ${o.account}`);
};
// Ждёт клип и каждую секунду возвращает камеру на нужного игрока (если его случайно переключили)
async function watch(ms, o) {
  const end = Date.now() + ms; let last = 0;
  while (Date.now() < end && !cancelled) {
    await sleep(200);
    if (Date.now() - last > 4000) { last = Date.now(); cmd(`spec_lock_to_accountid ${o.account}`); }
  }
}

const concat = (files, out) => new Promise(res => {
  const list = path.join(os.tmpdir(), 'dc_concat_' + Date.now() + '.txt');
  fs.writeFileSync(list, files.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const p = spawn(ffmpegBin(), ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { windowsHide: true });
  p.on('close', c => { fs.unlink(list, () => {}); res(c === 0); });
  p.on('error', () => res(false));
});
const procs = new Set();
const runFf = args => new Promise(res => {
  const p = spawn(ffmpegBin(), args, { windowsHide: true }); procs.add(p);
  let err = ''; p.stderr.on('data', d => { err = (err + d).slice(-500); });
  p.on('close', c => { procs.delete(p); log(`[ffmpeg post exit ${c}] ${err}\n`); res(c); });
  p.on('error', () => { procs.delete(p); res(-1); });
});
const CQ2 = { 1: 30, 2: 26, 3: 22, 4: 19, 5: 15 };
// Второй проход: увеличение до выбранного разрешения и перекодирование с лучшими настройками
async function enhance(inf, outf, o, outW, outH) {
  const mr = Math.round(MAXRATE[o.quality] * (outW * outH) / (1920 * 1080) * Math.max(1, o.fps / 60) * 0.5);
  const enc = o.codec === 'hevc' || (o.fps > 60 && outH > 1440) ? ['-c:v', 'hevc_nvenc', '-tag:v', 'hvc1'] : ['-c:v', 'h264_nvenc', '-profile:v', 'high'];
  const rc = ['-rc', 'vbr', '-cq', String(CQ2[o.quality]), '-b:v', '0', '-maxrate', mr + 'M', '-bufsize', mr * 2 + 'M', '-g', String(o.fps * 2)];
  const scale = ['-vf', `scale=${outW}:${outH}:flags=lanczos`], tail = ['-c:a', 'copy', '-movflags', '+faststart', outf];
  const tries = [
    [...enc, '-preset', 'p7', '-tune', 'hq', '-multipass', 'fullres', '-spatial-aq', '1', '-temporal-aq', '1', '-rc-lookahead', '24', ...rc],
    [...enc, '-preset', 'p5', '-tune', 'hq', ...rc],
  ];
  for (const t of tries) { if (cancelled) return false; if ((await runFf(['-y', '-i', inf, ...scale, ...t, ...tail])) === 0) return true; }
  return !cancelled && (await runFf(['-y', '-i', inf, ...scale, '-c:v', 'libx264', '-preset', 'medium', '-crf', String(CQ2[o.quality]), '-pix_fmt', 'yuv420p', ...tail])) === 0;
}
// Предпросмотр в игре (без записи): один или несколько фрагментов подряд
let pvToken = 0;
async function preview(o) {
  if (!sock) throw new Error('Игра не запущена.');
  const my = ++pvToken, reached = [];
  const segs = o.segs && o.segs.length ? o.segs : [{ start: o.start, end: o.end }];
  if (o.demo && !samePath(o.demo, loadedDemo)) { playDemo(o.demo); await sleep(15000); }
  await gameRect('top');
  if (!!o.clean !== demoUiHidden) { cmd('demoui'); demoUiHidden = !!o.clean; }
  if (o.clean) setClean();
  setXray(!!o.xray);
  for (let i = 0; i < segs.length && pvToken === my && sock; i++) {
    cmd('demo_pause');
    reached.push(await gotoTick(segs[i].start));
    const sw = waitFor(nameRe(o.player), 1500); pick(o, true); await sw;
    cmd('demo_resume');
    const endAt = Date.now() + ((segs[i].end - segs[i].start) / TICK) * 1000; let last = 0;
    while (Date.now() < endAt && pvToken === my && sock) { await sleep(200); if (Date.now() - last > 1000) { last = Date.now(); pick(o, false); } }
  }
  if (pvToken === my) { cmd('demo_pause'); gameRect('normal'); }
  return { finished: pvToken === my, reached };
}
// Перезапуск демки: если что-то пошло не так (сбилась камера, зависла перемотка), загружаем её заново, не закрывая игру
async function restartDemo(o) {
  if (!sock) throw new Error('Игра не запущена.');
  const demo = (o && o.demo) || loadedDemo;
  if (!demo) throw new Error('Не выбрана демка.');
  pvToken++;
  const w = waitFor(/Demo Skipping finished at tick 0\b/, 120000);
  playDemo(demo);
  const ok = await w;
  await sleep(500);
  if (!ok) throw new Error('Демка не загрузилась за 2 минуты. Нажмите «Закрыть игру» и запустите её заново.');
  return { ok: true };
}
function stopPreview() { pvToken++; cmd('demo_pause'); gameRect('normal'); }
async function record0(o, onProgress, dir) {
  let audioWarn = '', pid = null;
  if (o.audio) { pid = await cs2Pid(); if (!pid || !audioCls()) audioWarn = 'Звук игры не записан: не найден процесс игры или модуль звука. '; }
  const audio = !!o.audio && !audioWarn;
  cancelled = false;
  if (!sock) throw new Error('Нет связи с игрой. Запустите заново.');
  fs.mkdirSync(dir, { recursive: true });
  const [w, h] = o.res.split('×').map(Number);
  if (o.demo && !samePath(o.demo, loadedDemo)) { // в игре открыта другая демка
    onProgress({ i: 0, n: o.clips.length, text: 'Загружаю выбранную демку в игру…' });
    playDemo(o.demo); await sleep(15000);
  }
  const rect = await gameRect();
  const hz = await monitorHz();
  // Захват должен совпадать с частотой обновления монитора (или делить её нацело), иначе кадры идут неравномерно и видно микро-фризы
  let fps = o.fps;
  if (hz) { if (o.fps >= hz * 0.8) fps = hz; else { const k = Math.max(1, Math.round(hz / o.fps)); fps = hz % k === 0 ? hz / k : Math.min(o.fps, hz); } }
  log(`[fps] запрошено ${o.fps}, монитор ${hz || '?'} Гц, пишу ${fps}\n`);
  // Картинка игры бывает крупнее выбранного видео (полный экран): тогда второй проход уменьшает, а если выбран выход выше, то увеличивает
  const capW = rect ? rect.w : w, capH = rect ? rect.h : h;
  const tH = o.outH > 0 ? o.outH : h;
  const outH = Math.abs(tH - capH) > 2 ? tH : 0;
  const opt = { w: capW, h: capH, fps, q: o.quality, codec: o.codec, post: !!outH };
  const done = []; let enc = 'nvenc';
  log(`[rect] ${JSON.stringify(rect)}\n`);
  if (!!o.clean !== demoUiHidden) { cmd('demoui'); demoUiHidden = !!o.clean; await sleep(300); }
  if (o.clean) setClean();
  setXray(!!o.xray);
  // Запись одного фрагмента демки в файл out (со звуком игры, если включён)
  const re = nameRe(o.player);
  const seg = async (sg, out) => {
    cmd('demo_pause');
    await gotoTick(sg.start); // ждём подтверждение игры, а не фиксированные секунды
    const switched = waitFor(re, 1500);
    pick(o, true);
    await switched;
    const vfile = audio ? out.replace(/\.mp4$/, '.v.mp4') : out;
    let acap = null;
    if (audio) { acap = startAudio(pid, path.join(os.tmpdir(), path.basename(out) + '.pcm')); if (acap) await sleep(150); else audioWarn = 'Не удалось запустить запись звука игры. '; }
    for (;;) {
      startFfmpeg(vfile, opt, rect, enc);
      const early = await Promise.race([ff.exited, sleep(700).then(() => null)]);
      if (!early) break;
      ff = null;
      const next = { nvenc: 'nvenc-cpu', 'nvenc-cpu': 'x264' }[enc];
      if (!next) throw new Error('FFmpeg не запустился: ' + early.err);
      enc = next;
    }
    const fobj = ff;
    cmd('demo_resume');
    await watch(((sg.end - sg.start) / TICK) * 1000, o);
    await stopFfmpeg();
    cmd('demo_pause');
    const afile = acap ? acap.stop() : null;
    if (cancelled) { if (afile) fs.unlink(afile, () => {}); fs.unlink(vfile, () => {}); return false; }
    // Сдвиг звука считается по факту: от старта записи звука до появления первого кадра видео
    const trim = (fobj && fobj.tFirst && acap ? (fobj.tFirst - acap.t0) / 1000 - 0.01 : AUDIO_TRIM) - (o.audioOffset || 0) / 1000;
    log(`[sync] сдвиг звука ${trim.toFixed(3)} с (ручная поправка ${o.audioOffset || 0} мс)\n`);
    if (afile) { await mux(vfile, afile, out, trim); fs.unlink(afile, () => {}); fs.unlink(vfile, () => {}); }
    else if (audio) fs.renameSync(vfile, out);
    return true;
  };
  for (let i = 0; i < o.clips.length && !cancelled; i++) {
    const c = o.clips[i];
    const segs = c.segs && c.segs.length ? c.segs : [{ start: c.start, end: c.end }];
    const name = `${o.map}_${o.player}_r${c.round}_${c.type}_${segs[0].start}`.replace(/[^\p{L}\p{N}._-]/gu, '_');
    const final = path.join(dir, name + '.mp4'), parts = [];
    for (let k = 0; k < segs.length && !cancelled; k++) {
      onProgress({ i, n: o.clips.length, text: `${rect ? '' : '[окно игры не найдено, пишу весь экран] '}Клип ${i + 1} из ${o.clips.length}: раунд ${c.round}, ${c.title}${segs.length > 1 ? ` (часть ${k + 1} из ${segs.length})` : ''}` });
      const out = segs.length > 1 ? path.join(dir, `${name}.part${k}.mp4`) : final;
      if (await seg(segs[k], out)) parts.push(out);
    }
    if (cancelled) { parts.forEach(f => fs.unlink(f, () => {})); continue; }
    if (parts.length > 1) { // склеиваем фрагменты в один файл без перекодирования
      if (await concat(parts, final)) { parts.forEach(f => fs.unlink(f, () => {})); done.push(final); }
      else { audioWarn += 'Не удалось склеить части клипа, они сохранены отдельными файлами. '; done.push(...parts); }
    } else done.push(final);
  }
  if (outH && !cancelled && done.length) {
    const outW = Math.round((capW * outH / capH) / 2) * 2;
    for (let i = 0; i < done.length && !cancelled; i++) {
      onProgress({ i, n: done.length, text: `Обрабатываю видео (${outH}p): ${i + 1} из ${done.length}` });
      const f = done[i], tmp = f.replace(/\.mp4$/, '.up.mp4');
      if (await enhance(f, tmp, { ...o, fps }, outW, outH)) { fs.unlinkSync(f); fs.renameSync(tmp, f); }
      else { fs.unlink(tmp, () => {}); audioWarn += 'Не удалось улучшить видео, оставлена исходная версия. '; }
    }
  }
  if (!sock) throw new Error('Игра была закрыта во время записи.');
  return { done, cancelled, unknown: [...unknown].filter(u => sent.has(u) && CRITICAL.has(u)), warn: (rect ? '' : 'Окно игры не найдено, записан весь экран (подробности в netcon.log). ') + (fps < o.fps ? `Частота кадров снижена до ${fps}: выше не даёт монитор.` : '') + audioWarn };
}
async function record(o, p, d, a) { try { return await record0(o, p, d, a); } finally { await gameRect('normal'); } }
async function cancel() { cancelled = true; procs.forEach(p => p.kill()); await stopFfmpeg(); cmd('demo_pause'); }
const setOnClose = f => { onClose = f; };
const setHooks = h => { hooks = h; };
module.exports = { restartDemo, setXray, preview, stopPreview, launch, record, cancel, setLog, closeGame, setOnClose, setHooks, isSpawned: () => weSpawned };
