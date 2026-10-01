import { calcularCosto, precioArs, precioUsadoArs, kmAnio, formatoArs, formatoUsd } from "/shared/costos.js";
import { TECNOLOGIAS, CARACTERES, recomendarTecnologia, filtrar, rankear, lecturaBrecha } from "/shared/recomendador.js";
import { icono, ICONO_TEC, autoSvg, escenaAsesor, escenaTecnologias, escenaCostos, escenaCatalogo, escenaCierre, escenaComparar } from "/ilustraciones.js";

const app = document.getElementById("app");
const estado = {
  vehiculos: [], params: null, precios: {}, fuente: "referencia", fotos: {}, fotoBase: "/",
  perfil: leer("perfil") || {
    presupuesto_usd: 30000, km_dia: 90, dias_semana: 5, viajes_largos_km_anio: 2000, plazas: 5, uso: "indistinto",
    uso_secundario: "indistinto", carga_casa: true, solar: false, tarifa_id: "categoria_alta", jurisdiccion: "caba", condicion: "0km", anios_uso: 2, tecnologias: [], imagen: 2, tamano: 0, momento: "", caracter: []
  },
  pesos: leer("pesos") || null,
  comparar: leer("comparar") || [],
  cotizaciones: leer("cotizaciones") || {},
  incluirTodo: false,
  resultados: null
};

