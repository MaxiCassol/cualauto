// Estado compartido y utilidades que usan todas las vistas.
import { kmAnio, formatoArs, formatoUsd } from "/shared/costos.js";
import { TECNOLOGIAS } from "/shared/recomendador.js";
import { autoSvg } from "/ilustraciones.js";

export const app = document.getElementById("app");

export const PERFIL_DEFAULT = {
  presupuesto_usd: 30000, km_dia: 90, dias_semana: 5, viajes_largos_km_anio: 2000, plazas: 5, uso: "indistinto",
  uso_secundario: "indistinto", carga_casa: true, solar: false, tarifa_id: "categoria_alta", jurisdiccion: "caba",
  condicion: "0km", anios_uso: 2, tecnologias: [], imagen: 2, tamano: 0, momento: "", caracter: [], alicuota_patente: undefined,
  auto_actual: null
};

export const estado = {
  vehiculos: [], params: null, precios: {}, fuente: "referencia", fotos: {}, fotoBase: "", historial: null,
  perfil: leer("perfil") || { ...PERFIL_DEFAULT },
  pesos: leer("pesos") || null,
  comparar: leer("comparar") || [],
  cotizaciones: leer("cotizaciones") || {},
  incluirTodo: false,
  resultados: null,
  paso: 1
};

