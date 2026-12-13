// Servidor local sin dependencias: node server.js  ->  http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000, ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };


// ---- API de tasas (BCV vía DolarApi Venezuela + paralelo Binance P2P), caché 5 min ----
const NULA = { valor: null, actualizado: null };
async function tasaBcv(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return NULA;
    const data = await res.json();
    const obj = Array.isArray(data) ? data.find(d => d?.fuente === "oficial" || d?.nombre?.toLowerCase?.().includes("oficial")) : null;
    const valor = obj?.promedio ?? obj?.precio ?? null;
    return { valor: typeof valor === "number" ? valor : null, actualizado: obj?.fechaActualizacion ?? null };
  } catch { return NULA; }
}
async function tasaParalelo() {
  try {
    const res = await fetch("https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ asset: "USDT", fiat: "VES", merchantCheck: true, page: 1, rows: 5, payTypes: [], publisherType: null, tradeType: "BUY" })
    });
    if (!res.ok) return NULA;
    const data = await res.json();
    const of = (data?.data ?? []).map(d => Number(d?.adv?.price)).filter(Number.isFinite);
    if (!of.length) return NULA;
    return { valor: of.reduce((a, b) => a + b, 0) / of.length, actualizado: new Date().toISOString() };
  } catch { return NULA; }
}
let cache = null, cacheT = 0;
async function tasas(fresh) {
  if (!fresh && cache && Date.now() - cacheT < 300000) return cache;
  const [bcv, bcvEur, paralelo] = await Promise.all([
    tasaBcv("https://ve.dolarapi.com/v1/dolares"), tasaBcv("https://ve.dolarapi.com/v1/euros"), tasaParalelo()]);
  const r = { bcv, bcvEur, paralelo };
  if (bcv.valor || paralelo.valor) { cache = r; cacheT = Date.now(); }
  return r;
}

http.createServer(async (req, res) => {
  if (req.url.split("?")[0] === "/api/tasas") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    return res.end(JSON.stringify(await tasas(new URL(req.url, 'http://x').searchParams.has('fresh'))));
  }
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT) || path.basename(file) === 'server.js') { res.writeHead(403); return res.end('Prohibido'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log('My Bank en http://localhost:' + PORT));
