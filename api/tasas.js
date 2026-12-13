// Función serverless de Vercel: GET /api/tasas  (misma lógica que server.js en local)
const NULA = { valor: null, actualizado: null };

async function tasaBcv(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return NULA;
    const data = await res.json();
    const obj = Array.isArray(data)
      ? data.find(d => d?.fuente === "oficial" || d?.nombre?.toLowerCase?.().includes("oficial"))
      : null;
    const valor = obj?.promedio ?? obj?.precio ?? null;
    return { valor: typeof valor === "number" ? valor : null, actualizado: obj?.fechaActualizacion ?? null };
  } catch { return NULA; }
}

async function tasaParalelo() {
  try {
    const res = await fetch("https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ asset: "USDT", fiat: "VES", merchantCheck: true, page: 1, rows: 5, payTypes: [], publisherType: null, tradeType: "BUY" })
    });
    if (!res.ok) return NULA;
    const data = await res.json();
    const of = (data?.data ?? []).map(d => Number(d?.adv?.price)).filter(Number.isFinite);
    if (!of.length) return NULA;
    return { valor: of.reduce((a, b) => a + b, 0) / of.length, actualizado: new Date().toISOString() };
  } catch { return NULA; }
}

module.exports = async (req, res) => {
  const [bcv, bcvEur, paralelo] = await Promise.all([
    tasaBcv("https://ve.dolarapi.com/v1/dolares"),
    tasaBcv("https://ve.dolarapi.com/v1/euros"),
    tasaParalelo()
  ]);
  const fresh = req.query && req.query.fresh !== undefined; // botón de recargar: sin caché
  res.setHeader("Cache-Control", fresh ? "no-store" : "s-maxage=300, stale-while-revalidate");
  res.status(200).json({ bcv, bcvEur, paralelo });
};
