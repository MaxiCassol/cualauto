// Punto de entrada: carga de datos, dólar en vivo y rutas.
import { app, estado, esc, textoDolar, actualizarPillComparar, perfilDesdeQuery, guardar, nombre, iniciarTema, revelar, contadores, htmlDonar, enlazarDonar, medirPagina, medirEvento } from "./js/base.js";
import { autoSvg } from "/ilustraciones.js";
import { vistaInicio, detenerBanner } from "./js/inicio.js";
import { vistaAsesor } from "./js/asesor.js";
import { vistaCatalogo } from "./js/catalogo.js";
import { vistaFicha } from "./js/ficha.js";
import { vistaComparar } from "./js/comparar.js";
import { vistaMetodo } from "./js/metodo.js";
import { vistaRanking } from "./js/ranking.js";
import { vistaPrivacidad, iniciarConsentimiento, vistaAnalytics, eventoAnalytics } from "./js/privacidad.js";
import { vistaAnunciar } from "./js/anunciar.js";

async function cargar() {
  iniciarTema();
  if (window.__DATA__) {
    const D = window.__DATA__;
    Object.assign(estado, { vehiculos: D.vehiculos, params: D.params, precios: D.precios || {}, fuente: D.fuente || "referencia", fotos: D.fotos || {}, fotoBase: D.fotoBase || "", construido: D.construido || null, historial: D.historial || null, hero: D.hero || [] });
    await dolarEnVivo();
  } else {
    const [v, p] = await Promise.all([fetch("/api/vehiculos").then(r => r.json()), fetch("/api/params").then(r => r.json())]);
    Object.assign(estado, { vehiculos: v.vehiculos, precios: v.precios || {}, fuente: v.fuente, params: p, fotos: v.fotos || {}, fotoBase: "/" });
  }
  if (!estado.pesos) estado.pesos = Object.fromEntries(estado.params.criterios.map(c => [c.id, c.peso]));
  pintarFuente();
  // Pie: alias para donaciones.
  const pie = document.querySelector(".pie");
  if (pie && !pie.querySelector(".donar")) { pie.insertAdjacentHTML("afterbegin", htmlDonar("en-pie")); enlazarDonar(pie); }
  // Si una foto no carga, queda el dibujo (sin onerror en línea).
  document.addEventListener("error", (e) => {
    const img = e.target, caja = img.closest?.(".media");
    const v = caja && estado.vehiculos.find(x => nombre(x) === img.alt);
    if (v && caja.nextElementSibling?.classList.contains("credito")) caja.nextElementSibling.remove();
    if (v) caja.outerHTML = `<div class="media dibujo t-${v.tecnologia} ${[...caja.classList].filter(c => c !== "media").join(" ")}">${autoSvg(v)}</div>`;
  }, true);
  document.getElementById("btnMenu")?.addEventListener("click", (e) => {
    const abierto = document.body.classList.toggle("menu-abierto");
    e.currentTarget.setAttribute("aria-expanded", String(abierto));
  });
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-patro]"); if (a) medirEvento("patrocinado-" + a.dataset.patro); });
  window.__vistaAnalytics = vistaAnalytics; window.__eventoAnalytics = (n) => eventoAnalytics(n.replace(/[^a-z0-9_]/gi, "_"));
  window.addEventListener("hashchange", enrutar);
  enrutar();
  iniciarConsentimiento();
}

function pintarFuente() {
  const f = document.getElementById("fuentePrecios");
  f.textContent = (estado.fuente === "infoauto"
    ? "Precios de lista tomados de InfoAuto y actualizados a diario. "
    : `Precios de referencia de ${estado.params.version}; al conectar InfoAuto se reemplazan por los de lista. `) + textoDolar();
  const d = estado.params.dolar;
  const chip = document.getElementById("dolarHoy");
  if (chip && d?.promedio) {
    chip.textContent = `Dólar ${d.fuente === "dolarapi" ? "hoy" : "ref."} $ ${d.promedio.toLocaleString("es-AR")}`;
    chip.hidden = false;
    chip.title = textoDolar();
  }
}

function enrutar() {
  const h = location.hash.replace(/^#\/?/, "");
  const [camino, query] = h.split("?");
  const [ruta, arg] = camino.split("/");
  document.querySelectorAll(".top nav a").forEach(a => a.classList.toggle("activa", (a.dataset.ruta === (ruta || "inicio"))));
  medirPagina();
  document.body.classList.remove("menu-abierto"); document.getElementById("btnMenu")?.setAttribute("aria-expanded", "false");
  actualizarPillComparar();
  detenerBanner();
  const despues = () => { revelar(app); contadores(app); };
  if (ruta === "ranking") { vistaRanking(); window.scrollTo({ top: 0 }); return despues(); }
  if (ruta === "catalogo") { vistaCatalogo(); return despues(); }
  if (ruta === "modelo" && arg) { vistaFicha(arg); return despues(); }
  if (ruta === "comparar") { vistaComparar(); return despues(); }
  if (ruta === "metodo") { vistaMetodo(); return despues(); }
  if (ruta === "anunciar") { vistaAnunciar(); window.scrollTo({ top: 0 }); return despues(); }
  if (ruta === "privacidad") { vistaPrivacidad(); window.scrollTo({ top: 0 }); return despues(); }
  if (ruta === "asesor") {
    // Un link compartido trae el perfil en la URL: lo cargamos y mostramos el resultado directamente.
    const desdeUrl = query ? perfilDesdeQuery(query) : null;
    if (desdeUrl) {
      estado.perfil = desdeUrl.perfil; guardar("perfil", estado.perfil);
      if (desdeUrl.pesos) { estado.pesos = desdeUrl.pesos; guardar("pesos", estado.pesos); }
      estado.resultados = { ranking: [] };   // fuerza el cálculo inmediato
      history.replaceState(null, "", location.pathname + location.search + "#/asesor");
      vistaAsesor({ animar: true });
      return despues();
    }
    vistaAsesor();
    return despues();
  }
  vistaInicio();
  window.scrollTo({ top: 0 });
  despues();
}

// Sitio estático: pide el dólar del día directo desde el navegador; si no responde en 4 s, queda el valor embebido.
async function dolarEnVivo() {
  const tipo = estado.params.dolar?.tipo || "blue";
  const ruta = { blue: "blue", oficial: "oficial", mep: "bolsa", ccl: "contadoconliqui", cripto: "cripto" }[tipo] || tipo;
  try {
    const res = await fetch(`https://dolarapi.com/v1/dolares/${ruta}`, { signal: AbortSignal.timeout(4000) });
    const d = await res.json();
    const compra = Number(d.compra), venta = Number(d.venta);
    if (compra > 0 && venta > 0) {
      estado.params.dolar = { tipo, compra, venta, promedio: Math.round((compra + venta) / 2), fecha: d.fechaActualizacion || new Date().toISOString(), fuente: "dolarapi" };
      estado.params.tipo_cambio_ars_usd = estado.params.dolar.promedio;
    }
  } catch { /* sin red o bloqueado: se usa el valor embebido */ }
}

cargar().catch(e => { app.innerHTML = `<div class="vacio">No pudimos cargar el catálogo. ${esc(e.message)}</div>`; });