function leer(k) { try { return JSON.parse(localStorage.getItem("cualauto:" + k)); } catch { return null; } }
function guardar(k, v) { try { localStorage.setItem("cualauto:" + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = (ars) => Math.round(ars / estado.params.tipo_cambio_ars_usd);
// Los dos precios juntos, para que nadie tenga que hacer la cuenta.
const precio2 = (ars) => `${formatoUsd(usd(ars))} <span class="suave">· ${formatoArs(ars)}</span>`;
function textoDolar() {
  const d = estado.params.dolar;
  const nombre = { blue: "blue", oficial: "oficial", mep: "MEP", ccl: "CCL", cripto: "cripto" }[d?.tipo] || d?.tipo || "";
  if (!d || d.fuente !== "dolarapi") return `Convertimos a $ ${estado.params.tipo_cambio_ars_usd.toLocaleString("es-AR")} por dólar (valor de referencia).`;
  const f = new Date(d.fecha);
  return `Dólar ${nombre} $ ${d.promedio.toLocaleString("es-AR")} (promedio entre compra $ ${d.compra.toLocaleString("es-AR")} y venta $ ${d.venta.toLocaleString("es-AR")}), actualizado ${f.toLocaleDateString("es-AR")} ${f.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}. Fuente: DolarAPI.`;
}
const chip = (t) => `<span class="chip ${t}">${TECNOLOGIAS[t]?.corto || t}</span>`;
const nombre = (v) => `${v.marca} ${v.modelo}`;
// Foto de Commons si hay; si no, el dibujo de su carrocería con el color de la tecnología.
function imagenAuto(v, clase = "") {
  const f = estado.fotos[v.id];
  if (!f) return `<div class="media dibujo t-${v.tecnologia} ${clase}">${autoSvg(v)}</div>`;
  return `<div class="media ${clase}"><img src="${estado.fotoBase}${esc(f.archivo)}" alt="${esc(nombre(v))}" loading="lazy" decoding="async"></div>`;
}
function creditoFoto(v) {
  const f = estado.fotos[v.id];
  if (!f) return "";
  const lic = f.licencia_url ? `<a href="${esc(f.licencia_url)}" rel="noopener" target="_blank">${esc(f.licencia)}</a>` : esc(f.licencia);
  return `<p class="credito">Foto: ${esc(f.autor || "autor desconocido")} · ${lic} · <a href="${esc(f.fuente)}" rel="noopener" target="_blank">Wikimedia Commons</a></p>`;
}

async function cargar() {
  if (window.__DATA__) {
    Object.assign(estado, { vehiculos: window.__DATA__.vehiculos, params: window.__DATA__.params, precios: window.__DATA__.precios || {}, fuente: window.__DATA__.fuente || "referencia", fotos: window.__DATA__.fotos || {}, fotoBase: window.__DATA__.fotoBase || "/" });
  } else {
    const [v, p] = await Promise.all([fetch("/api/vehiculos").then(r => r.json()), fetch("/api/params").then(r => r.json())]);
    Object.assign(estado, { vehiculos: v.vehiculos, precios: v.precios || {}, fuente: v.fuente, params: p, fotos: v.fotos || {} });
  }
  if (!estado.pesos) estado.pesos = Object.fromEntries(estado.params.criterios.map(c => [c.id, c.peso]));
  const f = document.getElementById("fuentePrecios");
  f.textContent = (estado.fuente === "infoauto"
    ? "Precios de lista tomados de InfoAuto y actualizados a diario. "
    : `Precios de referencia de ${estado.params.version}; al conectar InfoAuto se reemplazan por los de lista. `) + textoDolar();
  // Si una foto no carga, queda el dibujo (el CSP no permite onerror en línea).
  document.addEventListener("error", (e) => {
    const img = e.target, caja = img.closest?.(".media");
    const v = caja && estado.vehiculos.find(x => nombre(x) === img.alt);
    if (v && caja.nextElementSibling?.classList.contains("credito")) caja.nextElementSibling.remove();
    if (v) caja.outerHTML = `<div class="media dibujo t-${v.tecnologia} ${[...caja.classList].filter(c => c !== "media").join(" ")}">${autoSvg(v)}</div>`;
  }, true);
  window.addEventListener("hashchange", enrutar);
  enrutar();
}

function enrutar() {
  const h = location.hash.replace(/^#\/?/, "");
  const [ruta, arg] = h.split("/");
  document.querySelectorAll(".top nav a").forEach(a => a.classList.toggle("activa", (a.dataset.ruta === (ruta || "inicio"))));
  actualizarPillComparar();
  detenerBanner();
  if (ruta === "catalogo") return vistaCatalogo();
  if (ruta === "modelo" && arg) return vistaFicha(arg);
  if (ruta === "comparar") return vistaComparar();
  if (ruta === "metodo") return vistaMetodo();
  if (ruta === "asesor") { vistaAsesor(); return; }
  vistaInicio();
  window.scrollTo({ top: 0 });
}

/* ---------- Inicio ---------- */
function vistaInicio() {
  const P = estado.params;
  // Un ejemplo vivo con el motor real: mismo uso, distinta tecnología.
  const perfil = { km_dia: 90, dias_semana: 5, viajes_largos_km_anio: 2000, carga_casa: true, jurisdiccion: "caba", tarifa_id: P.electricidad.tarifa_default, condicion: "0km" };
  const ej = { nafta: "honda-hrv", hev: "mg-zs-hybrid", phev: "leapmotor-b10-reev", bev: "byd-yuan-pro" };
  const costos = Object.fromEntries(Object.entries(ej).map(([t, id]) => [t, calcularCosto(estado.vehiculos.find(v => v.id === id), perfil, P, estado.precios)]));
  const ref = costos.nafta.totales.costo_uso;
  const ahorro = (t) => Math.round((1 - costos[t].totales.costo_uso / ref) * 100);

  const tec = [
    { id: "nafta", titulo: "Naftero", como: "El de siempre: un motor a nafta y nada más.",
      bien: ["Es el más barato de comprar", "Cualquier taller lo conoce y hay repuestos en todos lados", "Reventa previsible"],
      ojo: ["Cada km lo pagás en nafta: si hacés muchos, es el que más cuesta tener", "Paga patente completa"] },
    { id: "hev", titulo: "Híbrido", como: "Motor a nafta más un motor eléctrico chico que se recarga solo, frenando y andando. No se enchufa nunca.",
      bien: ["Consume entre un tercio y la mitad menos en ciudad", "No cambia nada en tu rutina: cargás nafta y listo", "En CABA, patente reducida los primeros 5 años"],
      ojo: ["Cuesta más que el naftero equivalente", "En ruta el ahorro es menor que en ciudad"] },
    { id: "phev", titulo: "Híbrido enchufable", como: "Como el híbrido, pero con una batería grande que cargás en casa: los primeros 80 a 150 km del día van en eléctrico y, si se acaba, sigue a nafta.",
      bien: ["El uso diario sale casi lo mismo que un eléctrico", "Para viajar largo no dependés de cargadores", "Patente bonificada en CABA"],
      ojo: ["Sin dónde cargar de noche, es un híbrido más caro y pesado", "Dos sistemas: el mantenimiento puede ser algo más complejo", "Muchos son de marcas nuevas: red y reventa a comprobar"] },
    { id: "bev", titulo: "Eléctrico", como: "Sólo batería y motor eléctrico. Se carga en casa (lento, de noche) o en cargadores públicos.",
      bien: ["El costo por km más bajo de todos", "Casi sin mantenimiento: no hay aceite, correas ni embrague", "Exento de patente 5 años en CABA"],
      ojo: ["Necesitás sí o sí dónde cargarlo", "Los viajes largos hay que planificarlos: la red de carga todavía es escasa", "Reventa incierta: el mercado de usados recién empieza"] }
  ];

  const marcas = new Set(estado.vehiculos.map(v => v.marca)).size;
  const slides = [
    { clase: "s-asesor", ilus: escenaAsesor(), etq: "Asesor gratuito",
      titulo: "¿Qué auto te conviene comprar?",
      texto: "Contanos cómo lo vas a usar y en tres minutos te decimos qué tecnología te sirve, cuánto cuesta tenerlo y qué modelos ir a ver.",
      cta: `<a class="boton" href="#/asesor">Entrar al asesor</a>` },
    { clase: "s-tec", ilus: escenaTecnologias(), etq: "Primero la tecnología",
      titulo: "Naftero, híbrido, enchufable o eléctrico",
      texto: "No hay una mejor: hay una que encaja con cómo vivís. Te explicamos cada una sin tecnicismos.",
      cta: `<button class="boton" type="button" data-ir="tecnologias">Conocer las cuatro</button>` },
    { clase: "s-costo", ilus: escenaCostos(["nafta", "hev", "phev", "bev"].map(t => ({ tec: t, etiqueta: TECNOLOGIAS[t].corto, proporcion: costos[t].totales.costo_uso / ref }))), etq: "El costo real",
      titulo: `Un eléctrico puede gastar ${ahorro("bev")} % menos por año`,
      texto: `En energía y patente, frente a un naftero, haciendo ${costos.nafta.km_anio.toLocaleString("es-AR")} km al año en CABA. El asesor hace la cuenta con tus números.`,
      cta: `<a class="boton" href="#/asesor">Calcular para mi uso</a>` },
    { clase: "s-catalogo", ilus: escenaCatalogo(), etq: "Sin vendedores",
      titulo: `${estado.vehiculos.length} modelos de ${marcas} marcas, lado a lado`,
      texto: "No vendemos autos ni cobramos comisiones. Mirá fichas, precios en dólares y pesos, y compará hasta tres.",
      cta: `<a class="boton" href="#/catalogo">Ver el catálogo</a>` }
  ];

  app.innerHTML = `
    <section class="banner" aria-roledescription="carrusel" aria-label="Destacados">
      <div class="banner-pista" id="bannerPista">
        ${slides.map((s, i) => `<article class="slide ${s.clase}" role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${slides.length}" ${i ? 'aria-hidden="true"' : ""}>
          <div class="slide-texto">
            <p class="slide-etq">${s.etq}</p>
            <${i ? "h2" : "h1"} class="slide-tit">${esc(s.titulo)}</${i ? "h2" : "h1"}>
            <p>${s.texto}</p>
            <div class="slide-cta">${s.cta}</div>
          </div>
          <div class="slide-ilus" aria-hidden="true">${s.ilus}</div>
        </article>`).join("")}
      </div>
      <div class="banner-ctrl">
        <button class="banner-btn" type="button" data-paso="-1" aria-label="Anterior">‹</button>
        <div class="banner-puntos">${slides.map((s, i) => `<button type="button" data-slide="${i}" aria-label="Ir a la diapositiva ${i + 1}" ${i ? "" : 'aria-current="true"'}></button>`).join("")}</div>
        <button class="banner-btn" type="button" data-paso="1" aria-label="Siguiente">›</button>
        <button class="banner-btn pausa" type="button" id="bannerPausa" aria-label="Pausar carrusel"></button>
      </div>
    </section>

    <section class="acceso">
      <div>
        <h2>Empezá por el asesor</h2>
        <p class="suave">Tres minutos, sin mail ni teléfono. Al final te llevás un ranking, el costo a 5 años y una lista para ir a la concesionaria.</p>
      </div>
      <a class="boton grande" href="#/asesor">Entrar al asesor →</a>
    </section>

    <ul class="confianza">
      <li>${icono("etiqueta")}<span><b>Gratis</b> y sin registrarte</span></li>
      <li>${icono("escudo")}<span><b>Sin vendedores</b> ni comisiones</span></li>
      <li>${icono("dolar")}<span><b>Dólar del día</b> en todos los precios</span></li>
      <li>${icono("reloj")}<span><b>3 minutos</b> y tenés tu ranking</span></li>
    </ul>

    <section class="bloque">
      <h2>Cómo funciona</h2>
      <div class="grilla tres pasos">
        <div class="tarjeta p-1"><span class="paso-ico">${icono("pin")}<span class="num">1</span></span><h3>Contás tu uso</h3><p>Cuántos km hacés, si podés cargar en casa, cuánta gente viaja y qué auto va con vos.</p></div>
        <div class="tarjeta p-2"><span class="paso-ico">${icono("rayo")}<span class="num">2</span></span><h3>Elegimos la tecnología</h3><p>Antes que la marca: si te conviene un naftero, un híbrido, un enchufable o un eléctrico, y por qué.</p></div>
        <div class="tarjeta p-3"><span class="paso-ico">${icono("grafico")}<span class="num">3</span></span><h3>Ves modelos y costos</h3><p>Lo que cuesta tenerlo cinco años y un ranking con pesos que movés vos.</p></div>
      </div>
    </section>

    <section class="bloque" id="tecnologias">
      <h2>Las cuatro tecnologías, explicadas sin humo</h2>
      <p class="suave">Tocá cada una para ver cuándo te conviene y con qué tener cuidado.</p>
      <div class="grilla dos tecs">
        ${tec.map(t => `<details class="tarjeta"><summary><span class="cab"><span class="tec-ico t-${t.id}">${icono(ICONO_TEC[t.id])}</span>${chip(t.id)}<h3>${t.titulo}</h3></span><span class="como">${t.como}</span></summary>
          <p class="etq">Te conviene si</p><ul>${t.bien.map(x => `<li>${x}</li>`).join("")}</ul>
          <p class="etq ojo">Ojo con</p><ul>${t.ojo.map(x => `<li>${x}</li>`).join("")}</ul></details>`).join("")}
      </div>
    </section>

    <section class="bloque">
      <h2>Lo que el precio de lista no muestra</h2>
      <p class="suave">Alguien que viaja a Capital todos los días (unos ${costos.nafta.km_anio.toLocaleString("es-AR")} km al año), carga en casa y patenta en CABA. Sólo energía y patente, cinco años, valores de hoy.</p>
      <div class="tarjeta"><div class="costos-tec">
        ${["nafta", "hev", "phev", "bev"].map(t => { const c = costos[t]; return `<div class="costo-fila">
          <div>${chip(t)} <span class="modelo">${esc(nombre(estado.vehiculos.find(v => v.id === ej[t])))}</span></div>
          <div class="barra"><i class="c-energia" data-ancho="${(c.totales.energia / ref) * 100}"></i><i class="c-patente" data-ancho="${(c.totales.patente / ref) * 100}"></i></div>
          <div class="monto">${formatoArs(c.totales.costo_uso)}${t !== "nafta" ? `<small class="suave"> −${ahorro(t)} %</small>` : ""}</div></div>`; }).join("")}
      </div>
      <div class="leyenda"><span><i class="c-energia"></i>Energía o combustible</span><span><i class="c-patente"></i>Patente</span></div></div>
      <p class="tras-tarjeta">La diferencia entre tecnologías puede ser mayor que la diferencia de precio entre dos modelos. Por eso el asesor calcula esto para <em>tu</em> uso, no para un promedio.</p>
    </section>

    <section class="cierre-cta">
      <div class="cierre-ilus">${escenaCierre()}</div>
      <h2>¿Arrancamos?</h2>
      <p>Ningún ranking reemplaza sentarse en el auto, pero te ahorra ir a ver los que no te sirven.</p>
      <a class="boton grande claro" href="#/asesor">Entrar al asesor</a>
    </section>`;

  // El CSP no permite estilos en línea escritos como atributo: los anchos van por CSSOM.
  app.querySelectorAll("[data-ancho]").forEach(el => { el.style.width = el.dataset.ancho + "%"; });
  app.querySelector('[data-ir="tecnologias"]').addEventListener("click", () => document.getElementById("tecnologias").scrollIntoView({ behavior: "smooth" }));
  iniciarBanner();
}

/* ---------- Carrusel de la portada ---------- */
let banner = null;
const ICONO_PAUSA = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"/></svg>';
const ICONO_PLAY = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
function detenerBanner() {
  if (!banner) return;
  clearInterval(banner.timer);
  document.removeEventListener("visibilitychange", banner.alCambiarVisibilidad);
  banner = null;
}
function iniciarBanner() {
  const pista = document.getElementById("bannerPista");
  const slides = [...pista.children];
  const puntos = [...document.querySelectorAll(".banner-puntos button")];
  const btnPausa = document.getElementById("bannerPausa");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  banner = { actual: 0, timer: null, pausado: quieto, retenido: false };

  const marcar = (i) => {
    banner.actual = i;
    slides.forEach((s, j) => s.toggleAttribute("aria-hidden", j !== i));
    puntos.forEach((p, j) => p.toggleAttribute("aria-current", j === i));
  };
  const ir = (i) => {
    const n = (i + slides.length) % slides.length;
    pista.scrollTo({ left: n * pista.clientWidth, behavior: quieto ? "auto" : "smooth" });
    marcar(n);
  };
  const programar = () => {
    clearInterval(banner.timer);
    if (!banner.pausado && !banner.retenido && !document.hidden) banner.timer = setInterval(() => ir(banner.actual + 1), 6500);
  };
  const pintarPausa = () => {
    btnPausa.innerHTML = banner.pausado ? ICONO_PLAY : ICONO_PAUSA;
    btnPausa.setAttribute("aria-label", banner.pausado ? "Reanudar carrusel" : "Pausar carrusel");
  };

  // Deslizar con el dedo o el trackpad también cambia de diapositiva.
  let t;
  pista.addEventListener("scroll", () => {
    clearTimeout(t);
    t = setTimeout(() => { const i = Math.round(pista.scrollLeft / pista.clientWidth); if (i !== banner?.actual) marcar(i); }, 80);
  }, { passive: true });
  document.querySelector(".banner-ctrl").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b === btnPausa) { banner.pausado = !banner.pausado; pintarPausa(); }
    else if (b.dataset.slide) ir(Number(b.dataset.slide));
    else if (b.dataset.paso) ir(banner.actual + Number(b.dataset.paso));
    programar();
  });
  const seccion = pista.parentElement;
  const retener = (v) => () => { if (banner) { banner.retenido = v; programar(); } };
  seccion.addEventListener("mouseenter", retener(true));
  seccion.addEventListener("mouseleave", retener(false));
  seccion.addEventListener("focusin", retener(true));
  seccion.addEventListener("focusout", (e) => { if (!seccion.contains(e.relatedTarget)) retener(false)(); });
  seccion.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") ir(banner.actual + 1);
    if (e.key === "ArrowLeft") ir(banner.actual - 1);
  });
  banner.alCambiarVisibilidad = programar;
  document.addEventListener("visibilitychange", programar);
  pintarPausa();
  programar();
}

