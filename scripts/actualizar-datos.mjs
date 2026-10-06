// Actualiza los datos externos que la web embebe: precios de InfoAuto (si hay credenciales) y la cotización del dólar.
// Lo corre GitHub Actions una vez por día antes de publicar; también sirve a mano: node scripts/actualizar-datos.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const { cargarVehiculos, cargarParams } = await import("../server/services/catalogo.js");
const { InfoAuto } = await import("../server/services/infoauto.js");
const { crearServicioDolar } = await import("../server/services/dolar.js");

process.env.NODE_ENV = "test"; // evita timers en el servicio de dólar
const params = cargarParams();
const dolar = await crearServicioDolar(params).refrescar();
writeFileSync("data/dolar.json", JSON.stringify(dolar, null, 2));
console.log(`dólar ${dolar.tipo}: $ ${dolar.promedio} (${dolar.fuente})`);

const ia = new InfoAuto();
if (ia.configurado) {
  const cache = await ia.refrescar(cargarVehiculos());
  const sin = cargarVehiculos().filter(v => !cache[v.id]).map(v => v.id);
  if (sin.length) console.log("Sin precio en InfoAuto:", sin.join(", "));
} else {
  console.log("InfoAuto no configurado: se usan precios de referencia");
}
