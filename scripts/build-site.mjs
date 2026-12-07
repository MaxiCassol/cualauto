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

const data = {
  vehiculos: cargarVehiculos(), params, precios, fotos, fotoBase: "", historial,
  fuente: Object.keys(precios).length ? "infoauto" : "referencia", construido: new Date().toISOString()
};

const ORDEN = ["public/ilustraciones.js", "shared/costos.js", "shared/recomendador.js", "shared/financiacion.js",
  "public/js/base.js", "public/js/inicio.js", "public/js/asesor.js", "public/js/resultados.js",
  "public/js/catalogo.js", "public/js/ficha.js", "public/js/comparar.js", "public/js/metodo.js", "public/js/ranking.js", "public/js/privacidad.js", "public/js/anunciar.js", "public/app.js"];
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
// Páginas para compartir y para buscadores: /modelo/<id>/ con título, descripción y foto propios (Open Graph).
// Las redes y WhatsApp no ejecutan JavaScript ni leen lo que va después de "#", así que cada modelo necesita su HTML.
// La página redirige al instante a la ficha dentro de la app.
const SITIO = "https://" + (existsSync("CNAME") ? readFileSync("CNAME", "utf8").trim() : "cualauto.com.ar");
const escH = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dolarHoy = params.tipo_cambio_ars_usd;
const urls = [`${SITIO}/`];
for (const v of data.vehiculos) {
  const nom = `${v.marca} ${v.modelo}`;
  const ars = precios[v.id]?.lista_ars || Math.round(v.precio_ref_usd * dolarHoy);
  const usdTxt = "USD " + Math.round(ars / dolarHoy).toLocaleString("es-AR");
  const arsTxt = "$ " + (ars / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 }) + " M";
  const tec = { nafta: "naftero", diesel: "diésel", hev: "híbrido", phev: "híbrido enchufable", bev: "eléctrico" }[v.tecnologia];
  const titulo = `${nom} ${v.version}: ${usdTxt} (${arsTxt}) · cuálauto`;
  const desc = `${nom}, ${tec}, ${v.segmento}. Cuánto cuesta tenerlo 5 años en energía, patente, seguro y mantenimiento, comparado con otros de su segmento. ${v.pros?.[0] || ""}`.trim();
  const f = fotos[v.id];
  const img = f ? (f.externa ? f.archivo : `${SITIO}/${f.archivo}`) : `${SITIO}/img/og.png`;
  const destino = `/#/modelo/${v.id}`;
  const pag = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escH(titulo)}</title><meta name="description" content="${escH(desc)}"><link rel="canonical" href="${SITIO}/modelo/${v.id}/">
<meta property="og:type" content="product"><meta property="og:site_name" content="cuálauto"><meta property="og:locale" content="es_AR">
<meta property="og:title" content="${escH(titulo)}"><meta property="og:description" content="${escH(desc)}">
<meta property="og:url" content="${SITIO}/modelo/${v.id}/"><meta property="og:image" content="${escH(img)}"><meta property="og:image:alt" content="${escH(nom)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escH(titulo)}"><meta name="twitter:description" content="${escH(desc)}"><meta name="twitter:image" content="${escH(img)}">
<meta http-equiv="refresh" content="0; url=${destino}"><script>location.replace(${JSON.stringify(destino)});</script>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;color:#111}img{max-width:100%;border-radius:12px}</style></head>
<body><h1>${escH(nom)} ${escH(v.version)}</h1><p>${escH(usdTxt)} · ${escH(arsTxt)}</p>${f ? `<img src="${escH(img)}" alt="${escH(nom)}">` : ""}<p>${escH(desc)}</p><p><a href="${destino}">Ver la ficha completa en cuálauto</a></p></body></html>`;
  mkdirSync(`dist/modelo/${v.id}`, { recursive: true });
  writeFileSync(`dist/modelo/${v.id}/index.html`, pag);
  urls.push(`${SITIO}/modelo/${v.id}/`);
}
const hoyIso = new Date().toISOString().slice(0, 10);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc><lastmod>${hoyIso}</lastmod></url>`).join("\n")}\n</urlset>\n`);
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITIO}/sitemap.xml\n`);

console.log(`dist/index.html: ${(salida.length / 1024).toFixed(0)} KB · ${Object.keys(fotos).length} fotos · precios: ${data.fuente} · dólar: ${dolar?.fuente || "referencia"}`);
