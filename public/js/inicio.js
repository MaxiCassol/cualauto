// Portada: carrusel, cómo funciona, las cuatro tecnologías y el ejemplo de costo.
import { app, estado, esc, chip, nombre, formatoArs, formatoUsd, usd, imagenAuto, creditoFoto } from "./base.js";
import { calcularCosto, precioArs } from "/shared/costos.js";
import { TECNOLOGIAS, recomendarTecnologia } from "/shared/recomendador.js";
import { icono, ICONO_TEC, escenaCierre, diagramaTecnologia } from "/ilustraciones.js";

export function vistaInicio() {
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
    { id: "hev", titulo: "Híbrido", como: "Motor a nafta más un motor eléctrico chico. La batería se recarga sola: el motor a nafta la carga mientras andás y también se recupera energía al frenar. No se enchufa nunca.",
      bien: ["Consume entre un tercio y la mitad menos en ciudad", "No cambia nada en tu rutina: cargás nafta y listo", "En CABA, patente reducida los primeros 5 años"],
      ojo: ["Cuesta más que el naftero equivalente", "En ruta el ahorro es menor que en ciudad"] },
    { id: "phev", titulo: "Híbrido enchufable", como: "Como el híbrido, pero con una batería grande que cargás en casa: los primeros 80 a 150 km del día van en eléctrico y, si se acaba, sigue como híbrido: el motor a nafta mueve el auto y recarga la batería.",
      bien: ["El uso diario sale casi lo mismo que un eléctrico", "Para viajar largo no dependés de cargadores", "Patente bonificada en CABA"],
      ojo: ["Sin dónde cargar de noche, es un híbrido más caro y pesado", "Dos sistemas: el mantenimiento puede ser algo más complejo", "Muchos son de marcas nuevas: red y reventa a comprobar"] },
    { id: "bev", titulo: "Eléctrico", como: "Sólo batería y motor eléctrico. Se carga en casa (lento, de noche) o en cargadores públicos.",
      bien: ["El costo por km más bajo de todos", "Casi sin mantenimiento: no hay aceite, correas ni embrague", "Exento de patente 5 años en CABA"],
      ojo: ["Necesitás sí o sí dónde cargarlo", "Los viajes largos hay que planificarlos: la red de carga todavía es escasa", "Reventa incierta: el mercado de usados recién empieza"] }
  ];

  const marcas = new Set(estado.vehiculos.map(v => v.marca)).size;
  const V = (id) => estado.vehiculos.find(v => v.id === id);
  const slides = [
    { foto: "leapmotor-b10-reev", etq: "Asesor gratuito e independiente",
      titulo: "¿Qué auto te conviene comprar?",
      texto: "Contanos cómo lo vas a usar y en tres minutos te decimos qué tecnología te sirve, cuánto cuesta tenerlo y qué modelos ir a ver.",
      cta: `<a class="boton" href="#/asesor">Entrar al asesor</a>` },
    { foto: "byd-atto-2-dmi", etq: "Primero la tecnología",
      titulo: "Naftero, híbrido, enchufable o eléctrico",
      texto: "No hay una mejor: hay una que encaja con cómo vivís. Te explicamos cada una sin tecnicismos.",
      cta: `<button class="boton" type="button" data-ir="tecnologias">Conocer las cuatro</button>` },
    { foto: "byd-yuan-pro", etq: "El costo real",
      titulo: `Un eléctrico puede gastar ${ahorro("bev")} % menos por año`,
      texto: `En energía y patente, frente a un naftero, haciendo ${costos.nafta.km_anio.toLocaleString("es-AR")} km al año en CABA. El asesor hace la cuenta con tus números.`,
      cta: `<a class="boton" href="#/asesor">Calcular para mi uso</a>` },
    { foto: "toyota-corolla-cross-hev", etq: "Sin vendedores",
      titulo: `${estado.vehiculos.length} modelos de ${marcas} marcas, lado a lado`,
      texto: "No vendemos autos ni cobramos comisiones. Mirá fichas, precios en dólares y pesos, y compará hasta tres.",
      cta: `<a class="boton" href="#/catalogo">Ver el catálogo</a>` }
  ];
  // En el hero va la foto ambientada (Commons) si existe; la oficial recortada sobre blanco queda para fichas y tarjetas.
  const fotoSlide = (id) => { const f = estado.fotos[id]; const src = f?.respaldo ? estado.fotoBase + f.respaldo.archivo : f?.externa ? f.archivo : f ? estado.fotoBase + f.archivo : null;
    return src ? `<img src="${esc(src)}" alt="" loading="${id === slides[0].foto ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer">` : `<div class="slide-dibujo">${imagenAuto(V(id))}</div>`; };


  app.innerHTML = `
    <section class="banner hero-apple" aria-roledescription="carrusel" aria-label="Destacados">
      <div class="banner-pista" id="bannerPista">
        ${slides.map((sl, i) => `<article class="slide" role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${slides.length}" ${i ? 'aria-hidden="true"' : ""}>
          <div class="slide-texto">
            <p class="slide-etq">${sl.etq}</p>
            <${i ? "h2" : "h1"} class="slide-tit">${esc(sl.titulo)}</${i ? "h2" : "h1"}>
            <p>${sl.texto}</p>
            <div class="slide-cta">${sl.cta}<a class="enlace-flecha" href="#/ranking">Ver rankings por uso →</a></div>
          </div>
          <div class="slide-foto" data-parallax>${fotoSlide(sl.foto)}<p class="slide-credito">${esc(nombre(V(sl.foto)))}${(() => { const f = estado.fotos[sl.foto], c = f?.respaldo || (f && !f.externa ? f : null); return c ? ` · foto ${esc(c.autor || "")} (${esc(c.licencia || "")})` : ""; })()}</p></div>
        </article>`).join("")}
      </div>
      <div class="banner-ctrl">
        <button class="banner-btn" type="button" data-paso="-1" aria-label="Anterior">‹</button>
        <div class="banner-puntos">${slides.map((sl, i) => `<button type="button" data-slide="${i}" aria-label="Ir a la diapositiva ${i + 1}" ${i ? "" : 'aria-current="true"'}></button>`).join("")}</div>
        <button class="banner-btn" type="button" data-paso="1" aria-label="Siguiente">›</button>
        <button class="banner-btn pausa" type="button" id="bannerPausa" aria-label="Pausar carrusel"></button>
      </div>
    </section>

    <ul class="confianza stats reveal">
      <li><b class="num-grande" data-contar="${estado.vehiculos.length}">0</b><span>modelos comparados</span></li>
      <li><b class="num-grande" data-contar="${marcas}">0</b><span>marcas, de Toyota a BYD</span></li>
      <li><b class="num-grande" data-contar="4">0</b><span>tecnologías explicadas</span></li>
      <li><b class="num-grande" data-contar="0">0</b><span>vendedores y comisiones</span></li>
    </ul>

    <section class="bloque reveal sim-sec" id="simulador">
      <div class="cab-sec centrada"><p class="slide-etq">Probalo en 10 segundos</p><h2>¿Cuánto te costaría cada tecnología?</h2><p class="sub-sec">Mové los controles: el gasto de cinco años y la recomendación se recalculan en el momento, con el mismo motor que usa el asesor.</p></div>
      <div class="sim">
        <form class="sim-ctrl tarjeta" id="sim" onsubmit="return false">
          <label class="sim-campo"><span>Kilómetros por día <b id="simKmTxt">${perfil.km_dia} km</b></span><input type="range" name="km_dia" min="5" max="200" step="5" value="${perfil.km_dia}"></label>
          <fieldset class="sim-campo"><legend>¿Podés cargar en casa o en el trabajo?</legend><div class="seg"><label><input type="radio" name="carga" value="1" checked><span>Sí</span></label><label><input type="radio" name="carga" value="0"><span>No</span></label></div></fieldset>
          <fieldset class="sim-campo"><legend>¿Viajás lejos seguido?</legend><div class="seg"><label><input type="radio" name="viajes" value="1500"><span>Casi nunca</span></label><label><input type="radio" name="viajes" value="4000" checked><span>A veces</span></label><label><input type="radio" name="viajes" value="10000"><span>Mucho</span></label></div></fieldset>
          <label class="sim-campo"><span>Dónde patentás</span><select name="jurisdiccion">${[...P.patente.jurisdicciones].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map(j => `<option value="${j.id}" ${j.id === "caba" ? "selected" : ""}>${esc(j.nombre)}</option>`).join("")}</select></label>
        </form>
        <div class="sim-res">
          <div class="sim-reco tarjeta" id="simReco" aria-live="polite"></div>
          <div class="tarjeta"><div class="costos-titulo"><span class="ct-grande">Gasto en 5 años</span><span class="ct-sub">combustible o electricidad + patente, en pesos de hoy</span></div>
            <div class="costos-tec" id="simCostos"></div>
            <div class="leyenda"><span><i class="c-energia"></i>Energía o combustible</span><span><i class="c-patente"></i>Patente</span></div>
          </div>
          <a class="boton" id="simSeguir" href="#/asesor">Seguir en el asesor con estos datos →</a>
        </div>
      </div>
    </section>

    <section class="bloque reveal seccion-oscura bleed" id="tecnologias">
      <div class="cab-sec centrada"><h2>Cuatro tecnologías, explicadas sin humo</h2><p class="sub-sec">Elegí una y mirá qué mueve las ruedas y de dónde sale la energía.</p></div>
      <div class="tec-tabs" role="tablist" aria-label="Tecnologías">
        ${tec.map((t, i) => `<button type="button" role="tab" id="tab-${t.id}" aria-controls="panel-tec" aria-selected="${i ? "false" : "true"}" data-tec="${t.id}" class="tec-tab t-${t.id}"><span class="tec-ico t-${t.id}">${icono(ICONO_TEC[t.id])}</span>${t.titulo}</button>`).join("")}
      </div>
      <div class="tec-panel tarjeta" id="panel-tec" role="tabpanel" aria-live="polite"></div>
    </section>

    <section class="bloque reveal destacados-sec">
      <div class="cab-sec centrada"><h2>Algunos de los que vas a encontrar</h2><p class="sub-sec">Filtrá y deslizá. Cada uno tiene su ficha con el costo de tenerlo. <a href="#/catalogo" class="enlace-flecha">Todo el catálogo →</a></p></div>
      <div class="dest-filtros" role="group" aria-label="Filtrar">
        ${FILTROS.map((f, i) => `<button type="button" class="chip-filtro" data-filtro="${f.id}" aria-pressed="${i ? "false" : "true"}">${f.nombre}</button>`).join("")}
      </div>
      <div class="destacados" id="destacados"></div>
      <div class="dest-ctrl"><button type="button" class="banner-btn" data-dest="-1" aria-label="Anteriores">‹</button><button type="button" class="banner-btn" data-dest="1" aria-label="Siguientes">›</button></div>
    </section>

    <section class="cierre-cta reveal">
      <div class="cierre-ilus">${escenaCierre()}</div>
      <h2>¿Arrancamos?</h2>
      <p>Ningún ranking reemplaza sentarse en el auto, pero te ahorra ir a ver los que no te sirven.</p>
      <a class="boton grande claro" href="#/asesor">Entrar al asesor</a>
    </section>`;

  enlazarSimulador(perfil, ej);
  enlazarTecnologias(tec);
  enlazarDestacados();
  app.querySelector('[data-ir="tecnologias"]').addEventListener("click", () => document.getElementById("tecnologias").scrollIntoView({ behavior: "smooth" }));
  // Parallax suave de la foto del hero y leve inclinación de las tarjetas destacadas al pasar el mouse.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const fotos = [...app.querySelectorAll("[data-parallax] img")];
    const alScroll = () => { const y = window.scrollY; if (y < 900) fotos.forEach(f => { f.style.transform = `translateY(${y * 0.12}px) scale(${1.04 + y * 0.00008})`; }); };
    window.addEventListener("scroll", alScroll, { passive: true });
    app.querySelectorAll(".destacados").forEach(cont => cont.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".dest"); if (!card) return;
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `translateY(-4px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
      card.onpointerleave = () => { card.style.transform = ""; };
    }));
  }
  const dest = document.getElementById("destacados");
  app.querySelectorAll("[data-dest]").forEach(b => b.addEventListener("click", () => dest.scrollBy({ left: Number(b.dataset.dest) * (dest.clientWidth * 0.8), behavior: "smooth" })));
  iniciarBanner();
}

/* ---------- Simulador rápido: mismo motor que el asesor, cuatro tecnologías, en vivo ---------- */
function enlazarSimulador(base, ej) {
  const P = estado.params, form = document.getElementById("sim");
  const V = (id) => estado.vehiculos.find(v => v.id === id);
  const previos = {};
  const pintar = () => {
    const d = new FormData(form);
    const perfil = { ...base, km_dia: Number(d.get("km_dia")), carga_casa: d.get("carga") === "1", viajes_largos_km_anio: Number(d.get("viajes")), jurisdiccion: d.get("jurisdiccion") };
    document.getElementById("simKmTxt").textContent = `${perfil.km_dia} km`;
    const costos = Object.fromEntries(Object.entries(ej).map(([t, id]) => [t, calcularCosto(V(id), perfil, P, estado.precios)]));
    const max = Math.max(...Object.values(costos).map(c => c.totales.costo_uso)) || 1;
    const ref = costos.nafta.totales.costo_uso;
    const reco = recomendarTecnologia(perfil).filter(t => t.id !== "diesel");
    const mejor = reco[0];
    const cont = document.getElementById("simCostos");
    if (!cont.children.length) cont.innerHTML = ["nafta", "hev", "phev", "bev"].map(t => `<div class="costo-fila" data-t="${t}">
        <div>${chip(t)} <span class="modelo">${esc(nombre(V(ej[t])))}</span></div>
        <div class="barra"><i class="c-energia"></i><i class="c-patente"></i></div>
        <div class="monto"><span class="m"></span><small></small></div></div>`).join("");
    for (const t of ["nafta", "hev", "phev", "bev"]) {
      const c = costos[t], fila = cont.querySelector(`[data-t="${t}"]`);
      fila.classList.toggle("es-mejor", t === mejor.id);
      fila.querySelector(".c-energia").style.width = (c.totales.energia / max) * 100 + "%";
      fila.querySelector(".c-patente").style.width = (c.totales.patente / max) * 100 + "%";
      contarHasta(fila.querySelector(".m"), previos[t] ?? 0, c.totales.costo_uso);
      previos[t] = c.totales.costo_uso;
      const ah = Math.round((1 - c.totales.costo_uso / ref) * 100);
      const sm = fila.querySelector("small");
      sm.className = t === "nafta" ? "suave" : ah > 0 ? "ahorro-tag" : "regular";
      sm.textContent = t === "nafta" ? "referencia" : ah > 0 ? `${ah} % menos` : `${-ah} % más`;
      if (!perfil.carga_casa && t === "bev") { sm.className = "regular"; sm.textContent = `${ah} % menos, pero sin cargar en casa es difícil`; }
    }
    document.getElementById("simReco").innerHTML = `<span class="sim-reco-etq">Para ese uso te conviene</span>
      <span class="sim-reco-tec">${chip(mejor.id)} <b>${esc(mejor.nombre)}</b></span>
      <span class="sim-reco-pq">${esc(mejor.razones[0] || "")}${mejor.razones[1] ? ". " + esc(mejor.razones[1]) : ""}.</span>
      <span class="sim-puntos">${reco.map(t => `<span class="sp t-${t.id}"><i style="--w:${t.puntos * 10}%"></i><small>${esc(TECNOLOGIAS[t.id].corto)} ${t.puntos}/10</small></span>`).join("")}</span>`;
    const q = new URLSearchParams({ km: perfil.km_dia, d: 5, v: perfil.viajes_largos_km_anio, c: perfil.carga_casa ? 1 : 0, j: perfil.jurisdiccion });
    document.getElementById("simSeguir").href = `#/asesor?${q}`;
  };
  form.addEventListener("input", pintar);
  pintar();
}
function contarHasta(el, desde, hasta) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !desde) { el.textContent = formatoArs(hasta); return; }
  const t0 = performance.now(), ms = 380;
  cancelAnimationFrame(el._raf);
  const paso = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = formatoArs(desde + (hasta - desde) * e); if (k < 1) el._raf = requestAnimationFrame(paso); };
  el._raf = requestAnimationFrame(paso);
}

