// Construye el sitio estático en dist/: un solo HTML con CSS, JS, catálogo, parámetros, precios, dólar y fotos embebidos
// (las imágenes van como archivos en dist/img). No necesita servidor: se publica tal cual en GitHub Pages o cualquier hosting.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, cpSync, rmSync } from "node:fs";
import path from "node:path";
import { cargarVehiculos, cargarParams } from "../server/services/catalogo.js";

const leerJson = (p) => existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;

// Quita import/export para pegar todos los módulos en un solo ámbito (los nombres ya son únicos entre archivos).
const sinModulos = (src) => src
  .replace(/^import\s[^\n]*?;\s*$/gm, "")
  .replace(/^export\s*\{[^}]*\};?\s*$/gm, "")
  .replace(/^export\s+(default\s+)?/gm, "");

const params = cargarParams();
const dolar = leerJson("data/dolar.json");
if (dolar?.promedio) { params.tipo_cambio_ars_usd = dolar.promedio; params.dolar = dolar; }
const precios = leerJson("data/prices-cache.json") || {};

// Fotos: sólo las que existen en disco; si hay miniatura, se declara.
const fotos = {};
for (const [id, f] of Object.entries(leerJson("data/fotos.json") || {})) {
  if (!f?.archivo || !existsSync(path.join("public", f.archivo))) continue;
  const mini = f.archivo.replace("img/autos/", "img/autos/mini/").replace(/\.(png|jpeg)$/i, ".jpg");
  fotos[id] = { ...f, mini: existsSync(path.join("public", mini)) ? mini : undefined };
}
// Foto oficial de la versión que publica InfoAuto (catálogo de las marcas): tiene prioridad sobre Commons,
// porque es exactamente el modelo y la versión que cotizamos. Commons queda como respaldo.
// data/fotos-preferir-commons.json (lista de ids) permite quedarse con la de Commons si la oficial no sirve.
const preferirCommons = new Set(leerJson("data/fotos-preferir-commons.json") || []);
for (const [id, pr] of Object.entries(precios)) {
  if (pr?.foto && !preferirCommons.has(id)) fotos[id] = { archivo: pr.foto, externa: true, autor: "InfoAuto", licencia: "foto oficial de catálogo", fuente: "https://www.infoauto.com.ar/", respaldo: fotos[id] ? { archivo: fotos[id].archivo, autor: fotos[id].autor, licencia: fotos[id].licencia } : undefined };
}

// Historial de precios: los últimos 120 días, sólo fechas y valores, para que el HTML no crezca de más.
const hist = leerJson("data/historial-precios.json");
let historial = null;
if (hist?.dias) {
  const fechas = Object.keys(hist.dias).sort().slice(-120);
  historial = { fechas, dolar: fechas.map(f => hist.dias[f].dolar), precios: {} };
  for (const v of cargarVehiculos()) historial.precios[v.id] = fechas.map(f => hist.dias[f].precios?.[v.id] ?? null);
}

// Versiones del mismo modelo (misma marca, modelo y segmento, otra tecnología) comparten foto si una no la tiene.
for (const v of cargarVehiculos()) {
  if (fotos[v.id]) continue;
  const hermano = cargarVehiculos().find(x => x.id !== v.id && fotos[x.id] && x.marca === v.marca && x.modelo === v.modelo && x.segmento === v.segmento);
  if (hermano) fotos[v.id] = fotos[hermano.id];
}

// Fotos grandes del hero de la portada (sólo las ya descargadas por scripts/fotos-hero.mjs).
const heroCred = leerJson("data/fotos-hero-creditos.json") || {};
const hero = (leerJson("data/fotos-hero.json")?.fotos || [])
  .filter(f => heroCred[f.id]?.titulo === f.titulo && existsSync(path.join("public", heroCred[f.id].archivo)))
  .map(f => ({ tec: f.tec, id: f.id, archivo: heroCred[f.id].archivo, autor: heroCred[f.id].autor, licencia: heroCred[f.id].licencia }));

const data = {
  vehiculos: cargarVehiculos(), params, precios, fotos, fotoBase: "", historial, hero,
  fuente: Object.keys(precios).length ? "infoauto" : "referencia", construido: new Date().toISOString()
};

const ORDEN = ["public/ilustraciones.js", "shared/costos.js", "shared/recomendador.js", "shared/financiacion.js",
  "public/js/base.js", "public/js/inicio.js", "public/js/asesor.js", "public/js/resultados.js",
  "public/js/catalogo.js", "public/js/ficha.js", "public/js/comparar.js", "public/js/metodo.js", "shared/perfiles.js", "public/js/ranking.js", "public/js/privacidad.js", "public/js/anunciar.js", "public/app.js"];
const js = ORDEN.map(f => `/* ---- ${f} ---- */\n` + sinModulos(readFileSync(f, "utf8"))).join("\n");
const css = readFileSync("public/styles.css", "utf8");
const html = readFileSync("public/index.html", "utf8");

const salida = html
  .replace('<link rel="stylesheet" href="/styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="/app.js"></script>', `<script>window.__DATA__ = ${JSON.stringify(data).replace(/</g, "\\u003c")};</script>\n<script>\n${js}\n</script>`);

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", salida);
writeFileSync("dist/404.html", salida);          // GitHub Pages: cualquier ruta cae en la app
writeFileSync("dist/.nojekyll", "");
if (existsSync("CNAME")) copyFileSync("CNAME", "dist/CNAME");
if (existsSync("public/.htaccess")) copyFileSync("public/.htaccess", "dist/.htaccess");
if (existsSync("public/img")) cpSync("public/img", "dist/img", { recursive: true });
// Usados de InfoAuto (todas las marcas y modelos): se baja aparte, sólo cuando alguien abre "tu auto actual".
if (existsSync("data/usados.json")) { mkdirSync("dist/data", { recursive: true }); copyFileSync("data/usados.json", "dist/data/usados.json"); }
// Páginas estáticas para Google y para compartir: fichas, rankings por uso, catálogo, sitemap y robots.
const { generarPaginasSeo } = await import("./paginas-seo.mjs");
const seo = generarPaginasSeo({ data, params, precios, fotos });

console.log(`dist/index.html: ${(salida.length / 1024).toFixed(0)} KB · ${seo.urls} páginas en el sitemap · ${Object.keys(fotos).length} fotos · precios: ${data.fuente} · dólar: ${dolar?.fuente || "referencia"}`);
