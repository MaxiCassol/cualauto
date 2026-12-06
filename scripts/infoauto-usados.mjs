// Arma data/usados.json: para cada marca y modelo (grupo) de InfoAuto, el precio de un usado por año.
// Lo usa el paso "¿Y tu auto actual?" del asesor, para que puedas elegir cualquier auto, no sólo los del catálogo.
// Precios en MILES de pesos, como los publica InfoAuto. Corre una vez por semana en GitHub Actions.
//
// Por cada grupo elegimos pocas versiones que cubran todos los años (las de serie más larga primero, hasta 4)
// y por año tomamos la mediana: es un valor orientativo de una versión "media", no de una versión exacta.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const { InfoAuto } = await import("../server/services/infoauto.js");

const ia = new InfoAuto();
if (!ia.configurado) { console.log("Sin credenciales de InfoAuto: no se genera data/usados.json"); process.exit(0); }

const ANIO = new Date().getFullYear();
const DESDE = ANIO - 20;
// Marcas que se venden o circulan en cantidad en Argentina (el resto agrega volumen sin sumar casos reales).
const MARCAS = ["AUDI", "BAIC", "BMW", "BYD", "CHANGAN", "CHERY", "CHEVROLET", "CHRYSLER", "CITROEN", "DFSK", "DODGE", "DS",
  "FIAT", "FORD", "GEELY", "GREAT WALL", "GWM", "HAVAL", "HONDA", "HYUNDAI", "JAC", "JEEP", "JETOUR", "KIA", "LEAPMOTOR",
  "LYNK & CO", "MERCEDES BENZ", "MG", "MINI", "MITSUBISHI", "NISSAN", "PEUGEOT", "RAM", "RENAULT", "SEAT", "SUBARU",
  "SUZUKI", "TOYOTA", "VOLKSWAGEN", "VOLVO"];
const norm = (s) => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const quiero = new Set(MARCAS.map(norm));

// Pool chico de concurrencia para no saturar la API.
async function enParalelo(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(e => ({ error: e.message })); } }));
  return out;
}
const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const titulo = (s) => s.toLowerCase().replace(/(^|[\s\-/])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase());

const salida = { generado: new Date().toISOString(), unidad: "miles de pesos", fuente: "InfoAuto", marcas: {} };
let llamadas = 0, grupos = 0;
const marcas = (await ia.marcas()).filter(m => quiero.has(norm(m.name)) && m.prices && (m.prices_to || 0) >= DESDE);
console.log(`marcas: ${marcas.length}`);

for (const marca of marcas) {
  const gs = (await ia.grupos(marca.id)).filter(g => g.prices && (g.prices_to || 0) >= DESDE);
  const res = await enParalelo(gs, 4, async (g) => {
    const modelos = (await ia.getTodo(`/pub/brands/${marca.id}/groups/${g.id}/models/`)).filter(m => m.prices && m.prices_from && m.prices_to);
    llamadas++;
    if (!modelos.length) return null;
    // Cubrimos el rango de años con las versiones de serie más larga, hasta 4.
    const rango = new Set(); for (const m of modelos) for (let y = Math.max(m.prices_from, DESDE); y <= m.prices_to; y++) rango.add(y);
    const elegidas = [], cubiertos = new Set();
    for (const m of [...modelos].sort((a, b) => (b.prices_to - b.prices_from) - (a.prices_to - a.prices_from) || b.prices_to - a.prices_to)) {
      if (elegidas.length >= 4 || cubiertos.size >= rango.size) break;
      let aporta = false; for (let y = m.prices_from; y <= m.prices_to; y++) if (rango.has(y) && !cubiertos.has(y)) aporta = true;
      if (!aporta && elegidas.length) continue;
      elegidas.push(m); for (let y = m.prices_from; y <= m.prices_to; y++) cubiertos.add(y);
    }
    const porAnio = {};
    for (const m of elegidas) {
      const precios = await ia.get(`/pub/models/${m.codia}/prices/`); llamadas++;
      for (const p of precios || []) if (p.year >= DESDE && p.price > 0) (porAnio[p.year] ??= []).push(Number(p.price));
    }
    const a = Object.fromEntries(Object.entries(porAnio).map(([y, xs]) => [y, mediana(xs)]));
    if (!Object.keys(a).length) return null;
    return { n: titulo(g.name), v: titulo(elegidas[0].description), a };
  });
  const lista = res.filter(r => r && !r.error).sort((x, y) => x.n.localeCompare(y.n, "es"));
  res.filter(r => r?.error).forEach(r => console.warn(`  ${marca.name}: ${r.error}`));
  if (lista.length) { salida.marcas[titulo(marca.name)] = Object.fromEntries(lista.map(r => [r.n, { v: r.v, a: r.a }])); grupos += lista.length; }
  console.log(`${marca.name}: ${lista.length} modelos`);
}
writeFileSync("data/usados.json", JSON.stringify(salida));
console.log(`usados.json: ${Object.keys(salida.marcas).length} marcas, ${grupos} modelos, ${llamadas} llamadas, ${(JSON.stringify(salida).length / 1024).toFixed(0)} KB`);