/* ---------- Asesor ---------- */
function vistaAsesor() {
  const p = estado.perfil, P = estado.params;
  const tarifas = P.electricidad.tarifas.map(t => `<option value="${t.id}" ${p.tarifa_id === t.id ? "selected" : ""}>${esc(t.nombre)} · $ ${t.ars_kwh}/kWh</option>`).join("");
  const jur = P.patente.jurisdicciones.map(j => `<label><input type="radio" name="jurisdiccion" value="${j.id}" ${p.jurisdiccion === j.id ? "checked" : ""}>${esc(j.nombre)}</label>`).join("");
  const opc = (name, valores, actual, etiquetas) => valores.map((v, i) => `<label><input type="radio" name="${name}" value="${v}" ${String(actual) === String(v) ? "checked" : ""}>${etiquetas[i]}</label>`).join("");

  app.innerHTML = `
    <section>
      <h1>Contanos cómo lo vas a usar</h1>
      <p class="lead">Con esto armamos tu perfil: primero la tecnología que tiene sentido para vos, después el costo real a cinco años, y recién ahí los modelos. Nada de lo que cargues sale de tu navegador.</p>
    </section>

    <form id="form" class="bloque" novalidate>
      <div class="pregunta">
        <label for="km_dia">¿Cuántos kilómetros hacés por día, en un día normal?</label>
        <div class="rango"><input type="range" id="km_dia" name="km_dia" min="5" max="300" step="5" value="${p.km_dia}"><output for="km_dia">${p.km_dia} km</output></div>
        <p class="ayuda">Ida y vuelta. Si viajás a Capital desde el conurbano suelen ser entre 60 y 100.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Cuántos días por semana?</span>
        <div class="opciones">${opc("dias_semana", [2, 3, 5, 6, 7], p.dias_semana, ["2", "3", "5", "6", "7"])}</div>
      </div>
      <div class="pregunta">
        <label for="viajes">¿Cuántos km de viajes largos hacés por año, más o menos?</label>
        <div class="rango"><input type="range" id="viajes" name="viajes_largos_km_anio" min="0" max="20000" step="500" value="${p.viajes_largos_km_anio}"><output for="viajes">${p.viajes_largos_km_anio.toLocaleString("es-AR")} km</output></div>
        <p class="ayuda">Un viaje a la costa ida y vuelta son unos 800 km. Total estimado: <b id="kmAnio">${kmAnio(p).toLocaleString("es-AR")}</b> km al año.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Podés cargar un auto en tu casa de noche?</span>
        <div class="opciones">${opc("carga_casa", ["1", "0"], p.carga_casa ? "1" : "0", ["Sí, tengo dónde enchufarlo", "No"])}</div>
        <div id="cargaExtra" class="fila" style="margin-top:12px" ${p.carga_casa ? "" : "hidden"}>
          <div><label for="tarifa" class="suave" style="font-size:14px">Tu tarifa eléctrica</label><select id="tarifa" name="tarifa_id">${tarifas}</select></div>
          <div class="opciones" style="align-self:end"><label><input type="checkbox" name="solar" ${p.solar ? "checked" : ""}>Tengo paneles solares</label></div>
        </div>
        <p class="ayuda">Cargar en casa puede subirte de categoría tarifaria y cambiar el precio del kWh: elegí la que creés que vas a terminar pagando.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Dónde lo vas a patentar?</span>
        <div class="opciones">${jur}</div>
        <p class="ayuda">En CABA los híbridos y enchufables no pagan patente los dos primeros años y los eléctricos, ninguno de los cinco.</p>
      </div>
      <div class="pregunta">
        <label for="presupuesto">¿Cuál es tu presupuesto, en dólares?</label>
        <div class="fila">
          <input type="number" id="presupuesto" name="presupuesto_usd" min="5000" max="200000" step="500" value="${p.presupuesto_usd}">
          <div class="opciones">${opc("condicion", ["0km", "usado"], p.condicion, ["0 km", "Usado reciente"])}</div>
          <div id="usadoExtra" class="opciones" ${p.condicion === "usado" ? "" : "hidden"}>${opc("anios_uso", [1, 2, 3, 4], p.anios_uso, ["1 año", "2 años", "3 años", "4 años"])}</div>
        </div>
        <p class="ayuda">Mostramos opciones hasta un 20 % por encima: a veces la diferencia se compensa con el costo de uso.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Cuántas personas viajan habitualmente?</span>
        <div class="opciones">${opc("plazas", [2, 4, 5, 7], p.plazas, ["1 o 2", "3 o 4", "5", "6 o 7"])}</div>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Cuál es el uso principal?</span>
        <div class="opciones">${opc("uso", ["indistinto", "ciudad", "ruta", "familia", "trabajo"], p.uso, ["De todo un poco", "Ciudad", "Ruta y autopista", "Familia", "Trabajo y carga"])}</div>
      </div>
      <div class="pregunta" id="usoSec" ${p.uso === "indistinto" ? "hidden" : ""}>
        <span class="titulo">¿Y de vez en cuando?</span>
        <div class="opciones">${opc("uso_secundario", ["indistinto", "ciudad", "ruta", "familia", "trabajo"], p.uso_secundario || "indistinto", ["Nada en particular", "Ciudad", "Ruta y autopista", "Familia", "Trabajo y carga"])}</div>
        <p class="ayuda">El uso principal descarta modelos; el secundario sólo suma o resta puntos. Ejemplo: ciudad todos los días, ruta en vacaciones.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Qué describe mejor tu momento?</span>
        <div class="opciones">${P.momentos.map(m => `<label><input type="radio" name="momento" value="${m.id}" ${p.momento === m.id ? "checked" : ""}>${esc(m.nombre)}</label>`).join("")}<label><input type="radio" name="momento" value="" ${!p.momento ? "checked" : ""}>Prefiero no decir</label></div>
        <p class="ayuda">Ajusta las plazas y los pesos sugeridos. Después podés moverlos.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Cómo querés que te vean arriba del auto?</span>
        <div class="opciones">${opc("imagen", [1, 2, 3], p.imagen ?? 2, ["Que no llame la atención", "Ni mucho ni poco", "Que se note"])}</div>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Con qué tamaño te sentís cómodo manejando y estacionando?</span>
        <div class="opciones">${opc("tamano", [1, 2, 3, 0], p.tamano ?? 0, ["Chico", "Mediano", "Grande", "Me da igual"])}</div>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Qué tipo de auto va con vos? Elegí hasta tres.</span>
        <div class="opciones">${Object.entries(CARACTERES).map(([id, t]) => `<label><input type="checkbox" name="caracter" value="${id}" ${p.caracter?.includes(id) ? "checked" : ""}>${t}</label>`).join("")}</div>
        <p class="ayuda">Esto pesa en el criterio "cómo va con vos" del ranking. Si preferís un ranking puramente racional, después lo ponés en cero.</p>
      </div>
      <div class="pregunta">
        <span class="titulo">¿Querés limitar la tecnología?</span>
        <div class="opciones">${Object.entries(TECNOLOGIAS).map(([id, t]) => `<label><input type="checkbox" name="tecnologias" value="${id}" ${p.tecnologias?.includes(id) ? "checked" : ""}>${t.nombre}</label>`).join("")}</div>
        <p class="ayuda">Si no marcás nada, comparamos todas.</p>
      </div>
      <button class="boton" type="submit">Ver qué me conviene</button>
    </form>
    <div id="resultados"></div>`;

  const form = document.getElementById("form");
  form.addEventListener("input", (e) => {
    const t = e.target;
    if (t.type === "range") t.nextElementSibling.value = (t.name === "km_dia" ? t.value + " km" : Number(t.value).toLocaleString("es-AR") + " km");
    if (t.name === "carga_casa") document.getElementById("cargaExtra").hidden = t.value !== "1";
    if (t.name === "condicion") document.getElementById("usadoExtra").hidden = t.value !== "usado";
    if (t.name === "uso") document.getElementById("usoSec").hidden = t.value === "indistinto";
    document.getElementById("kmAnio").textContent = kmAnio(leerPerfil(form)).toLocaleString("es-AR");
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const perfil = leerPerfil(form);
    const momento = P.momentos.find(m => m.id === perfil.momento);
    if (momento) {
      perfil.plazas = Math.max(perfil.plazas, momento.plazas);
      if (perfil.momento !== estado.perfil.momento) estado.pesos = { ...Object.fromEntries(P.criterios.map(c => [c.id, c.peso])), ...momento.pesos };
    }
    estado.perfil = perfil; guardar("perfil", perfil); guardar("pesos", estado.pesos); calcular();
  });
  if (estado.resultados) calcular(false);
}

