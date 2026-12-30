// Обмен служебными данными (как найти друг друга), чтобы не засорять чат Steam.
// Используются бесплатные публичные MQTT-узлы; всё, что через них идёт, зашифровано ключом из приглашения.
const crypto = require('crypto');
const BROKERS = process.env.DC_BROKERS ? process.env.DC_BROKERS.split(',') : [
  'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];

const str = s => { const b = Buffer.from(s); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
function packet(head, body) {
  const len = []; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
  return Buffer.concat([Buffer.from([head, ...len]), body]);
}
function createRelay(onMessage, log = () => {}) {
  const topics = new Set(), links = [];
  let on = false, pid = 0;
  const send = (l, buf) => { if (l.up && l.ws.readyState === 1) l.ws.send(buf); };
  const sub = (l, t) => { pid = (pid % 65000) + 1; send(l, packet(0x82, Buffer.concat([Buffer.from([pid >> 8, pid & 255]), str(t), Buffer.from([0])]))); };
  function open(l) {
    if (!on) return;
    let buf = Buffer.alloc(0);
    const ws = l.ws = new WebSocket(l.url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(packet(0x10, Buffer.concat([str('MQTT'), Buffer.from([4, 2, 0, 60]), str('dc' + crypto.randomBytes(8).toString('hex'))])));
    ws.onmessage = e => {
      buf = Buffer.concat([buf, Buffer.from(e.data)]);
      for (;;) {
        let len = 0, mul = 1, i = 1;
        for (; i < buf.length && i < 5; i++) { len += (buf[i] & 127) * mul; mul *= 128; if (!(buf[i] & 128)) break; }
        if (i >= buf.length || i >= 5 || buf.length < i + 1 + len) return;
        const type = buf[0] >> 4, body = buf.subarray(i + 1, i + 1 + len);
        buf = buf.subarray(i + 1 + len);
        if (type === 2 && body[1] === 0) { l.up = true; log('узел подключён: ' + l.url); topics.forEach(t => sub(l, t)); }
        else if (type === 3 && body.length > 2) { const tl = body.readUInt16BE(0); onMessage(body.toString('utf8', 2, 2 + tl), body.toString('utf8', 2 + tl)); }
      }
    };
    ws.onerror = () => {};
    ws.onclose = () => { l.up = false; if (on && l.ws === ws) l.timer = setTimeout(() => open(l), 5000); };
  }
  return {
    start() {
      if (on) return;
      on = true;
      for (const url of BROKERS) { const l = { url, up: false }; links.push(l); open(l); }
      this.ping = setInterval(() => links.forEach(l => send(l, Buffer.from([0xc0, 0]))), 30000);
    },
    stop() { on = false; clearInterval(this.ping); links.splice(0).forEach(l => { clearTimeout(l.timer); try { l.ws.close(); } catch {} }); },
    subscribe(t) { if (topics.has(t)) return; topics.add(t); links.forEach(l => sub(l, t)); },
    publish(t, text, retain = false) { const p = packet(retain ? 0x31 : 0x30, Buffer.concat([str(t), Buffer.from(text)])); links.forEach(l => send(l, p)); },
    // Ждём хотя бы один подключённый узел
    async ready(ms = 8000) {
      for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 200))) if (links.some(l => l.up)) return true;
      return false;
    },
  };
}
const topicOf = key => 'dclip/' + crypto.createHash('sha256').update(key).digest('hex').slice(0, 32);
function seal(key, obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-128-gcm', Buffer.from(key, 'base64url'), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url');
}
function unseal(key, text) {
  try {
    const b = Buffer.from(text, 'base64url'), d = crypto.createDecipheriv('aes-128-gcm', Buffer.from(key, 'base64url'), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
  } catch { return null; }
}
module.exports = { createRelay, topicOf, seal, unseal };