/* ---------- Tecnologías en pestañas ---------- */
function enlazarTecnologias(tec) {
  const panel = document.getElementById("panel-tec"), tabs = [...document.querySelectorAll(".tec-tab")];
  const modelos = (id) => estado.vehiculos.filter(v => v.tecnologia === id).sort((a, b) => a.precio_ref_usd - b.precio_ref_usd).slice(0, 3);
  const mostrar = (id) => {
    const t = tec.find(x => x.id === id);
    tabs.forEach(b => b.setAttribute("aria-selected", String(b.dataset.tec === id)));
    panel.className = `tec-panel tarjeta t-${id} cambia`;
    panel.innerHTML = `<div class="tec-panel-diag">${diagramaTecnologia(id)}
        <span class="tec-leyenda">${id !== "bev" ? `<span><i class="f-comb"></i>combustible</span>` : ""}${id !== "nafta" ? `<span><i class="f-elec"></i>electricidad</span>` : ""}<span><i class="f-mec"></i>fuerza a las ruedas</span></span></div>
      <div class="tec-panel-txt"><h3>${chip(id)} ${t.titulo}</h3><p class="como">${t.como}</p>
        <div class="tec-bo"><div><p class="etq">Te conviene si</p><ul>${t.bien.map(x => `<li>${x}</li>`).join("")}</ul></div>
        <div><p class="etq ojo">Ojo con</p><ul>${t.ojo.map(x => `<li>${x}</li>`).join("")}</ul></div></div>
        <p class="tec-ej">Los más accesibles: ${modelos(id).map(v => `<a href="#/modelo/${v.id}">${esc(nombre(v))}</a>`).join(" · ")}</p></div>`;
    requestAnimationFrame(() => panel.classList.remove("cambia"));
  };
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => mostrar(b.dataset.tec));
    b.addEventListener("keydown", (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return;
      const n = tabs[(i + k + tabs.length) % tabs.length]; n.focus(); mostrar(n.dataset.tec);
    });
  });
  mostrar(tec[0].id);
}