function leerPerfil(form) {
  const d = new FormData(form);
  return {
    presupuesto_usd: Number(d.get("presupuesto_usd")) || 30000,
    km_dia: Number(d.get("km_dia")), dias_semana: Number(d.get("dias_semana")),
    viajes_largos_km_anio: Number(d.get("viajes_largos_km_anio")),
    carga_casa: d.get("carga_casa") === "1", solar: !!d.get("solar"), tarifa_id: d.get("tarifa_id"),
    jurisdiccion: d.get("jurisdiccion"), plazas: Number(d.get("plazas")), uso: d.get("uso"),
    uso_secundario: d.get("uso_secundario") === d.get("uso") ? "indistinto" : d.get("uso_secundario"),
    condicion: d.get("condicion"), anios_uso: Number(d.get("anios_uso")) || 2,
    tecnologias: d.getAll("tecnologias"),
    momento: d.get("momento") || "", imagen: Number(d.get("imagen")) || 2, tamano: Number(d.get("tamano")) || 0,
    caracter: d.getAll("caracter").slice(0, 3)
  };
}

function calcular(desplazar = true) {
  const { perfil, params, vehiculos, precios, pesos } = estado;
  const tecnologias = recomendarTecnologia(perfil);
  const candidatos = filtrar(vehiculos, perfil, params, precios);
  const r = rankear(candidatos, perfil, params, pesos, precios);
  estado.resultados = { tecnologias, ...r };
  pintarResultados();
  if (desplazar) document.getElementById("resultados").scrollIntoView({ behavior: "smooth" });
}

