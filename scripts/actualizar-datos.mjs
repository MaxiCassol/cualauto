// Actualiza los datos externos que la web embebe: precios de InfoAuto (si hay credenciales), la cotización del dólar
// y el historial diario de precios. Lo corre GitHub Actions una vez por día antes de publicar; también sirve a mano.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const { cargarVehiculos, cargarParams } = await import("../server/services/catalogo.js");
const { InfoAuto } = await import("../server/services/infoauto.js");
const { crearServicioDolar } = await import("../server/services/dolar.js");

process.env.NODE_ENV = "test"; // evita timers en el servicio de dólar
const params = cargarParams();
const vehiculos = cargarVehiculos();
const dolar = await crearServicioDolar(params).refrescar();
writeFileSync("data/dolar.json", JSON.stringify(dolar, null, 2));
console.log(`dólar ${dolar.tipo}: $ ${dolar.promedio} (${dolar.fuente})`);

let cache = {};
const ia = new InfoAuto();
if (ia.configurado) {
  cache = await ia.refrescar(vehiculos);
  const sin = vehiculos.filter(v => !cache[v.id]?.lista_ars && !Object.keys(cache[v.id]?.usados || {}).length).map(v => v.id);
  if (sin.length) console.log("Sin precio en InfoAuto:", sin.join(", "));
} else {
  cache = ia.leerCache();
  console.log("InfoAuto no configurado: se usan precios de referencia");
}

// Historial: una foto por día del precio en pesos de cada modelo y del dólar. Con eso la web muestra la evolución
// y avisa "subió X % desde tu última visita". Se guarda en el repo (el workflow lo commitea) y se recorta a 400 días.
const RUTA = "data/historial-precios.json";
const historial = existsSync(RUTA) ? JSON.parse(readFileSync(RUTA, "utf8")) : { dias: {} };
const hoy = new Date().toISOString().slice(0, 10);
const foto = { dolar: dolar.promedio, fuente: Object.keys(cache).length ? "infoauto" : "referencia", precios: {} };
for (const v of vehiculos) {
  const lista = cache[v.id]?.lista_ars || Math.round(v.precio_ref_usd * dolar.promedio);
  foto.precios[v.id] = lista;
}
historial.dias[hoy] = foto;
const fechas = Object.keys(historial.dias).sort();
for (const f of fechas.slice(0, Math.max(0, fechas.length - 400))) delete historial.dias[f];
writeFileSync(RUTA, JSON.stringify(historial));
console.log(`historial: ${Object.keys(historial.dias).length} días (último ${hoy})`);
