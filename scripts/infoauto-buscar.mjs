// Busca en InfoAuto los codia de una marca/grupo para fijarlos en data/vehicles.json. Uso: node scripts/infoauto-buscar.mjs BYD "ATTO 2"
import { readFileSync, existsSync } from "node:fs";
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const { InfoAuto } = await import("../server/services/infoauto.js");
const [marcaQ, grupoQ] = process.argv.slice(2);
const ia = new InfoAuto();
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const marcas = await ia.get("/brands/");
if (!marcaQ) { console.log(marcas.map(m => `${m.id}\t${m.name}`).join("\n")); process.exit(0); }
const marca = marcas.find(m => norm(m.name).includes(norm(marcaQ)));
if (!marca) { console.error("Marca no encontrada"); process.exit(1); }
const grupos = await ia.get(`/brands/${marca.id}/groups/`);
if (!grupoQ) { console.log(grupos.map(g => `${g.id}\t${g.name}`).join("\n")); process.exit(0); }
const grupo = grupos.find(g => norm(g.name).includes(norm(grupoQ)));
if (!grupo) { console.error("Grupo no encontrado"); process.exit(1); }
const modelos = await ia.get(`/brands/${marca.id}/groups/${grupo.id}/models/`);
console.log(modelos.map(m => `${m.codia}\t${m.description}\t${m.list_price ? "$ " + m.list_price : "sin lista"}`).join("\n"));
