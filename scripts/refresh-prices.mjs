// Fuerza una actualización de precios desde InfoAuto (útil en cron o a mano). Lee .env si existe.
import { readFileSync, existsSync } from "node:fs";
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const { cargarVehiculos } = await import("../server/services/catalogo.js");
const { InfoAuto } = await import("../server/services/infoauto.js");
const ia = new InfoAuto();
if (!ia.configurado) { console.error("Faltan INFOAUTO_USER / INFOAUTO_PASS"); process.exit(1); }
const cache = await ia.refrescar(cargarVehiculos());
const sin = cargarVehiculos().filter(v => !cache[v.id]).map(v => v.id);
if (sin.length) console.log("Sin precio (revisá infoauto.marca/grupo o cargá codia):", sin.join(", "));