export function leer(k) { try { return JSON.parse(localStorage.getItem("cualauto:" + k)); } catch { return null; } }
export function guardar(k, v) { try { localStorage.setItem("cualauto:" + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const q = (s, raiz = document) => raiz.querySelector(s);
export const usd = (ars) => Math.round(ars / estado.params.tipo_cambio_ars_usd);
export const n = (x) => Number(x).toLocaleString("es-AR");
// Los dos precios juntos, para que nadie tenga que hacer la cuenta.
export const precio2 = (ars) => `${formatoUsd(usd(ars))} <span class="suave">· ${formatoArs(ars)}</span>`;
export const chip = (t) => `<span class="chip ${t}">${TECNOLOGIAS[t]?.corto || t}</span>`;
export const nombre = (v) => `${v.marca} ${v.modelo}`;

export function textoDolar() {
  const d = estado.params.dolar;
  const nom = { blue: "blue", oficial: "oficial", mep: "MEP", ccl: "CCL", cripto: "cripto" }[d?.tipo] || d?.tipo || "";
  if (!d || d.fuente !== "dolarapi") return `Convertimos a $ ${n(estado.params.tipo_cambio_ars_usd)} por dólar (valor de referencia).`;
  const f = new Date(d.fecha);
  return `Dólar ${nom} $ ${n(d.promedio)} (promedio entre compra $ ${n(d.compra)} y venta $ ${n(d.venta)}), actualizado ${f.toLocaleDateString("es-AR")} ${f.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}. Fuente: DolarAPI.`;
}

// Foto de Commons si hay; si no, el dibujo de su carrocería con el color de la tecnología.
// "mini" usa la versión reducida (320 px) para listas y ranking.
export function imagenAuto(v, clase = "") {
  const f = estado.fotos[v.id];
  if (!f) return `<div class="media dibujo t-${v.tecnologia} ${clase}">${autoSvg(v)}</div>`;
  const chica = /mini|thumb/.test(clase);
  const src = chica && f.mini ? f.mini : f.archivo;
  const url = f.externa ? f.archivo : estado.fotoBase + src;
  return `<div class="media ${clase}${f.externa ? " oficial" : ""}"><img src="${esc(url)}" alt="${esc(nombre(v))}" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="${chica ? 320 : 960}" height="${chica ? 200 : 600}"></div>`;
}
export function creditoFoto(v) {
  const f = estado.fotos[v.id];
  if (!f) return "";
  if (f.externa) return `<p class="credito">Foto oficial de catálogo vía <a href="${esc(f.fuente)}" rel="noopener" target="_blank">InfoAuto</a></p>`;
  const lic = f.licencia_url ? `<a href="${esc(f.licencia_url)}" rel="noopener" target="_blank">${esc(f.licencia)}</a>` : esc(f.licencia);
  return `<p class="credito">Foto: ${esc(f.autor || "autor desconocido")} · ${lic} · <a href="${esc(f.fuente)}" rel="noopener" target="_blank">Wikimedia Commons</a></p>`;
}

export function toggleComparar(id) {
  const i = estado.comparar.indexOf(id);
  if (i >= 0) estado.comparar.splice(i, 1);
  else { if (estado.comparar.length >= 3) estado.comparar.shift(); estado.comparar.push(id); }
  guardar("comparar", estado.comparar); actualizarPillComparar(i < 0);
}
export function actualizarPillComparar(latir = false) {
  const el = document.getElementById("nComparar");
  el.hidden = !estado.comparar.length; el.textContent = estado.comparar.length;
  if (latir) { el.classList.remove("late"); void el.offsetWidth; el.classList.add("late"); }
}

/* ---------- Perfil ↔ URL (para compartir resultados) ---------- */
const CLAVES = { presupuesto_usd: "b", km_dia: "km", dias_semana: "d", viajes_largos_km_anio: "v", plazas: "pl", uso: "u", uso_secundario: "u2",
  carga_casa: "c", solar: "s", tarifa_id: "t", jurisdiccion: "j", condicion: "cond", anios_uso: "au", tecnologias: "tec", imagen: "i", tamano: "ta", momento: "m", caracter: "ch", alicuota_patente: "ap" };
const INVERSA = Object.fromEntries(Object.entries(CLAVES).map(([k, v]) => [v, k]));

export function perfilAQuery(perfil, pesos) {
  const sp = new URLSearchParams();
  for (const [k, c] of Object.entries(CLAVES)) {
    let val = perfil[k];
    if (val == null || val === "" || (Array.isArray(val) && !val.length)) continue;
    if (!["km_dia", "presupuesto_usd"].includes(k) && JSON.stringify(val) === JSON.stringify(PERFIL_DEFAULT[k])) continue;
    if (typeof val === "boolean") val = val ? 1 : 0;
    sp.set(c, Array.isArray(val) ? val.join(",") : String(val));
  }
  if (pesos) {
    const base = Object.fromEntries(estado.params.criterios.map(x => [x.id, x.peso]));
    const w = estado.params.criterios.map(x => pesos[x.id] ?? x.peso);
    if (w.some((x, i) => x !== base[estado.params.criterios[i].id])) sp.set("w", w.join(","));
  }
  return sp.toString();
}

export function perfilDesdeQuery(qs) {
  const sp = new URLSearchParams(qs);
  if (![...sp.keys()].length) return null;
  const perfil = { ...PERFIL_DEFAULT };
  for (const [c, val] of sp) {
    const k = INVERSA[c];
    if (!k) continue;
    const def = PERFIL_DEFAULT[k];
    if (Array.isArray(def)) perfil[k] = val ? val.split(",") : [];
    else if (typeof def === "boolean") perfil[k] = val === "1" || val === "true";
    else if (typeof def === "number") perfil[k] = Number(val) || def;
    else if (k === "alicuota_patente") perfil[k] = isFinite(Number(val)) ? Number(val) : undefined;
    else perfil[k] = val;
  }
  let pesos = null;
  if (sp.get("w")) {
    const w = sp.get("w").split(",").map(Number);
    pesos = Object.fromEntries(estado.params.criterios.map((x, i) => [x.id, isFinite(w[i]) ? w[i] : x.peso]));
  }
  return { perfil, pesos };
}

export function urlCompartir() {
  return `${location.origin}${location.pathname}#/asesor?${perfilAQuery(estado.perfil, estado.pesos)}`;
}

// Una línea con la fecha de los datos: precios, dólar y última publicación.
export function textoActualizacion() {
  const d = estado.params.dolar;
  const fecha = (iso) => iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short" }) : null;
  const partes = [];
  partes.push(estado.fuente === "infoauto" ? "Precios de lista InfoAuto" : `Precios de referencia ${estado.params.version}`);
  if (d?.fuente === "dolarapi") partes.push(`dólar ${fecha(d.fecha)} ${new Date(d.fecha).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`);
  if (estado.construido) partes.push(`sitio actualizado ${fecha(estado.construido)}`);
  return partes.join(" · ") + ".";
}

/* ---------- Historial de precios y "desde tu última visita" ---------- */
export function historialDe(id) {
  const h = estado.historial;
  if (!h?.fechas?.length || !h.precios[id]) return null;
  const puntos = h.fechas.map((f, i) => ({ fecha: f, ars: h.precios[id][i], usd: h.precios[id][i] && h.dolar[i] ? Math.round(h.precios[id][i] / h.dolar[i]) : null })).filter(p => p.ars);
  return puntos.length >= 2 ? puntos : null;
}

// SVG chiquito con la serie; sin ejes, sólo la forma y el primer y último valor.
export function sparkline(valores, { ancho = 260, alto = 56 } = {}) {
  const xs = valores.filter(v => v != null);
  if (xs.length < 2) return "";
  const min = Math.min(...xs), max = Math.max(...xs), rango = max - min || max * 0.02 || 1;
  const pts = valores.map((v, i) => v == null ? null : [(i / (valores.length - 1)) * ancho, alto - 4 - ((v - min) / rango) * (alto - 8)]).filter(Boolean);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const ult = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--acento)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ult[0].toFixed(1)}" cy="${ult[1].toFixed(1)}" r="3" fill="var(--acento)"/></svg>`;
}

export function registrarVisita(id, ars) {
  const v = leer("visto") || {};
  const previa = v[id];
  v[id] = { ars, fecha: new Date().toISOString().slice(0, 10) };
  guardar("visto", v);
  return previa && previa.fecha !== v[id].fecha ? previa : null;
}
export function variacionDesdeVisita(id, arsActual) {
  const previa = (leer("visto") || {})[id];
  if (!previa?.ars || !arsActual) return null;
  const pct = Math.round((arsActual / previa.ars - 1) * 100);
  return Math.abs(pct) >= 1 ? { pct, fecha: previa.fecha } : null;
}
export const fechaCorta = (iso) => new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString("es-AR", { day: "numeric", month: "short" });

/* ---------- Tema claro / oscuro ---------- */
export function temaActual() {
  const guardado = leer("tema");
  if (guardado === "dark" || guardado === "light") return guardado;
  return "light"; // arrancamos en claro; el botón de la cabecera cambia y recuerda la elección
}
export function aplicarTema(t, persistir = false) {
  document.documentElement.dataset.theme = t;
  if (persistir) guardar("tema", t);
  const b = document.getElementById("tema");
  if (b) b.setAttribute("aria-label", t === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
}
export function iniciarTema() {
  aplicarTema(temaActual());
  document.getElementById("tema")?.addEventListener("click", () => {
    const nuevo = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.classList.add("cambiando-tema");
    aplicarTema(nuevo, true);
    setTimeout(() => document.documentElement.classList.remove("cambiando-tema"), 450);
  });
}

/* ---------- Aparición al hacer scroll ---------- */
let observador = null;
export function revelar(raiz = document) {
  const els = [...raiz.querySelectorAll(".reveal:not(.visto)")];
  if (!els.length) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("visto")); return; }
  observador ??= new IntersectionObserver((entradas) => {
    for (const en of entradas) if (en.isIntersecting) { en.target.classList.add("visto"); observador.unobserve(en.target); }
  }, { rootMargin: "0px 0px 160px 0px", threshold: 0 });   // se revela apenas se acerca, antes de entrar en pantalla
  els.forEach(e => observador.observe(e));
}

