// Páginas estáticas para Google y para compartir. La app usa rutas con "#", que Google no indexa como páginas
// separadas: por eso el build genera HTML real con contenido para cada modelo, cada ranking por uso y el catálogo.
// Cada página se lee sola (sin JavaScript) y tiene enlaces a la versión interactiva de la app.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { calcularCosto } from "../shared/costos.js";
import { filtrar, rankear } from "../shared/recomendador.js";
import { PERFILES, PERFIL_BASE_RANKING } from "../shared/perfiles.js";

const escH = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const TEC = { nafta: "Naftero", diesel: "Diésel", hev: "Híbrido", phev: "Híbrido enchufable", bev: "Eléctrico" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// Títulos pensados para cómo busca la gente en Google.
const TITULOS_RANKING = {
  capital: "Mejor auto para viajar todos los días a Capital", familia: "Mejores autos para una familia con chicos",
  "primer-auto": "Mejor primer auto para la ciudad", trabajo: "Mejores pickups y utilitarios para trabajar",
  apps: "Mejores autos para trabajar en Uber, Cabify y DiDi", ruta: "Mejores autos para ruta y vacaciones",
  electrico: "Mejores autos eléctricos para la ciudad", notar: "Autos con diseño y tecnología que se notan",
  seguro: "Autos 0 km con mejor reventa y respaldo"
};
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function generarPaginasSeo({ data, params, precios, fotos }) {
  const SITIO = "https://" + (existsSync("CNAME") ? readFileSync("CNAME", "utf8").trim() : "cualauto.com.ar");
  const hoy = new Date(), mesAnio = `${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`, hoyIso = hoy.toISOString().slice(0, 10);
  const dolar = params.tipo_cambio_ars_usd;
  const V = data.vehiculos;
  const ars = (v) => precios[v.id]?.lista_ars || Math.round(v.precio_ref_usd * dolar);
  const usdTxt = (n) => "USD " + Math.round(n / dolar).toLocaleString("es-AR");
  const arsTxt = (n) => "$ " + (n / 1e6).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " M";
  const arsLargo = (n) => "$ " + Math.round(n).toLocaleString("es-AR");
  const nom = (v) => `${v.marca} ${v.modelo}`;
  const fotoUrl = (v) => { const f = fotos[v.id]; return f ? (f.externa ? f.archivo : `${SITIO}/${f.archivo}`) : null; };
  const fuentePrecio = (v) => precios[v.id]?.lista_ars ? `precio de lista InfoAuto, ${mesAnio}` : `precio de referencia, ${mesAnio}`;
  const urls = [{ loc: `${SITIO}/`, prio: "1.0" }];

  // Perfil "uso promedio" para mostrar un costo en cada ficha estática.
  const perfilPromedio = { ...PERFIL_BASE_RANKING, km_dia: 40, dias_semana: 5, viajes_largos_km_anio: 3000, carga_casa: true, jurisdiccion: "caba" };

  // Rankings por perfil (mismo cálculo que la página Ranking de la app).
  const rankings = PERFILES.map(def => {
    const perfil = { ...PERFIL_BASE_RANKING, ...def.perfil };
    const pesosBase = Object.fromEntries(params.criterios.map(c => [c.id, c.peso]));
    const momento = params.momentos.find(m => m.id === perfil.momento);
    const pesos = { ...pesosBase, ...(momento?.pesos || {}), ...(def.pesos || {}) };
    let c = filtrar(V, perfil, params, precios);
    if (def.segmentos) c = c.filter(v => def.segmentos.includes(v.segmento));
    if (def.excluir) c = c.filter(v => !def.excluir(v));
    return { def, perfil, ranking: rankear(c, perfil, params, pesos, precios).ranking.slice(0, 10) };
  });

  const pagina = ({ ruta, titulo, desc, img, cuerpo, jsonld = [] }) => `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escH(titulo)}</title><meta name="description" content="${escH(desc)}"><link rel="canonical" href="${SITIO}${ruta}">
<meta name="robots" content="index,follow"><meta name="theme-color" content="#0B1020">
<meta property="og:type" content="website"><meta property="og:site_name" content="cuálauto"><meta property="og:locale" content="es_AR">
<meta property="og:title" content="${escH(titulo)}"><meta property="og:description" content="${escH(desc)}"><meta property="og:url" content="${SITIO}${ruta}">
<meta property="og:image" content="${escH(img || SITIO + "/img/og.png")}"><meta name="twitter:card" content="summary_large_image">
${params.analitica?.google_tag ? `<script>try{if(JSON.parse(localStorage.getItem("cualauto:consent"))==="todas"){var s=document.createElement("script");s.async=1;s.src="https://www.googletagmanager.com/${params.analitica.google_tag.startsWith("GTM-") ? "gtm.js" : "gtag/js"}?id=${params.analitica.google_tag}";document.head.appendChild(s);window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());}}catch(e){}</script>` : ""}
${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n")}
<style>
:root{--t:#141a2b;--s:#5b6478;--a:#0f9f8f;--l:#e6e9f0;--f:#f7f8fb}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--t);background:#fff}
a{color:var(--a)}header,footer,main{max-width:980px;margin:0 auto;padding:0 16px}
header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:14px 16px;border-bottom:1px solid var(--l)}
header .logo{font-weight:800;font-size:20px;text-decoration:none;color:var(--t)}header .logo span{color:var(--a)}
header nav{display:flex;flex-wrap:wrap;gap:4px 14px}header nav a{text-decoration:none;color:var(--s);font-weight:600}
.cta{display:inline-block;background:var(--a);color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:999px;margin:6px 8px 6px 0}
.cta.sec{background:#fff;color:var(--a);border:1px solid var(--a)}
h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:22px 0 10px}h2{margin:30px 0 10px;font-size:22px}
.migas{font-size:14px;color:var(--s);margin-top:14px}.migas a{color:var(--s)}
.precio{font-size:26px;font-weight:800}.suave{color:var(--s)}
.foto{width:100%;max-height:440px;object-fit:cover;border-radius:16px;background:var(--f)}
table{border-collapse:collapse;width:100%}td,th{padding:8px 10px;border-bottom:1px solid var(--l);text-align:left;vertical-align:top}th{color:var(--s);font-weight:600;width:42%}
.grilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.tarj{border:1px solid var(--l);border-radius:14px;padding:12px 14px;text-decoration:none;color:var(--t);background:#fff}.tarj:hover{border-color:var(--a)}
.tarj b{display:block}.tarj small{color:var(--s)}
ol.rank{padding-left:22px}ol.rank li{margin:0 0 14px}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media(max-width:640px){.dos{grid-template-columns:1fr}}
footer{border-top:1px solid var(--l);margin-top:40px;padding:20px 16px;color:var(--s);font-size:14px}
</style></head><body>
<header><a class="logo" href="/">cuál<span>auto</span></a><nav><a href="/#/asesor">Asesor</a><a href="/ranking/">Rankings</a><a href="/catalogo/">Catálogo</a><a href="/#/comparar">Comparar</a><a href="/#/metodo">Cómo calculamos</a></nav></header>
<main>${cuerpo}</main>
<footer>cuálauto es un asesor independiente y gratuito para elegir auto en Argentina: no vende autos ni cobra comisiones. Precios y costos son estimaciones a ${mesAnio}; confirmalos en la concesionaria. <a href="/#/privacidad">Privacidad y términos</a> · <a href="/#/anunciar">Anunciá</a></footer>
</body></html>`;
  const escribir = (ruta, html, prio = "0.7") => { mkdirSync(`dist${ruta}`, { recursive: true }); writeFileSync(`dist${ruta}index.html`, html); urls.push({ loc: SITIO + ruta, prio }); };
  const migas = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITIO + u })) });

  /* ---------- Fichas de modelo ---------- */
  for (const v of V) {
    const precio = ars(v), img = fotoUrl(v), tec = TEC[v.tecnologia];
    const c = calcularCosto(v, perfilPromedio, params, precios).totales;
    const enRankings = rankings.map(r => ({ r, pos: r.ranking.findIndex(x => x.vehiculo.id === v.id) })).filter(x => x.pos >= 0);
    const similares = V.filter(x => x.id !== v.id && x.segmento === v.segmento).sort((a, b) => Math.abs(ars(a) - precio) - Math.abs(ars(b) - precio)).slice(0, 6);
    const titulo = `${nom(v)} ${v.version}: precio ${usdTxt(precio)} y cuánto cuesta tenerlo | cuálauto`;
    const desc = `${nom(v)} (${tec.toLowerCase()}, ${v.segmento}) a ${usdTxt(precio)} (${arsTxt(precio)}). Tenerlo cuesta unos ${arsLargo(c.por_mes)} por mes con todo incluido. Ficha, consumo, pros, contras y alternativas.`;
    const ficha = [["Tecnología", tec], ["Motor", v.motor], ["Potencia", v.potencia_cv ? v.potencia_cv + " CV" : null], ["Caja", v.caja], ["Tracción", v.traccion], ["Plazas", v.plazas], ["Baúl", v.baul_l ? v.baul_l + " litros" : null],
      ["Consumo", v.consumo?.l_100 ? v.consumo.l_100 + " L/100 km" : null], ["Consumo eléctrico", v.consumo?.kwh_100 ? v.consumo.kwh_100 + " kWh/100 km" : null], ["Autonomía eléctrica", v.consumo?.autonomia_electrica_km ? v.consumo.autonomia_electrica_km + " km" : null],
      ["Garantía", v.garantia], ["Latin NCAP", v.seguridad_ncap != null ? v.seguridad_ncap + " estrellas" : "sin ensayo"], ["Origen", v.origen]].filter(([, x]) => x != null && x !== "");
    const cuerpo = `<p class="migas"><a href="/">Inicio</a> › <a href="/catalogo/">Catálogo</a> › <a href="/catalogo/#${slug(v.segmento)}">${escH(v.segmento)}</a> › ${escH(nom(v))}</p>
<h1>${escH(nom(v))} ${escH(v.version)}: precio y costo de tenerlo en Argentina</h1>
<p class="precio">${usdTxt(precio)} <span class="suave">· ${arsTxt(precio)}</span></p><p class="suave">${escH(fuentePrecio(v))}, con dólar a $ ${dolar.toLocaleString("es-AR")}.</p>
${img ? `<img class="foto" src="${escH(img)}" alt="${escH(nom(v))} ${escH(v.version)}" loading="eager">` : ""}
<p><a class="cta" href="/#/modelo/${v.id}">Ver la ficha interactiva</a><a class="cta sec" href="/#/asesor">¿Me conviene? Usar el asesor</a></p>
<h2>Cuánto cuesta tenerlo</h2>
<p>Con un uso promedio (unos ${(c.energia ? Math.round(calcularCosto(v, perfilPromedio, params, precios).km_anio) : 0).toLocaleString("es-AR")} km al año, patente en CABA${v.tecnologia === "phev" || v.tecnologia === "bev" ? " y carga en casa" : ""}), el ${escH(nom(v))} cuesta unos <b>${arsLargo(c.por_mes)} por mes</b> sumando energía, patente, seguro, mantenimiento y pérdida de valor.</p>
<table><tr><th>Energía o combustible (5 años)</th><td>${arsLargo(c.energia)}</td></tr><tr><th>Patente (5 años)</th><td>${arsLargo(c.patente)}</td></tr><tr><th>Seguro (5 años)</th><td>${arsLargo(c.seguro)}</td></tr><tr><th>Mantenimiento (5 años)</th><td>${arsLargo(c.mantenimiento)}</td></tr><tr><th>Pérdida de valor (5 años)</th><td>${arsLargo(c.depreciacion)}</td></tr><tr><th>Total por mes</th><td><b>${arsLargo(c.por_mes)}</b></td></tr></table>
<p class="suave">Con tus km, tu provincia y tu forma de cargar el número cambia: <a href="/#/modelo/${v.id}">calculalo en la ficha interactiva</a>.</p>
<div class="dos"><div><h2>A favor</h2><ul>${v.pros.map(x => `<li>${escH(x)}</li>`).join("")}</ul></div><div><h2>Ojo con</h2><ul>${v.contras.map(x => `<li>${escH(x)}</li>`).join("")}</ul></div></div>
<h2>Ficha técnica</h2><table>${ficha.map(([k, x]) => `<tr><th>${escH(k)}</th><td>${escH(x)}</td></tr>`).join("")}</table>
${enRankings.length ? `<h2>En qué rankings aparece</h2><ul>${enRankings.map(({ r, pos }) => `<li><a href="/ranking/${r.def.id}/">${escH(r.def.nombre)}</a>: puesto ${pos + 1}</li>`).join("")}</ul>` : ""}
<h2>Alternativas al ${escH(nom(v))}</h2><div class="grilla">${similares.map(x => `<a class="tarj" href="/modelo/${x.id}/"><b>${escH(nom(x))}</b><small>${escH(TEC[x.tecnologia])} · ${usdTxt(ars(x))}</small></a>`).join("")}</div>`;
    const car = { "@context": "https://schema.org", "@type": "Car", name: `${nom(v)} ${v.version}`, brand: { "@type": "Brand", name: v.marca }, model: v.modelo,
      vehicleConfiguration: v.version, bodyType: v.segmento, fuelType: tec, seatingCapacity: v.plazas, ...(img ? { image: img } : {}),
      ...(v.potencia_cv ? { vehicleEngine: { "@type": "EngineSpecification", name: v.motor, enginePower: { "@type": "QuantitativeValue", value: v.potencia_cv, unitCode: "BHP" } } } : {}),
      offers: { "@type": "Offer", priceCurrency: "ARS", price: precio, availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", url: `${SITIO}/modelo/${v.id}/` } };
    escribir(`/modelo/${v.id}/`, pagina({ ruta: `/modelo/${v.id}/`, titulo, desc, img, cuerpo, jsonld: [car, migas([["Inicio", "/"], ["Catálogo", "/catalogo/"], [nom(v), `/modelo/${v.id}/`]])] }), "0.6");
  }

  /* ---------- Rankings por uso ---------- */
  for (const { def, perfil, ranking } of rankings) {
    const ruta = `/ranking/${def.id}/`;
    const h = TITULOS_RANKING[def.id] || def.nombre;
    const titulo = `${h} en Argentina (${mesAnio}) | cuálauto`;
    const desc = `${def.desc} Los ${ranking.length} autos 0 km que mejor puntúan con presupuesto de hasta USD ${perfil.presupuesto_usd.toLocaleString("es-AR")}: ${ranking.slice(0, 3).map(r => nom(r.vehiculo)).join(", ")} y más.`;
    const cuerpo = `<p class="migas"><a href="/">Inicio</a> › <a href="/ranking/">Rankings</a> › ${escH(def.nombre)}</p>
<h1>${escH(h)} (${mesAnio})</h1><p>${escH(def.desc)}</p>${def.nota ? `<p class="suave">${escH(def.nota)}</p>` : ""}
<p class="suave">Perfil: ${perfil.km_dia} km por día, ${perfil.carga_casa ? "con carga en casa" : "sin carga en casa"}, hasta USD ${perfil.presupuesto_usd.toLocaleString("es-AR")}. Precios a ${mesAnio}.</p>
<ol class="rank">${ranking.map(r => { const v = r.vehiculo; return `<li><a href="/modelo/${v.id}/"><b>${escH(nom(v))} ${escH(v.version)}</b></a> · ${escH(TEC[v.tecnologia])} · ${usdTxt(r.costo.precio.ars)} · ${arsLargo(r.costo.totales.por_mes)}/mes todo incluido<br><span class="suave">${escH(v.pros[0] || "")}</span></li>`; }).join("")}</ol>
<p><a class="cta" href="/#/ranking">Ver el ranking interactivo</a><a class="cta sec" href="/#/asesor">Ajustarlo a mi caso</a></p>
<h2>Cómo armamos este ranking</h2><p>Puntuamos cada modelo con el mismo método del asesor: precio frente al presupuesto, tecnología adecuada para ese uso, costo de energía y patente a 5 años, respaldo de la marca, practicidad, equipamiento y mantenimiento. Nadie paga por aparecer. <a href="/#/metodo">Ver el método completo</a>.</p>
<h2>Otros rankings</h2><div class="grilla">${rankings.filter(x => x.def.id !== def.id).map(x => `<a class="tarj" href="/ranking/${x.def.id}/"><b>${escH(x.def.nombre)}</b><small>${escH(x.ranking.slice(0, 2).map(r => nom(r.vehiculo)).join(", "))}</small></a>`).join("")}</div>`;
    const lista = { "@context": "https://schema.org", "@type": "ItemList", name: def.nombre, itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: ranking.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITIO}/modelo/${r.vehiculo.id}/`, name: nom(r.vehiculo) })) };
    escribir(ruta, pagina({ ruta, titulo, desc, cuerpo, img: fotoUrl(ranking[0]?.vehiculo || V[0]), jsonld: [lista, migas([["Inicio", "/"], ["Rankings", "/ranking/"], [def.nombre, ruta]])] }), "0.8");
  }
  escribir("/ranking/", pagina({ ruta: "/ranking/", titulo: `Rankings de autos por uso en Argentina (${mesAnio}) | cuálauto`,
    desc: "Los autos 0 km que más convienen según para qué los usás: viajar a Capital, familia, primer auto, apps como Uber, trabajo, ruta, eléctricos y más.",
    cuerpo: `<p class="migas"><a href="/">Inicio</a> › Rankings</p><h1>¿Qué auto conviene comprar según para qué lo usás?</h1><p>Rankings de autos 0 km en Argentina armados con nuestro método de costo real a 5 años. Actualizados a ${mesAnio}.</p>
<div class="grilla">${rankings.map(r => `<a class="tarj" href="/ranking/${r.def.id}/"><b>${escH(TITULOS_RANKING[r.def.id] || r.def.nombre)}</b><small>1.º ${escH(nom(r.ranking[0]?.vehiculo || V[0]))}</small></a>`).join("")}</div>` }), "0.9");

  /* ---------- Catálogo ---------- */
  const segmentos = [...new Set(V.map(v => v.segmento))].sort((a, b) => a.localeCompare(b, "es"));
  escribir("/catalogo/", pagina({ ruta: "/catalogo/", titulo: `Precios de autos 0 km en Argentina (${mesAnio}): ${V.length} modelos | cuálauto`,
    desc: `Precio en dólares y pesos de ${V.length} autos 0 km que se venden en Argentina, con su costo mensual estimado: SUV, sedanes, hatchbacks, pickups, híbridos y eléctricos.`,
    cuerpo: `<p class="migas"><a href="/">Inicio</a> › Catálogo</p><h1>Precios de autos 0 km en Argentina (${mesAnio})</h1><p>${V.length} modelos de ${new Set(V.map(v => v.marca)).size} marcas. Precio de lista y lo que cuesta tenerlo por mes. <a href="/#/catalogo">Ver el catálogo interactivo con filtros</a>.</p>
${segmentos.map(sg => `<h2 id="${slug(sg)}">${escH(sg[0].toUpperCase() + sg.slice(1))}</h2><div class="grilla">${V.filter(v => v.segmento === sg).sort((a, b) => ars(a) - ars(b)).map(v => `<a class="tarj" href="/modelo/${v.id}/"><b>${escH(nom(v))}</b><small>${escH(TEC[v.tecnologia])} · ${usdTxt(ars(v))} · ${arsTxt(ars(v))}</small></a>`).join("")}</div>`).join("\n")}` }), "0.9");

  /* ---------- Sitemap y robots ---------- */
  writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${hoyIso}</lastmod><priority>${u.prio}</priority></url>`).join("\n")}\n</urlset>\n`);
  writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITIO}/sitemap.xml\n`);
  return { urls: urls.length, rankings };
}