function pintarResultados() {
  const { tecnologias, ranking, criterios, brecha } = estado.resultados;
  const P = estado.params, p = estado.perfil;
  const cont = document.getElementById("resultados");
  if (!ranking.length) {
    cont.innerHTML = `<div class="vacio aparece">No encontramos modelos con esas condiciones. Probá subiendo el presupuesto, bajando las plazas o sin limitar la tecnología.</div>`;
    return;
  }

  // 1. Tecnología
  const tecHtml = tecnologias.slice(0, 4).map(t => `
    <div class="tec">
      <div><div class="nombre">${esc(t.nombre)}</div><div class="barra"><i style="width:${t.puntos * 10}%"></i></div><div class="pts">${t.puntos} / 10 para tu uso</div></div>
      <ul>${t.razones.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
    </div>`).join("");

  // 2. Costo a 5 años por tecnología: el mejor puntuado de cada tecnología entre los candidatos
  const porTec = {};
  for (const r of ranking) if (!porTec[r.vehiculo.tecnologia]) porTec[r.vehiculo.tecnologia] = r;
  const orden = ["nafta", "diesel", "hev", "phev", "bev"].filter(t => porTec[t]);
  const ref = porTec.nafta || porTec[orden[0]];
  const clave = estado.incluirTodo ? "costo_total" : "costo_uso";
  const max = Math.max(...orden.map(t => porTec[t].costo.totales[clave]));
  const costosHtml = orden.map(t => {
    const c = porTec[t].costo.totales; const v = porTec[t].vehiculo;
    const ahorro = ref && ref.vehiculo.id !== v.id ? Math.round((1 - c[clave] / ref.costo.totales[clave]) * 100) : null;
    const seg = (n, cls) => `<i class="${cls}" style="width:${(n / max) * 100}%" title="${cls}"></i>`;
    return `<div class="costo-fila">
      <div>${chip(t)} <span class="modelo">${esc(nombre(v))}</span></div>
      <div class="barra">${seg(c.energia, "c-energia")}${seg(c.patente, "c-patente")}${estado.incluirTodo ? seg(c.seguro, "c-seguro") + seg(c.mantenimiento, "c-mant") + seg(c.depreciacion, "c-dep") : ""}</div>
      <div class="monto">${formatoArs(c[clave])}${ahorro != null ? `<small class="suave"> ${ahorro >= 0 ? "−" : "+"}${Math.abs(ahorro)} %</small>` : ""}</div>
    </div>`;
  }).join("");

  // 3. Pesos
  const pesosHtml = criterios.map(c => `
    <label><span>${esc(c.nombre)}</span><input type="range" name="peso-${c.id}" min="0" max="50" step="5" value="${c.peso}" title="${esc(c.descripcion)}"><output>${c.peso}</output></label>`).join("");
  const suma = criterios.reduce((a, c) => a + c.peso, 0);

  // 4. Franja
  const top = ranking.slice(0, 8);
  const lo = Math.floor(Math.min(...top.map(r => r.puntaje)) - 0.3), hi = Math.ceil(Math.max(...top.map(r => r.puntaje)) + 0.3);
  const pos = (x) => ((x - lo) / (hi - lo)) * 100;
  const franja = `<div class="franja" aria-hidden="true"><div class="eje"></div>
    ${top.map((r, i) => `<span class="marca-pt" style="left:${pos(r.puntaje)}%;background:var(--${r.vehiculo.tecnologia})"></span>${i < 3 ? `<span class="etq" style="left:${pos(r.puntaje)}%;top:${i * 12}px">${i + 1}. ${esc(r.vehiculo.modelo)}</span>` : ""}`).join("")}
    <span class="escala" style="left:0">${lo}</span><span class="escala" style="left:100%">${hi}</span></div>`;

  // 5. Ranking
  const rankHtml = ranking.slice(0, 10).map(r => {
    const v = r.vehiculo, c = r.costo;
    const enComp = estado.comparar.includes(v.id);
    return `<article class="rank">
      <div class="n">${r.puesto}</div>
      <div>
        <a class="rank-img" href="#/modelo/${v.id}" tabindex="-1" aria-hidden="true">${imagenAuto(v)}</a>
        <div class="cab"><h3><a href="#/modelo/${v.id}">${esc(nombre(v))}</a></h3><span class="suave">${esc(v.version)}</span> ${chip(v.tecnologia)} <span class="puntaje" style="margin-left:auto">${r.puntaje.toFixed(2)}</span></div>
        <div class="datos">
          <span>${c.precio.fuente === "infoauto" ? "Lista" : "Precio ref."} <b>${formatoUsd(usd(c.precio.ars))}</b> · <b>${formatoArs(c.precio.ars)}</b></span>
          <span>Costo de uso 5 años <b>${formatoArs(c.totales.costo_uso)}</b></span>
          <span>Todo incluido <b>${formatoArs(c.totales.por_mes)}/mes</b></span>
          ${v.seguridad_ncap != null ? `<span>Latin NCAP <b>${v.seguridad_ncap} ★</b></span>` : ""}
          ${p.condicion === "usado" ? `<span>Modelo ${c.precio.anio}</span>` : ""}
        </div>
        ${r.va_con_vos?.length ? `<p class="vavos">Va con vos: ${esc(r.va_con_vos.join(" · "))}.</p>` : ""}
        <div class="pc"><ul>${v.pros.map(x => `<li>${esc(x)}</li>`).join("")}</ul><ul class="ojo">${v.contras.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div class="criterios-mini">${criterios.filter(x => x.peso > 0).map(x => `<span>${esc(x.nombre.split(",")[0])} ${r.puntajes[x.id].toFixed(1)}</span>`).join("")}</div>
        <div class="acciones">
          <button type="button" class="boton chico secundario" data-comparar="${v.id}">${enComp ? "Quitar de comparar" : "Comparar"}</button>
          <a class="boton chico secundario" href="#/modelo/${v.id}">Ver ficha y costos año por año</a>
        </div>
      </div>
    </article>`;
  }).join("");

  // 6. Checklist y cotizaciones
  const top3 = ranking.slice(0, 3);
  const cotHtml = top3.map(r => { const q = estado.cotizaciones[r.id] || {}; return `<tr>
      <td>${esc(nombre(r.vehiculo))}</td>
      <td><input inputmode="numeric" data-cot="${r.id}" data-campo="contado" value="${esc(q.contado || "")}" placeholder="$"></td>
      <td><input inputmode="numeric" data-cot="${r.id}" data-campo="financiado" value="${esc(q.financiado || "")}" placeholder="cuota × meses"></td>
      <td><input data-cot="${r.id}" data-campo="entrega" value="${esc(q.entrega || "")}" placeholder="días"></td>
      <td><input data-cot="${r.id}" data-campo="notas" value="${esc(q.notas || "")}" placeholder="bonificación, garantía, sensación"></td>
    </tr>`; }).join("");

  cont.innerHTML = `
    <section class="bloque aparece">
      <h2>1. Qué tecnología tiene sentido para vos</h2>
      <p class="suave">Con ${kmAnio(p).toLocaleString("es-AR")} km al año, ${p.carga_casa ? "carga en casa" : "sin carga en casa"} y patente en ${esc(P.patente.jurisdicciones.find(j => j.id === p.jurisdiccion)?.nombre || "CABA")}.</p>
      <div class="tarjeta">${tecHtml}</div>
    </section>

    <section class="bloque aparece">
      <h2>2. Cuánto cuesta tenerlo cinco años</h2>
      <p class="suave">Misma movilidad, distinta tecnología. Tomamos el modelo mejor puntuado de cada una entre las opciones que entran en tu presupuesto. Valores de hoy, sin inflación, para poder comparar.</p>
      <div class="tarjeta">
        <div class="costos-tec">${costosHtml}</div>
        <div class="leyenda"><span><i class="c-energia"></i>Energía o combustible</span><span><i class="c-patente"></i>Patente</span>${estado.incluirTodo ? `<span><i class="c-seguro"></i>Seguro</span><span><i class="c-mant"></i>Mantenimiento</span><span><i class="c-dep"></i>Depreciación</span>` : ""}</div>
        <div class="opciones" style="margin-top:14px"><label><input type="checkbox" id="incluirTodo" ${estado.incluirTodo ? "checked" : ""}>Sumar seguro, mantenimiento y pérdida de valor</label></div>
      </div>
    </section>

    <section class="bloque aparece">
      <h2>3. Los modelos, ordenados con tus prioridades</h2>
      <p class="suave">Pesos sugeridos. Movelos: el orden cambia en el momento.</p>
      <div class="tarjeta">
        <div class="pesos" id="pesos">${pesosHtml}</div>
        <p class="suma ${suma === 100 ? "" : "mal"}" id="sumaPesos">Suman ${suma}${suma === 100 ? "" : " (normalizamos a 100 igual)"}</p>
      </div>
      <p style="margin-top:22px"><b>${esc(lecturaBrecha(ranking))}</b> <span class="suave">Entre el primero y el último de la lista hay ${brecha.toFixed(2)} puntos.</span></p>
      ${franja}
      <div>${rankHtml}</div>
      ${ranking.length > 10 ? `<p class="suave">Hay ${ranking.length - 10} modelos más que entran en tu presupuesto. Los ves en el <a href="#/catalogo">catálogo</a>.</p>` : ""}
    </section>

    <section class="bloque aparece">
      <h2>4. Lo que la web no puede decidir por vos</h2>
      <p class="suave">Lo que sigue se resuelve en la concesionaria. Anotá acá lo que te digan de los primeros tres: el precio de lista casi nunca es el precio final.</p>
      <div class="tarjeta tabla-scroll">
        <table class="cotiz"><thead><tr><th>Modelo</th><th>Contado</th><th>Financiado</th><th>Entrega</th><th>Notas</th></tr></thead><tbody>${cotHtml}</tbody></table>
        <p class="suave" style="font-size:13px;margin:10px 0 0">Se guarda en este dispositivo, nada sale de tu navegador.</p>
      </div>
      <details open><summary>Para preguntar en la concesionaria</summary>
        <div class="check">${["Precio final contado y financiado, con gastos de entrega y patentamiento", "Bonificaciones y descuentos vigentes (y hasta cuándo)", "Disponibilidad real y tiempo de entrega", "Tasas y plazos de la financiación; qué pasa si adelantás cuotas", "Cobertura de la garantía: años, km, batería aparte", "Plan de mantenimiento: cuánto sale cada service y cada cuántos km", "Cuántos talleres oficiales hay cerca tuyo y en ruta"].map((t, i) => `<label><input type="checkbox" data-check="c${i}" ${leer("check")?.["c" + i] ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
      </details>
      <details><summary>Para prestar atención en el test drive</summary>
        <div class="check">${["Posición de manejo y confort de marcha en calle rota", "Espacio atrás y baúl con lo que cargás de verdad", "Comportamiento en autopista a velocidad de crucero", "Ruido, calidad percibida y terminaciones", "Pantalla y comandos: ¿se entienden sin manual?", "En un enchufable o eléctrico: cómo carga, cuánto tarda, qué cable trae", "La sensación general. Manejalo; los números terminan acá"].map((t, i) => `<label><input type="checkbox" data-check="t${i}" ${leer("check")?.["t" + i] ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
      </details>
    </section>`;

  cont.querySelector("#incluirTodo").addEventListener("change", (e) => { estado.incluirTodo = e.target.checked; pintarResultados(); });
  cont.querySelector("#pesos").addEventListener("input", (e) => {
    const t = e.target; if (t.type !== "range") return;
    t.nextElementSibling.value = t.value;
    estado.pesos[t.name.replace("peso-", "")] = Number(t.value);
    guardar("pesos", estado.pesos);
    clearTimeout(pintarResultados._t);
    pintarResultados._t = setTimeout(() => { const y = window.scrollY; calcular(false); window.scrollTo({ top: y }); }, 250);
  });
  cont.querySelectorAll("[data-comparar]").forEach(b => b.addEventListener("click", () => { toggleComparar(b.dataset.comparar); pintarResultados(); }));
  cont.querySelectorAll("[data-cot]").forEach(i => i.addEventListener("input", () => {
    const q = estado.cotizaciones[i.dataset.cot] || (estado.cotizaciones[i.dataset.cot] = {});
    q[i.dataset.campo] = i.value; guardar("cotizaciones", estado.cotizaciones);
  }));
  cont.querySelectorAll("[data-check]").forEach(c => c.addEventListener("change", () => { const s = leer("check") || {}; s[c.dataset.check] = c.checked; guardar("check", s); }));
}

function toggleComparar(id) {
  const i = estado.comparar.indexOf(id);
  if (i >= 0) estado.comparar.splice(i, 1);
  else { if (estado.comparar.length >= 3) estado.comparar.shift(); estado.comparar.push(id); }
  guardar("comparar", estado.comparar); actualizarPillComparar();
}
function actualizarPillComparar() {
  const n = document.getElementById("nComparar");
  n.hidden = !estado.comparar.length; n.textContent = estado.comparar.length;
}

/* ---------- Catálogo ---------- */
function vistaCatalogo() {
  const V = estado.vehiculos, P = estado.params;
  const f = leer("filtros") || { tecnologia: "", segmento: "", marca: "", max: "" };
  const marcas = [...new Set(V.map(v => v.marca))].sort();
  const segmentos = [...new Set(V.map(v => v.segmento))].sort();
  app.innerHTML = `
    <h1>Todos los modelos</h1>
    <p class="lead">${V.length} modelos de ${marcas.length} marcas que se venden 0 km en Argentina, con precio de referencia y costo de uso estimado para tu perfil${estado.perfil ? "" : ""}.</p>
    <div class="filtros">
      <select id="f-tec"><option value="">Toda tecnología</option>${Object.entries(TECNOLOGIAS).map(([k, t]) => `<option value="${k}" ${f.tecnologia === k ? "selected" : ""}>${t.nombre}</option>`).join("")}</select>
      <select id="f-seg"><option value="">Todo segmento</option>${segmentos.map(s => `<option ${f.segmento === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <select id="f-marca"><option value="">Toda marca</option>${marcas.map(s => `<option ${f.marca === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <input type="number" id="f-max" placeholder="Hasta USD" value="${esc(f.max)}" step="1000">
    </div>
    <div class="lista" id="lista"></div>`;
  const pintar = () => {
    const ff = { tecnologia: q("#f-tec").value, segmento: q("#f-seg").value, marca: q("#f-marca").value, max: q("#f-max").value };
    guardar("filtros", ff);
    const lista = V.filter(v => (!ff.tecnologia || v.tecnologia === ff.tecnologia) && (!ff.segmento || v.segmento === ff.segmento) && (!ff.marca || v.marca === ff.marca)
      && (!ff.max || usd(precioArs(v, P, estado.precios).ars) <= Number(ff.max)))
      .map(v => ({ v, precio: precioArs(v, P, estado.precios), costo: calcularCosto(v, { ...estado.perfil, condicion: "0km" }, P, estado.precios) }))
      .sort((a, b) => a.precio.ars - b.precio.ars);
    q("#lista").innerHTML = lista.length ? lista.map(({ v, precio, costo }) => `
      <a class="item" href="#/modelo/${v.id}">
        ${imagenAuto(v, "mini")}
        <div><div class="tit">${esc(nombre(v))} <span class="suave" style="font-weight:400">${esc(v.version)}</span></div><div class="sub">${chip(v.tecnologia)} ${esc(v.segmento)} · ${v.plazas} plazas · ${esc(v.origen)}</div></div>
        <div class="precio">${formatoUsd(usd(precio.ars))}<small>${formatoArs(precio.ars)}</small><small>${formatoArs(costo.totales.costo_uso)} de uso en 5 años</small></div>
      </a>`).join("") : `<div class="vacio">Ningún modelo cumple esos filtros.</div>`;
  };
  ["#f-tec", "#f-seg", "#f-marca", "#f-max"].forEach(s => q(s).addEventListener("input", pintar));
  pintar();
}
const q = (s) => document.querySelector(s);

/* ---------- Ficha ---------- */
function vistaFicha(id) {
  const v = estado.vehiculos.find(x => x.id === id);
  if (!v) { app.innerHTML = `<div class="vacio">No existe ese modelo. <a href="#/catalogo">Volver al catálogo</a></div>`; return; }
  const P = estado.params, perfil = estado.perfil;
  const c = calcularCosto(v, perfil, P, estado.precios);
  const c0 = perfil.condicion === "usado" ? calcularCosto(v, { ...perfil, condicion: "0km" }, P, estado.precios) : c;
  const usados = [1, 2, 3, 4].map(a => ({ a, ...precioUsadoArs(v, a, P, estado.precios) }));
  const enComp = estado.comparar.includes(v.id);
  const filas = c.filas.map(f => `<tr><td>Año ${f.anio}</td><td>${formatoArs(f.energia)}</td><td>${formatoArs(f.patente)}${f.patente_proporcion < 1 ? ` <small class="suave">(${Math.round(f.patente_proporcion * 100)} %)</small>` : ""}</td><td>${formatoArs(f.seguro)}</td><td>${formatoArs(f.mantenimiento)}</td><td>${formatoArs(f.depreciacion)}</td><td>${formatoArs(f.valor_fin)}</td></tr>`).join("");
  const T = c.totales;
  app.innerHTML = `
    <p><a href="#/catalogo">← Catálogo</a></p>
    <div class="ficha-cab"><h1 style="margin:0">${esc(nombre(v))}</h1><span class="suave">${esc(v.version)}</span>${chip(v.tecnologia)}</div>
    <div class="ficha-media">${imagenAuto(v, "grande")}${creditoFoto(v)}</div>
    <p class="suave">${esc(v.segmento)} · fabricado en ${esc(v.origen)} · en venta desde ${v.anio_desde} · garantía ${esc(v.garantia)}</p>
    <div class="specs">
      <div><small>${c0.precio.fuente === "infoauto" ? "Precio de lista" : "Precio de referencia"}</small><b>${formatoUsd(usd(c0.precio.ars))}</b><small>${formatoArs(c0.precio.ars)}</small></div>
      <div><small>Motor</small><b>${esc(v.motor)}</b><small>${v.potencia_cv} cv · ${esc(v.caja)}</small></div>
      <div><small>Consumo</small><b>${v.tecnologia === "bev" ? v.consumo.kwh_100 + " kWh/100 km" : v.consumo.l_100 + " l/100 km"}</b><small>${v.tecnologia === "phev" ? v.consumo.kwh_100 + " kWh/100 km en eléctrico" : "autonomía " + v.consumo.autonomia_total_km + " km"}</small></div>
      ${["phev", "bev"].includes(v.tecnologia) ? `<div><small>Autonomía eléctrica real</small><b>${v.consumo.autonomia_electrica_km} km</b><small>${v.tecnologia === "phev" ? "después sigue a nafta" : "total"}</small></div>` : ""}
      <div><small>Espacio</small><b>${v.plazas} plazas</b><small>baúl ${v.baul_l} l</small></div>
      <div><small>Latin NCAP</small><b>${v.seguridad_ncap != null ? v.seguridad_ncap + " ★" : "sin evaluar"}</b><small>verificá la versión exacta</small></div>
    </div>
    <div class="grilla dos">
      <div class="tarjeta"><h3>A favor</h3><ul>${v.pros.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="tarjeta"><h3>Ojo con</h3><ul>${v.contras.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>

    <section class="bloque">
      <h2>Qué cuesta tenerlo 5 años, para tu perfil</h2>
      <p class="suave">${c.km_anio.toLocaleString("es-AR")} km al año, patente en ${esc(c.jurisdiccion)}${perfil.condicion === "usado" ? `, comprado usado con ${perfil.anios_uso} años (modelo ${c.precio.anio}, ${formatoUsd(usd(c.precio.ars))})` : ""}. ${v.tecnologia === "phev" ? `Estimamos que el ${Math.round(c.energia.proporcion_electrica * 100)} % de tus km van en eléctrico.` : ""} <a href="#/asesor">Cambiar mi perfil</a>.</p>
      <div class="grilla tres" style="margin-bottom:16px">
        <div class="tarjeta"><small class="suave">Costo de uso (energía + patente)</small><br><b style="font-size:22px">${formatoArs(T.costo_uso)}</b></div>
        <div class="tarjeta"><small class="suave">Con seguro, mantenimiento y depreciación</small><br><b style="font-size:22px">${formatoArs(T.costo_total)}</b></div>
        <div class="tarjeta"><small class="suave">Eso es, por mes</small><br><b style="font-size:22px">${formatoArs(T.por_mes)}</b><br><small class="suave">$ ${T.por_km} por km</small></div>
      </div>
      <div class="tarjeta tabla-scroll"><table class="tabla">
        <thead><tr><th></th><th>Energía</th><th>Patente</th><th>Seguro</th><th>Mantenim.</th><th>Pierde valor</th><th>Vale al final</th></tr></thead>
        <tbody>${filas}</tbody>
        <tfoot><tr><td>5 años</td><td>${formatoArs(T.energia)}</td><td>${formatoArs(T.patente)}</td><td>${formatoArs(T.seguro)}</td><td>${formatoArs(T.mantenimiento)}</td><td>${formatoArs(T.depreciacion)}</td><td></td></tr></tfoot>
      </table></div>
    </section>

    <section class="bloque">
      <h2>Si lo comprás usado</h2>
      <p class="suave">${usados[0].fuente === "infoauto" ? "Precios de InfoAuto por año." : "Estimación con la curva de depreciación del modelo; con InfoAuto se reemplazan por los precios reales por año."}</p>
      <div class="grilla" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${usados.map(u => `<div class="tarjeta"><small class="suave">${u.a} ${u.a === 1 ? "año" : "años"} · modelo ${u.anio}</small><br><b>${formatoUsd(usd(u.ars))}</b><br><small class="suave">${formatoArs(u.ars)}</small></div>`).join("")}</div>
    </section>

    <div class="fila" style="margin-top:20px">
      <button class="boton ${enComp ? "secundario" : ""}" id="btnComp">${enComp ? "Quitar de comparar" : "Agregar a comparar"}</button>
      <a class="boton secundario" href="#/comparar">Ver comparación (${estado.comparar.length})</a>
    </div>`;
  q("#btnComp").addEventListener("click", () => { toggleComparar(v.id); vistaFicha(id); });
}

/* ---------- Comparar ---------- */
function vistaComparar() {
  const vs = estado.comparar.map(id => estado.vehiculos.find(v => v.id === id)).filter(Boolean);
  if (vs.length < 2) {
    app.innerHTML = `<h1>Comparar</h1><div class="vacio con-dibujo">${escenaComparar()}<p>Elegí dos o tres modelos desde el <a href="#/asesor">asesor</a> o el <a href="#/catalogo">catálogo</a> y acá los ponemos lado a lado.${vs.length ? `<br><br>Por ahora tenés: ${vs.map(v => esc(nombre(v))).join(", ")}.` : ""}</p></div>`;
    return;
  }
  const P = estado.params, costos = vs.map(v => calcularCosto(v, estado.perfil, P, estado.precios));
  const fila = (etq, vals, mejor) => {
    let idx = -1;
    if (mejor && vals.every(x => typeof x.n === "number")) { const arr = vals.map(x => x.n); idx = arr.indexOf(mejor === "max" ? Math.max(...arr) : Math.min(...arr)); }
    return `<tr><td>${etq}</td>${vals.map((x, i) => `<td class="${i === idx ? "mejor" : ""}">${x.t}</td>`).join("")}</tr>`;
  };
  app.innerHTML = `
    <h1>Lado a lado</h1>
    <p class="lead">Con tu perfil actual: ${costos[0].km_anio.toLocaleString("es-AR")} km al año, patente en ${esc(costos[0].jurisdiccion)}. Resaltamos lo mejor de cada fila.</p>
    <div class="tarjeta tabla-scroll"><table class="comp">
      <thead><tr><th></th>${vs.map(v => `<th>${esc(nombre(v))}<br><span class="suave" style="font-weight:400">${esc(v.version)}</span><br>${chip(v.tecnologia)} <button class="boton chico secundario" data-quitar="${v.id}" style="margin-top:6px">Quitar</button></th>`).join("")}</tr></thead>
      <tbody>
        ${fila("Precio", costos.map(c => ({ n: c.precio.ars, t: precio2(c.precio.ars) })), "min")}
        ${fila("Costo de uso 5 años", costos.map(c => ({ n: c.totales.costo_uso, t: formatoArs(c.totales.costo_uso) })), "min")}
        ${fila("Todo incluido, por mes", costos.map(c => ({ n: c.totales.por_mes, t: formatoArs(c.totales.por_mes) })), "min")}
        ${fila("Energía 5 años", costos.map(c => ({ n: c.totales.energia, t: formatoArs(c.totales.energia) })), "min")}
        ${fila("Patente 5 años", costos.map(c => ({ n: c.totales.patente, t: formatoArs(c.totales.patente) })), "min")}
        ${fila("Pierde valor en 5 años", costos.map(c => ({ n: c.totales.depreciacion, t: formatoArs(c.totales.depreciacion) })), "min")}
        ${fila("Motor", vs.map(v => ({ t: `${esc(v.motor)} · ${v.potencia_cv} cv` })))}
        ${fila("Potencia", vs.map(v => ({ n: v.potencia_cv, t: v.potencia_cv + " cv" })), "max")}
        ${fila("Consumo", vs.map(v => ({ t: v.tecnologia === "bev" ? v.consumo.kwh_100 + " kWh/100" : v.consumo.l_100 + " l/100" + (v.tecnologia === "phev" ? " · " + v.consumo.kwh_100 + " kWh/100 eléctrico" : "") })))}
        ${fila("Autonomía eléctrica", vs.map(v => ({ n: v.consumo.autonomia_electrica_km, t: v.consumo.autonomia_electrica_km ? v.consumo.autonomia_electrica_km + " km" : "—" })), "max")}
        ${fila("Plazas / baúl", vs.map(v => ({ n: v.baul_l, t: `${v.plazas} · ${v.baul_l} l` })), "max")}
        ${fila("Latin NCAP", vs.map(v => ({ n: v.seguridad_ncap ?? -1, t: v.seguridad_ncap != null ? v.seguridad_ncap + " ★" : "sin evaluar" })), "max")}
        ${fila("Garantía", vs.map(v => ({ t: esc(v.garantia) })))}
        ${fila("Respaldo de marca", vs.map(v => ({ n: v.puntajes.respaldo, t: v.puntajes.respaldo + "/10" })), "max")}
        ${fila("Equipamiento", vs.map(v => ({ n: v.puntajes.equipamiento, t: v.puntajes.equipamiento + "/10" })), "max")}
        ${fila("Mantenimiento barato", vs.map(v => ({ n: v.puntajes.mantenimiento, t: v.puntajes.mantenimiento + "/10" })), "max")}
        ${fila("Reventa", vs.map(v => ({ n: v.puntajes.reventa, t: v.puntajes.reventa + "/5" })), "max")}
        ${fila("A favor", vs.map(v => ({ t: `<ul style="margin:0;padding-left:16px">${v.pros.map(esc).map(x => `<li>${x}</li>`).join("")}</ul>` })))}
        ${fila("Ojo con", vs.map(v => ({ t: `<ul style="margin:0;padding-left:16px">${v.contras.map(esc).map(x => `<li>${x}</li>`).join("")}</ul>` })))}
      </tbody></table></div>`;
  app.querySelectorAll("[data-quitar]").forEach(b => b.addEventListener("click", () => { toggleComparar(b.dataset.quitar); vistaComparar(); }));
}

/* ---------- Método ---------- */
function vistaMetodo() {
  const P = estado.params;
  app.innerHTML = `
    <div class="metodo">
      <h1>Cómo calculamos</h1>
      <p class="lead">Todo lo que hace esta web se puede explicar en una página. Si algo te parece mal calibrado, los parámetros están a la vista.</p>

      <h2>El orden importa</h2>
      <p>Seguimos el mismo camino que un comprador informado en 2026: primero la tecnología (nafta, híbrido, enchufable, eléctrico), después el costo real de uso, después el modelo. Y asumimos que la decisión final se toma manejando el auto, no en una pantalla.</p>

      <h2>Qué tecnología te conviene</h2>
      <p>Reglas simples, visibles en cada resultado: cuántos km hacés al año, si podés cargar de noche en tu casa, cuántos viajes largos hacés y dónde patentás. Sin carga en casa, un enchufable pierde casi toda su ventaja; con más de 15.000 km al año, el gasto de energía empieza a pesar más que la diferencia de precio.</p>

      <h2>Costo de uso a 5 años</h2>
      <p>Energía y patente. Opcionalmente seguro, mantenimiento y pérdida de valor. Todo a valores de hoy, sin inflación, porque lo que queremos es comparar tecnologías y modelos entre sí.</p>
      <ul>
        <li><b>Energía.</b> Km al año × consumo × precio. Nafta $ ${P.combustible.nafta_ars_litro}/l, diésel $ ${P.combustible.diesel_ars_litro}/l, kWh según tu tarifa (${P.electricidad.tarifas.map(t => esc(t.nombre) + " $ " + t.ars_kwh).join(", ")}; en la calle $ ${P.electricidad.publica_ars_kwh}). Con paneles solares el kWh baja un ${Math.round(P.electricidad.solar_reduccion * 100)} %.</li>
        <li><b>Enchufables.</b> Los km diarios van en eléctrico hasta agotar la autonomía real declarada en la ficha; el resto, y los viajes largos, a nafta. Por eso un PHEV rinde distinto para quien hace 60 km que para quien hace 150.</li>
        <li><b>Patente.</b> Alícuota anual sobre el valor del auto cada año (${P.patente.jurisdicciones.map(j => esc(j.nombre) + " " + (j.alicuota_anual * 100).toFixed(1) + " %").join(", ")}). En CABA los híbridos y enchufables pagan 0, 0, 40, 60 y 80 % en sus primeros cinco años de radicación y los eléctricos nada. Un usado ya consumió parte de ese beneficio.</li>
        <li><b>Seguro.</b> ${Object.entries(P.seguro.porcentaje_anual).map(([k, v]) => TECNOLOGIAS[k].corto + " " + (v * 100).toFixed(1) + " %").join(", ")} del valor por año, terceros completo.</li>
        <li><b>Mantenimiento.</b> Cinco niveles según marca y complejidad mecánica, de $ ${(P.mantenimiento.ars_anual_por_nivel["1"] / 1000).toFixed(0)} mil a $ ${(P.mantenimiento.ars_anual_por_nivel["5"] / 1000).toFixed(0)} mil por año a ${P.mantenimiento.km_referencia.toLocaleString("es-AR")} km, escalado por tus km y un 8 % más cada año.</li>
        <li><b>Pérdida de valor.</b> Curvas por nivel de reventa: un Toyota conserva el ${Math.round(P.depreciacion.curvas["5"][4] * 100)} % a los cinco años, una marca recién llegada el ${Math.round(P.depreciacion.curvas["1"][4] * 100)} %. Es la variable más incierta para las marcas nuevas y por eso la mostramos aparte.</li>
      </ul>

      <h2>El ranking</h2>
      <p>Cada modelo recibe una nota de 0 a 10 en siete criterios y se promedian con los pesos que elijas. Los pesos por defecto son ${P.criterios.filter(c => c.peso).map(c => c.nombre.toLowerCase() + " " + c.peso + " %").join(", ")}.</p>
      <ul>
        <li><b>Precio</b>: 10 si el modelo cuesta hasta el 85 % de tu presupuesto; baja hasta 0 al superarlo en 40 %.</li>
        <li><b>Autonomía y eficiencia</b>: costo por km relativo al grupo comparado, más un plus por autonomía total.</li>
        <li><b>Marca y red, diseño y practicidad, equipamiento, mantenimiento, reventa</b>: notas cargadas en el catálogo, por modelo, editables.</li>
        <li><b>Cómo va con vos</b>: la parte que ningún hilo de números resuelve. Comparamos la imagen que buscás (pasar desapercibido o hacerte notar), el tamaño con el que te sentís cómodo y el carácter que elegiste con lo que cada modelo transmite; el momento de vida sugiere plazas mínimas y una distribución de pesos. Un auto para una familia con chicos no es el mismo que para alguien que empieza una etapa nueva y quiere disfrutarlo, ni que para quien lo usa con clientes. Todo esto se pregunta sin pedir explicaciones y se puede apagar poniendo el peso en 0.</li>
      </ul>
      <p>Mostramos la brecha entre el primero y los que siguen a propósito: cuando es menor a un punto, el ranking sirve para decidir a cuáles ir a ver, no para elegir.</p>

      <h2>De dónde salen los datos</h2>
      <p>Los precios se muestran en dólares y en pesos. ${textoDolar()}</p>
      <p>Fichas y notas cargadas a mano a partir de información pública de las marcas y de la prensa especializada; seguridad según Latin NCAP cuando el modelo fue evaluado. Precios de lista ${estado.fuente === "infoauto" ? "de InfoAuto, actualizados a diario" : "de referencia (" + esc(P.version) + "), a reemplazar por InfoAuto"}. Precios de usados: InfoAuto por año o, si no, la curva de depreciación.</p>
      <p class="nota">Nada de esto reemplaza una cotización real. Las bonificaciones, la financiación y la disponibilidad cambian semana a semana y sólo las vas a conocer en la concesionaria.</p>
    </div>`;
}

cargar().catch(e => { app.innerHTML = `<div class="vacio">No pudimos cargar el catálogo. ${esc(e.message)}</div>`; });
