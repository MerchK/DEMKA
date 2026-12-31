// Запросы steam-user к api.steampowered.com (список серверов перед входом).
// Сетевой модуль Node в некоторых сетях обрывается на TLS (EPROTO, alert 80), а сетевой стек Chromium там же работает:
// пробуем его первым, потом родной, а если не вышло оба, берём последний удачный ответ.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, net } = require('electron');

const saved = url => path.join(app.getPath('userData'), `steam-api_${crypto.createHash('md5').update(url).digest('hex').slice(0, 12)}.txt`);

function attach(client, log) {
  if (typeof client._apiRequest !== 'function') return;
  const { HttpClient } = require('@doctormckay/stdlib/http');
  const own = new HttpClient({ userAgent: 'Valve/Steam HTTP Client 1.0', httpsAgent: client._getProxyAgent && client._getProxyAgent(), defaultTimeout: 5000, gzip: true });
  client._httpClient = { // библиотека берёт готовый клиент, если он уже задан
    async request({ method, url, body }) {
      const keep = method === 'GET' && url.includes('/GetCMListForConnect/');
      let res, error;
      try {
        const r = await net.fetch(url, { method, body: body || undefined, headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}, signal: AbortSignal.timeout(8000) });
        res = { statusCode: r.status, textBody: await r.text() };
      } catch (e) {
        log('api.steampowered.com (сеть Chromium): ' + e.message);
        try { res = await own.request({ method, url, body }); } catch (e2) { error = e2; log('api.steampowered.com (сеть Node): ' + e2.message.trim()); }
      }
      if (keep) {
        if (res && res.statusCode === 200) { try { fs.writeFileSync(saved(url), res.textBody); } catch {} }
        else { try { res = { statusCode: 200, textBody: fs.readFileSync(saved(url), 'utf8') }; log('взят сохранённый список серверов Steam'); } catch {} }
      }
      if (!res) throw error;
      return res;
    },
  };
}
module.exports = { attach };
