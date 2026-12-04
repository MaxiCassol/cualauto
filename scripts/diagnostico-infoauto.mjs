// Diagnóstico de la conexión con InfoAuto para leer en el log de GitHub Actions. No imprime credenciales:
// sólo si están presentes, si el login responde, qué devuelve cada endpoint y qué campos trae un modelo
// (para saber, por ejemplo, si la API incluye fotos).
const base = (process.env.INFOAUTO_BASE_URL || "https://api.infoauto.com.ar/cars").replace(/\/(pub\/?)?$/, "");
const user = process.env.INFOAUTO_USER || "", pass = process.env.INFOAUTO_PASS || "";
const log = (...a) => console.log("[diag]", ...a);
const claves = (o) => o && typeof o === "object" ? Object.keys(Array.isArray(o) ? o[0] || {} : o) : typeof o;

log(`credenciales: usuario ${user ? `presente (${user.length} caracteres)` : "AUSENTE"}, clave ${pass ? `presente (${pass.length} caracteres)` : "AUSENTE"}`);
if (!user || !pass) { log("Sin credenciales: revisá que INFOAUTO_USER e INFOAUTO_PASS sean secretos del repositorio (Settings → Secrets → Actions), no de un Environment."); process.exit(0); }

let token;
// Probamos las variantes conocidas de la ruta de login para ubicar la que corresponde al contrato.
for (const ruta of ["/auth/login", "/pub/auth/login", "/login"]) {
  try {
    const res = await fetch(base + ruta, { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${user}:${pass}`).toString("base64") } });
    const cuerpo = await res.text();
    let json = {}; try { json = JSON.parse(cuerpo); } catch { /* no JSON */ }
    log(`login POST ${ruta} → HTTP ${res.status}; campos: ${claves(json)}`);
    if (res.ok && json.access_token) { token = json.access_token; break; }
    log("  cuerpo (recortado):", cuerpo.slice(0, 200));
  } catch (e) { log(`login ${ruta} falló:`, e.message); }
}
if (!token) { log("Ningún login funcionó. Revisá en la documentación de tu contrato la URL base y pasala como variable INFOAUTO_BASE_URL."); process.exit(0); }

const get = async (ruta) => {
  const res = await fetch(base + ruta, { headers: { Authorization: "Bearer " + token } });
  const txt = await res.text();
  let json = null; try { json = JSON.parse(txt); } catch { /* no JSON */ }
  log(`GET ${ruta} → HTTP ${res.status}${res.headers.get("x-pagination-total") ? ` · total ${res.headers.get("x-pagination-total")}` : ""}${Array.isArray(json) ? ` · ${json.length} items` : ""}`);
  if (!res.ok) log("  cuerpo:", txt.slice(0, 300));
  return json;
};

const marcas = await get("/pub/brands/?page_size=100");
if (!Array.isArray(marcas)) process.exit(0);
log("  campos de marca:", claves(marcas).join(", "), "· ejemplos:", marcas.slice(0, 5).map(m => m.name).join(" / "));
const fiat = marcas.find(m => /fiat/i.test(m.name)) || marcas[0];
const grupos = await get(`/pub/brands/${fiat.id}/groups/?page_size=100`);
if (!Array.isArray(grupos)) process.exit(0);
log("  campos de grupo:", claves(grupos).join(", "), "· ejemplos:", grupos.slice(0, 6).map(g => g.name).join(" / "));
const cronos = grupos.find(g => /cronos/i.test(g.name)) || grupos[0];
const modelos = await get(`/pub/brands/${fiat.id}/groups/${cronos.id}/models/?page_size=100`);
if (!Array.isArray(modelos) || !modelos.length) process.exit(0);
log("  campos de modelo:", claves(modelos).join(", "));
const conFoto = Object.keys(modelos[0]).filter(k => /photo|image|img|foto/i.test(k));
log(conFoto.length ? `  ¡campos de imagen!: ${conFoto.join(", ")} → ${JSON.stringify(modelos[0][conFoto[0]])}` : "  ningún campo de imagen en el modelo");
const m = modelos.find(x => x.list_price) || modelos[0];
log(`  versiones 0 km (list_price): ${modelos.filter(x => x.list_price).length} de ${modelos.length}`);
log("  ejemplo:", JSON.stringify({ codia: m.codia, description: m.description, list_price: m.list_price, prices: m.prices, prices_from: m.prices_from, prices_to: m.prices_to }));
const det = await get(`/pub/models/${m.codia}/`);
if (det) log("  campos del detalle:", claves(det).join(", "));
const precios = await get(`/pub/models/${m.codia}/prices/`);
if (Array.isArray(precios)) log("  usados:", precios.slice(0, 4).map(p => `${p.year}: ${p.price}`).join(" · "), `… (${precios.length} años)`);
const lista = await get(`/pub/models/${m.codia}/list_price/`);
if (lista) log("  list_price:", JSON.stringify(lista).slice(0, 200));
log("fin del diagnóstico");
