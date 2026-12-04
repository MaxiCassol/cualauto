// Portada: carrusel, cómo funciona, las cuatro tecnologías y el ejemplo de costo.
import { app, estado, esc, chip, nombre, formatoArs, formatoUsd, usd, imagenAuto, creditoFoto } from "./base.js";
import { calcularCosto, precioArs } from "/shared/costos.js";
import { TECNOLOGIAS } from "/shared/recomendador.js";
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
  const fotoSlide = (id) => { const f = estado.fotos[id]; return f ? `<img src="${estado.fotoBase}${esc(f.archivo)}" alt="" loading="${id === slides[0].foto ? "eager" : "lazy"}" decoding="async">` : `<div class="slide-dibujo">${imagenAuto(V(id))}</div>`; };
  // Destacados: el mejor de cada tecnología para el perfil de ejemplo, más algunos con buena reventa.
  const destacados = ["leapmotor-b10-reev", "byd-atto-2-dmi", "toyota-corolla-hev", "peugeot-208", "byd-yuan-pro", "chevrolet-tracker", "fiat-cronos", "toyota-hilux", "jeep-compass", "renault-kardian"].map(V).filter(Boolean);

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
          <div class="slide-foto" data-parallax>${fotoSlide(sl.foto)}<p class="slide-credito">${esc(nombre(V(sl.foto)))}${estado.fotos[sl.foto] ? ` · foto ${esc(estado.fotos[sl.foto].autor || "")} (${esc(estado.fotos[sl.foto].licencia || "")})` : ""}</p></div>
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

    <section class="bloque reveal destacados-sec">
      <div class="cab-sec centrada"><h2>Algunos de los que vas a encontrar</h2><p class="sub-sec">Fotos reales, precio en dólares y pesos, y una ficha con el costo de tenerlo. <a href="#/catalogo" class="enlace-flecha">Todo el catálogo →</a></p></div>
      <div class="destacados" id="destacados">
        ${destacados.map(v => { const pr = precioArs(v, P, estado.precios).ars; return `<a class="dest" href="#/modelo/${v.id}">${imagenAuto(v, "mini")}<div class="dest-txt"><span class="dest-nom">${esc(nombre(v))}</span>${chip(v.tecnologia)}<span class="dest-precio">${formatoUsd(usd(pr))}</span></div></a>`; }).join("")}
      </div>
      <div class="dest-ctrl"><button type="button" class="banner-btn" data-dest="-1" aria-label="Anteriores">‹</button><button type="button" class="banner-btn" data-dest="1" aria-label="Siguientes">›</button></div>
    </section>

    <section class="bloque reveal">
      <div class="cab-sec centrada"><h2>Tres pasos. Sin vendedores.</h2><p class="sub-sec">El orden importa: primero cómo lo usás, después qué tecnología te sirve y recién al final qué modelo.</p></div>
      <div class="grilla tres pasos">
        <div class="tarjeta p-1"><span class="paso-ico">${icono("pin")}<span class="num">1</span></span><h3>Contás tu uso</h3><p>Cuántos km hacés, si podés cargar en casa, cuánta gente viaja y qué auto va con vos.</p></div>
        <div class="tarjeta p-2"><span class="paso-ico">${icono("rayo")}<span class="num">2</span></span><h3>Elegimos la tecnología</h3><p>Antes que la marca: si te conviene un naftero, un híbrido, un enchufable o un eléctrico, y por qué.</p></div>
        <div class="tarjeta p-3"><span class="paso-ico">${icono("grafico")}<span class="num">3</span></span><h3>Ves modelos y costos</h3><p>Lo que cuesta tenerlo cinco años y un ranking con pesos que movés vos.</p></div>
      </div>
    </section>

    <section class="bloque reveal seccion-oscura bleed" id="tecnologias">
      <div class="cab-sec centrada"><h2>Cuatro tecnologías, explicadas sin humo</h2><p class="sub-sec">Qué mueve las ruedas y de dónde sale la energía. Tocá cada una para ver cuándo te conviene y con qué tener cuidado.</p></div>
      <div class="grilla dos tecs">
        ${tec.map(t => `<details class="tarjeta tec-card t-${t.id}"><summary>
            <span class="cab"><span class="tec-ico t-${t.id}">${icono(ICONO_TEC[t.id])}</span>${chip(t.id)}<h3>${t.titulo}</h3></span>
            <div class="tec-diag">${diagramaTecnologia(t.id)}</div>
            <span class="como">${t.como}</span>
            <span class="tec-leyenda">${t.id !== "bev" ? `<span><i class="f-comb"></i>combustible</span>` : ""}${t.id !== "nafta" ? `<span><i class="f-elec"></i>electricidad</span>` : ""}<span><i class="f-mec"></i>fuerza a las ruedas</span></span>
          </summary>
          <p class="etq">Te conviene si</p><ul>${t.bien.map(x => `<li>${x}</li>`).join("")}</ul>
          <p class="etq ojo">Ojo con</p><ul>${t.ojo.map(x => `<li>${x}</li>`).join("")}</ul></details>`).join("")}
      </div>
    </section>

    <section class="bloque reveal seccion-suave bleed">
      <div class="cab-sec centrada"><h2>Lo que el precio de lista no muestra</h2><p class="sub-sec">Alguien que viaja a Capital todos los días (unos ${costos.nafta.km_anio.toLocaleString("es-AR")} km al año), carga en casa y patenta en CABA. Sólo energía y patente, cinco años, valores de hoy.</p></div>
      <div class="tarjeta"><div class="costos-titulo"><span class="ct-grande">Gasto en 5 años</span><span class="ct-sub">combustible o electricidad + patente, en pesos de hoy</span></div>
      <div class="costos-tec">
        ${["nafta", "hev", "phev", "bev"].map(t => { const c = costos[t]; return `<div class="costo-fila">
          <div>${chip(t)} <span class="modelo">${esc(nombre(estado.vehiculos.find(v => v.id === ej[t])))}</span></div>
          <div class="barra"><i class="c-energia" data-ancho="${(c.totales.energia / ref) * 100}"></i><i class="c-patente" data-ancho="${(c.totales.patente / ref) * 100}"></i></div>
          <div class="monto">${formatoArs(c.totales.costo_uso)}${t !== "nafta" ? `<small class="ahorro-tag">${ahorro(t)} % menos</small>` : `<small class="suave">referencia</small>`}</div></div>`; }).join("")}
      </div>
      <div class="leyenda"><span><i class="c-energia"></i>Energía o combustible</span><span><i class="c-patente"></i>Patente</span></div></div>
      <p class="tras-tarjeta">La diferencia entre tecnologías puede ser mayor que la diferencia de precio entre dos modelos. Por eso el asesor calcula esto para <em>tu</em> uso, no para un promedio.</p>
    </section>

    <section class="cierre-cta reveal">
      <div class="cierre-ilus">${escenaCierre()}</div>
      <h2>¿Arrancamos?</h2>
      <p>Ningún ranking reemplaza sentarse en el auto, pero te ahorra ir a ver los que no te sirven.</p>
      <a class="boton grande claro" href="#/asesor">Entrar al asesor</a>
    </section>`;

  // El CSP no permite estilos en línea escritos como atributo: los anchos van por CSSOM.
  app.querySelectorAll("[data-ancho]").forEach(el => { el.style.width = el.dataset.ancho + "%"; });
  app.querySelector('[data-ir="tecnologias"]').addEventListener("click", () => document.getElementById("tecnologias").scrollIntoView({ behavior: "smooth" }));
  // Parallax suave de la foto del hero y leve inclinación de las tarjetas destacadas al pasar el mouse.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const fotos = [...app.querySelectorAll("[data-parallax] img")];
    const alScroll = () => { const y = window.scrollY; if (y < 900) fotos.forEach(f => { f.style.transform = `translateY(${y * 0.12}px) scale(${1.04 + y * 0.00008})`; }); };
    window.addEventListener("scroll", alScroll, { passive: true });
    app.querySelectorAll(".dest, .pasos .tarjeta").forEach(card => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `translateY(-4px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
      });
      card.addEventListener("pointerleave", () => { card.style.transform = ""; });
    });
  }
  const dest = document.getElementById("destacados");
  app.querySelectorAll("[data-dest]").forEach(b => b.addEventListener("click", () => dest.scrollBy({ left: Number(b.dataset.dest) * (dest.clientWidth * 0.8), behavior: "smooth" })));
  iniciarBanner();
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
