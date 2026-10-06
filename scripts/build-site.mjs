// Construye el sitio estático en dist/: un solo HTML con CSS, JS, catálogo, parámetros, precios y dólar embebidos.
// No necesita servidor: se publica tal cual en GitHub Pages, Cloudflare Pages, Netlify o cualquier hosting.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { cargarVehiculos, cargarParams } from "../server/services/catalogo.js";

const sinModulos = (src) => src.replace(/^import .*?;\s*$/gm, "").replace(/^export (default )?/gm, "");
const leerJson = (p) => existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;

const params = cargarParams();
const dolar = leerJson("data/dolar.json");
if (dolar?.promedio) { params.tipo_cambio_ars_usd = dolar.promedio; params.dolar = dolar; }
const precios = leerJson("data/prices-cache.json") || {};
const data = { vehiculos: cargarVehiculos(), params, precios, fuente: Object.keys(precios).length ? "infoauto" : "referencia", construido: new Date().toISOString() };

const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/styles.css", "utf8");
const js = ["shared/costos.js", "shared/recomendador.js", "public/app.js"].map(f => sinModulos(readFileSync(f, "utf8"))).join("\n");
const salida = html
  .replace('<link rel="stylesheet" href="/styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="/app.js"></script>', `<script>window.__DATA__ = ${JSON.stringify(data).replace(/</g, "\\u003c")};</script>\n<script>\n${js}\n</script>`);

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", salida);
writeFileSync("dist/404.html", salida);          // GitHub Pages: cualquier ruta cae en la app
writeFileSync("dist/.nojekyll", "");
if (existsSync("CNAME")) copyFileSync("CNAME", "dist/CNAME");
writeFileSync("dist/preview.html", salida);
console.log(`dist/index.html: ${(salida.length / 1024).toFixed(0)} KB · precios: ${data.fuente} · dólar: ${dolar?.fuente || "referencia"}`);
