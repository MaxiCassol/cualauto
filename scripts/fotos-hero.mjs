// Descarga las fotos del hero de la portada (data/fotos-hero.json) desde Wikimedia Commons a 1800 px de ancho.
// Uso: node scripts/fotos-hero.mjs [--forzar]
// Sólo baja las que faltan o cuyo archivo de Commons cambió. Guarda autor y licencia en data/fotos-hero-creditos.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LISTA = path.join(ROOT, "data", "fotos-hero.json");
const CRED = path.join(ROOT, "data", "fotos-hero-creditos.json");
const DIR = path.join(ROOT, "public", "img", "hero");
const API = "https://commons.wikimedia.org/w/api.php";
const UA = "cualauto-fotos/1.0 (https://cualauto.com.ar; contacto@cualauto.com.ar)";
const ANCHO = 1800;
const forzar = process.argv.includes("--forzar");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const limpiar = (s = "") => s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

async function traer(url, intentos = 5) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
      return r;
    } catch (e) { if (i >= intentos) throw e; await sleep(3000 * i); }
  }
}

const { fotos } = JSON.parse(await readFile(LISTA, "utf8"));
const creditos = existsSync(CRED) ? JSON.parse(await readFile(CRED, "utf8")) : {};
await mkdir(DIR, { recursive: true });
let cambios = 0;
for (const f of fotos) {
  const rel = `img/hero/${f.id}.jpg`;
  if (!forzar && creditos[f.id]?.titulo === f.titulo && existsSync(path.join(ROOT, "public", rel))) { console.log(`${f.id}: ya está`); continue; }
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", titles: f.titulo, prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: String(ANCHO) });
  const j = await (await traer(`${API}?${q}`)).json();
  const ii = j.query?.pages?.[0]?.imageinfo?.[0];
  if (!ii) { console.error(`${f.id}: no existe en Commons (${f.titulo})`); process.exitCode = 1; continue; }
  await sleep(1500);
  const r = await traer(ii.thumburl || ii.url);
  if (!r.ok) { console.error(`${f.id}: descarga HTTP ${r.status}`); process.exitCode = 1; continue; }
  const buf = Buffer.from(await r.arrayBuffer());
  await writeFile(path.join(ROOT, "public", rel), buf);
  const m = ii.extmetadata || {};
  creditos[f.id] = { archivo: rel, titulo: f.titulo, autor: limpiar(m.Artist?.value) || "Desconocido", licencia: limpiar(m.LicenseShortName?.value), licencia_url: limpiar(m.LicenseUrl?.value), fuente: ii.descriptionurl };
  cambios++;
  console.log(`${f.id}: ${(buf.length / 1024).toFixed(0)} KB · ${creditos[f.id].autor} (${creditos[f.id].licencia})`);
  await sleep(1500);
}
await writeFile(CRED, JSON.stringify(creditos, null, 2) + "\n");
console.log(`${cambios} foto(s) nueva(s)`);