/* ---------- Destacados con filtros ---------- */
const FILTROS = [
  { id: "todos", nombre: "Destacados", f: () => true },
  { id: "bev", nombre: "Eléctricos", f: v => v.tecnologia === "bev" },
  { id: "hib", nombre: "Híbridos", f: v => v.tecnologia === "hev" || v.tecnologia === "phev" },
  { id: "barato", nombre: "Hasta USD 22.000", f: v => v.precio_ref_usd <= 22000 },
  { id: "suv", nombre: "SUV", f: v => /SUV/.test(v.segmento) },
  { id: "familia", nombre: "Para la familia", f: v => v.plazas >= 7 || (v.baul_l >= 450 && v.plazas >= 5 && v.usos.includes("familia")) },
  { id: "pickup", nombre: "Pickups", f: v => v.segmento === "pickup" }
];
const DESTACADOS = ["leapmotor-b10-reev", "byd-atto-2-dmi", "vw-tera", "toyota-corolla-cross-hev", "peugeot-208", "byd-yuan-pro", "chevrolet-tracker", "fiat-cronos", "toyota-hilux", "renault-boreal", "byd-song-pro-dmi", "fiat-strada"];
function enlazarDestacados() {
  const P = estado.params, cont = document.getElementById("destacados");
  const pintar = (id) => {
    const filtro = FILTROS.find(f => f.id === id);
    const lista = id === "todos" ? DESTACADOS.map(x => estado.vehiculos.find(v => v.id === x)).filter(Boolean)
      : estado.vehiculos.filter(filtro.f).sort((a, b) => (estado.fotos[b.id] ? 1 : 0) - (estado.fotos[a.id] ? 1 : 0) || a.precio_ref_usd - b.precio_ref_usd).slice(0, 14);
    cont.innerHTML = lista.map((v, i) => { const pr = precioArs(v, P, estado.precios).ars; return `<a class="dest entra" style="--i:${i}" href="#/modelo/${v.id}">${imagenAuto(v, "mini")}<div class="dest-txt"><span class="dest-nom">${esc(nombre(v))}</span>${chip(v.tecnologia)}<span class="dest-precio">${formatoUsd(usd(pr))}</span></div></a>`; }).join("");
    cont.scrollTo({ left: 0 });
    document.querySelectorAll("[data-filtro]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.filtro === id)));
  };
  document.querySelector(".dest-filtros").addEventListener("click", (e) => { const b = e.target.closest("[data-filtro]"); if (b) pintar(b.dataset.filtro); });
  pintar("todos");
}

/* ---------- Carrusel de la portada ---------- */
let banner = null;
const ICONO_PAUSA = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"/></svg>';
const ICONO_PLAY = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
export function detenerBanner() {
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
