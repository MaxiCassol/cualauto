import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, "../../data");

function leerJson(nombre) {
  return JSON.parse(readFileSync(path.join(DATA_DIR, nombre), "utf8"));
}

export function cargarVehiculos() {
  return leerJson("vehicles.json").vehiculos;
}

// Fotos de Commons con autor y licencia (scripts/fotos-commons.mjs). Si no hay archivo, la web usa los dibujos.
export function cargarFotos() {
  try { return leerJson("fotos.json"); } catch { return {}; }
}

export function cargarParams() {
  const p = leerJson("params.json");
  // Variables de entorno pisan los valores del archivo sin tocar el JSON.
  if (process.env.PRECIO_NAFTA_ARS) p.combustible.nafta_ars_litro = Number(process.env.PRECIO_NAFTA_ARS);
  if (process.env.PRECIO_DIESEL_ARS) p.combustible.diesel_ars_litro = Number(process.env.PRECIO_DIESEL_ARS);
  if (process.env.TIPO_CAMBIO_ARS_USD) p.tipo_cambio_ars_usd = Number(process.env.TIPO_CAMBIO_ARS_USD);
  return p;
}
