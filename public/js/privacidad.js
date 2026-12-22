// Privacidad, cookies y términos de uso; y el aviso de consentimiento que aparece la primera vez.
import { app, estado, esc, leer, guardar } from "./base.js";

export function vistaPrivacidad() {
  const C = estado.params.contacto || {};
  const contacto = C.email ? `<a href="mailto:${esc(C.email)}">${esc(C.email)}</a>` : "el canal de contacto que figura al pie del sitio";
  const consent = leer("consent");
  app.innerHTML = `
    <section class="cab-pagina"><h1>Privacidad y términos</h1>
      <p class="lead">Qué datos usa cuálauto, para qué, y qué podés esperar de los números que mostramos. Última actualización: diciembre de 2026.</p></section>
    <article class="texto-legal">
      <h2>Lo corto</h2>
      <ul>
        <li>No tenés que registrarte y no te pedimos nombre, email ni teléfono para usar el asesor.</li>
        <li>Lo que cargás (km, provincia, presupuesto, tu auto actual) queda <b>en tu navegador</b>, no en nuestros servidores.</li>
        <li>No vendemos autos, no cobramos comisiones y nadie paga por subir en el ranking.</li>
        <li>Si mostramos publicidad, va marcada como tal y nunca cambia el orden de las recomendaciones.</li>
      </ul>

      <h2>Qué guardamos y dónde</h2>
      <p>El sitio guarda en el almacenamiento local de tu navegador (<i>localStorage</i>) tu perfil del asesor, los pesos que elegiste, los modelos para comparar, tus cotizaciones, el checklist, el modo claro u oscuro, los filtros del catálogo, la fecha de tu última visita (para avisarte si un precio cambió) y tu elección sobre cookies. Nada de eso se envía a nosotros. Lo podés borrar cuando quieras desde la configuración del navegador o con el botón de abajo.</p>
      <p>Cuando compartís un resultado, el link lleva tu perfil codificado en la dirección (km, provincia, presupuesto, etc.) para que quien lo abra vea lo mismo. No incluye datos que te identifiquen.</p>

      <h2>Servicios de terceros</h2>
      <ul>
        <li><b>Alojamiento</b>: el sitio se sirve desde GitHub Pages y Hostinger, que registran datos técnicos de cada visita (dirección IP, navegador, fecha) por seguridad y operación.</li>
        <li><b>Cotización del dólar</b>: tu navegador consulta DolarAPI (dolarapi.com) para mostrar el valor del día.</li>
        <li><b>Google Analytics</b>: sólo si elegís "Aceptar" en el aviso de cookies. Usa cookies para contar visitas y saber qué secciones se usan; no lo usamos para identificarte. Con "Sólo necesarias" no se carga.</li>
        <li><b>Medición de visitas</b>: si está activa, usamos GoatCounter, que cuenta qué páginas se ven sin cookies, sin identificarte y sin seguirte entre sitios. Sirve para saber qué fichas interesan y si el sitio funciona.</li>
        <li><b>Fotos</b>: provienen de Wikimedia Commons y de InfoAuto; tu navegador las descarga de esos servidores.</li>
        <li><b>Publicidad (si está activa)</b>: usamos Google AdSense. Google y sus socios pueden usar cookies para mostrar anuncios según tus visitas a este y otros sitios. Podés desactivar la publicidad personalizada en <a href="https://adssettings.google.com" rel="noopener" target="_blank">la configuración de anuncios de Google</a> y ver cómo usa Google los datos en <a href="https://policies.google.com/technologies/partner-sites" rel="noopener" target="_blank">policies.google.com/technologies/partner-sites</a>. Si elegís "Sólo necesarias", pedimos anuncios no personalizados.</li>
      </ul>

      <h2>Tus cookies</h2>
      <p>Tu elección actual: <b id="estadoConsent">${consent === "todas" ? "aceptaste todas" : consent === "necesarias" ? "sólo las necesarias" : "todavía no elegiste"}</b>.</p>
      <p class="fila"><button class="boton chico" type="button" data-consent="todas">Aceptar todas</button><button class="boton chico secundario" type="button" data-consent="necesarias">Sólo necesarias</button><button class="boton chico secundario" type="button" id="borrarDatos">Borrar mis datos de este navegador</button></p>

      <h2>Tus derechos</h2>
      <p>Según la Ley 25.326 de Protección de Datos Personales podés pedir acceso, rectificación o supresión de tus datos. Como no guardamos datos personales en servidores propios, en la práctica alcanza con borrar los datos del navegador; para cualquier consulta escribinos a ${contacto}. La Agencia de Acceso a la Información Pública es el órgano de control de la ley y recibe denuncias y reclamos.</p>

      <h2>Sobre los números</h2>
      <p>Los precios, la patente, las tarifas, los consumos y la depreciación son estimaciones a partir de fuentes públicas e InfoAuto, y cambian seguido. Usalos como orden de magnitud para comparar y confirmalos con la concesionaria, la aseguradora y el organismo de tu provincia antes de decidir. cuálauto no es un asesor financiero ni legal, y no se responsabiliza por decisiones tomadas a partir de estas estimaciones.</p>
      <p>Las marcas y modelos mencionados pertenecen a sus dueños y se nombran sólo para identificarlos.</p>
    </article>`;
  app.querySelectorAll("[data-consent]").forEach(b => b.addEventListener("click", () => { fijarConsentimiento(b.dataset.consent); vistaPrivacidad(); }));
  app.querySelector("#borrarDatos").addEventListener("click", () => {
    try { Object.keys(localStorage).filter(k => k.startsWith("cualauto:")).forEach(k => localStorage.removeItem(k)); } catch { /* sin almacenamiento */ }
    location.hash = "#/"; location.reload();
  });
}