// Cuenta un número de 0 al valor cuando el elemento aparece.
export function contadores(raiz = document) {
  raiz.querySelectorAll("[data-contar]").forEach(el => {
    const fin = Number(el.dataset.contar), suf = el.dataset.sufijo || "";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fin + suf; return; }
    const io = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return; io.disconnect();
      const t0 = performance.now(), ms = 1100;
      const paso = (t) => { const k = Math.min(1, (t - t0) / ms), v = Math.round(fin * (1 - Math.pow(1 - k, 3))); el.textContent = v + suf; if (k < 1) requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    }, { threshold: 0.4 });
    io.observe(el);
  });
}

/* ---------- Aviso breve (toast) ---------- */
export function aviso(texto) {
  let t = document.getElementById("aviso");
  if (!t) { t = document.createElement("div"); t.id = "aviso"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = texto; t.classList.add("ver");
  clearTimeout(aviso._t); aviso._t = setTimeout(() => t.classList.remove("ver"), 2400);
}

export { kmAnio, formatoArs, formatoUsd };

// Tarjeta "Bancá el proyecto": alias de Mercado Pago con botón para copiarlo.
export function htmlDonar(variante = "") {
  const d = estado.params?.donaciones;
  if (!d?.alias) return "";
  return `<aside class="donar ${variante}"><div class="donar-txt"><b>¿Te sirvió?</b> cuálauto es gratis, sin vendedores ni comisiones. Si querés bancarlo, cualquier aporte suma.</div>
    <button type="button" class="donar-alias" data-alias="${esc(d.alias)}" title="Copiar alias"><span class="suave">Alias ${esc(d.plataforma || "")}</span><b>${esc(d.alias)}</b><span class="donar-copiar">Copiar</span></button></aside>`;
}
export function enlazarDonar(raiz = document) {
  raiz.querySelectorAll("[data-alias]").forEach(b => b.addEventListener("click", async () => {
    medirEvento("donar-copiar-alias");
    try { await navigator.clipboard.writeText(b.dataset.alias); aviso(`Alias copiado: ${b.dataset.alias}. ¡Gracias!`); } catch { prompt("Copiá el alias:", b.dataset.alias); }
  }));
}

// Medición de visitas sin cookies (GoatCounter). Si no está configurada, no hace nada.
// Cuenta cada "página" de la app (rutas con #) y algunos eventos: resultado del asesor, compartir, donar, patrocinados.
let gcListo = null;
function goat() {
  const codigo = estado.params?.analitica?.goatcounter;
  if (!codigo) return null;
  return gcListo ??= new Promise((ok) => {
    window.goatcounter = { no_onload: true, allow_local: false };
    const s = document.createElement("script");
    s.async = true; s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = `https://${codigo}.goatcounter.com/count`;
    s.onload = () => ok(window.goatcounter); s.onerror = () => ok(null);
    document.head.appendChild(s);
  });
}
export function medirPagina() {
  window.__vistaAnalytics?.();
  const p = goat(); if (!p) return;
  // Las rutas con datos del perfil (?km=…) se cuentan sin la parte de la consulta.
  const ruta = "/" + (location.hash.replace(/^#\/?/, "").split("?")[0] || "");
  p.then(gc => { try { gc?.count?.({ path: ruta, title: document.title }); } catch { /* sin medición */ } });
}
export function medirEvento(nombreEvento) {
  window.__eventoAnalytics?.(nombreEvento);
  const p = goat(); if (!p) return;
  p.then(gc => { try { gc?.count?.({ path: "evento/" + nombreEvento, title: nombreEvento, event: true }); } catch { /* sin medición */ } });
}
