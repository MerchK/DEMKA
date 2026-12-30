const { parentPort, workerData } = require('worker_threads');
const { parseDemo } = require('./parser');
try { parentPort.postMessage({ ok: parseDemo(workerData.file, workerData.me) }); }
catch (e) { parentPort.postMessage({ error: e.message }); }