/* ---------- Consentimiento ---------- */
export function fijarConsentimiento(valor) {
  guardar("consent", valor);
  document.getElementById("avisoCookies")?.remove();
  cargarPublicidad();
  cargarAnalytics();
}
export function iniciarConsentimiento() {
  const v = leer("consent");
  if (v) { cargarPublicidad(); cargarAnalytics(); return; }
  const div = document.createElement("div");
  div.id = "avisoCookies"; div.className = "aviso-cookies"; div.setAttribute("role", "dialog"); div.setAttribute("aria-label", "Cookies");
  div.innerHTML = `<p>Guardamos tu perfil sólo en tu navegador. Con tu permiso usamos Google Analytics para saber qué páginas sirven, y si mostramos publicidad Google puede usar cookies para elegir los anuncios. <a href="#/privacidad">Más info</a></p>
    <div class="aviso-cookies-btn"><button class="boton chico secundario" type="button" data-c="necesarias">Sólo necesarias</button><button class="boton chico" type="button" data-c="todas">Aceptar</button></div>`;
  div.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) fijarConsentimiento(b.dataset.c); });
  document.body.appendChild(div);
}
// AdSense sólo se carga si está configurado (params.adsense.client) y después de que la persona eligió.
// Con "Sólo necesarias" pedimos anuncios no personalizados.
let publicidadCargada = false;
function cargarPublicidad() {
  const cliente = estado.params?.adsense?.client;
  const v = leer("consent");
  if (!cliente || !v || publicidadCargada) return;
  window.adsbygoogle = window.adsbygoogle || [];
  if (v !== "todas") window.adsbygoogle.requestNonPersonalizedAds = 1;
  const s = document.createElement("script");
  s.async = true; s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cliente)}`;
  document.head.appendChild(s);
  publicidadCargada = true;
}

// Google Analytics (etiqueta de Google). Sólo con "Aceptar": con "Sólo necesarias" no se carga nada.
// La app cambia de sección por "#", así que cada cambio se manda como una vista de página aparte.
let analyticsCargado = false;
export function cargarAnalytics() {
  const id = estado.params?.analitica?.google_tag;
  if (!id || leer("consent") !== "todas" || analyticsCargado) return;
  analyticsCargado = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  const s = document.createElement("script");
  s.async = true;
  s.src = (id.startsWith("GTM-") ? "https://www.googletagmanager.com/gtm.js?id=" : "https://www.googletagmanager.com/gtag/js?id=") + encodeURIComponent(id);
  document.head.appendChild(s);
  vistaAnalytics();
}
export function vistaAnalytics() {
  if (!analyticsCargado || !window.gtag) return;
  const ruta = "/" + (location.hash.replace(/^#\/?/, "").split("?")[0] || "");
  window.gtag("event", "page_view", { page_location: location.origin + ruta, page_path: ruta, page_title: document.title });
}
export function eventoAnalytics(nombre) { if (analyticsCargado && window.gtag) window.gtag("event", nombre); }
