// Dibujos de la web: SVG propio, sin imágenes externas (el CSP sólo permite recursos locales).
// Los colores salen de clases CSS (.i-*) para que sigan el tema claro u oscuro.

/* ---------- Íconos de trazo (24×24) ---------- */
const ICONOS = {
  surtidor: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M6.5 8h5M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  hoja: '<path d="M5 19C5 11 10 5 20 4c0 10-5.5 15.5-14 15.5M5 19.5l8-8"/>',
  enchufe: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  rayo: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  dolar: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.3C14.3 8.5 13.3 8 12 8c-1.7 0-2.8.8-2.8 2s1.2 1.6 2.8 1.9 2.8.8 2.8 2-1.1 2.1-2.8 2.1c-1.4 0-2.5-.6-3-1.5M12 6v12"/>',
  etiqueta: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  grafico: '<path d="M3 21h18M6 17v-6M11 17V5M16 17v-9M21 17v-3"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
  auto: '<path d="M3 16v-3.5l2-5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5l2 5V16a1 1 0 0 1-1 1h-1M5 17H4a1 1 0 0 1-1-1M3.5 12h17M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'
};
export function icono(nombre, clase = "") {
  return `<svg class="ico ${clase}" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[nombre] || ""}</svg>`;
}
export const ICONO_TEC = { nafta: "surtidor", diesel: "surtidor", hev: "hoja", phev: "enchufe", bev: "rayo" };

/* ---------- Autos por carrocería (viewBox 320×140, frente a la derecha) ---------- */
const CARROCERIAS = {
  hatch: { cuerpo: "M24 108V76q0-14 12-18l24-8 36-26q6-4 14-4h80q10 0 16 6l30 28 40 8q20 4 20 22v24z",
    vidrios: "M66 52l32-24h46v24zM152 52V28h44q4 0 7 3l23 21z", ruedas: [80, 240], luz: 284 },
  sedan: { cuerpo: "M16 108V78q0-12 12-14l56-4 28-30q6-6 14-6h70q10 0 16 6l28 28 42 6q18 4 18 22v22z",
    vidrios: "M92 58l24-26h42v26zM166 58V32h34q5 0 8 3l22 23z", ruedas: [78, 246], luz: 288 },
  suv: { cuerpo: "M18 108V56q0-12 12-16l26-6 22-20q6-4 14-4h114q10 0 16 6l28 28 34 6q18 4 18 22v36z",
    vidrios: "M52 40l24-22h36v22zM120 40V18h50v22zM178 40V18h32q4 0 7 3l21 19z", ruedas: [82, 244], luz: 290, rieles: true },
  pickup: { cuerpo: "M14 108V62h128V24q0-8 8-10l56-2q10 0 16 6l30 30 36 6q16 4 16 22v32z",
    vidrios: "M152 48V22h52q5 0 8 3l24 23z", ruedas: [70, 250], luz: 292, caja: true },
  van: { cuerpo: "M16 108V20q0-12 12-12h182q12 0 20 10l40 38 20 4q14 4 14 20v28z",
    vidrios: "M28 44V20h68v24zM104 44V20h68v24zM180 44V20h32q6 0 10 5l22 19z", ruedas: [76, 248], luz: 292 }
};
export function tipoCarroceria(segmento = "") {
  const s = segmento.toLowerCase();
  if (s.includes("suv")) return "suv";
  if (s.includes("sedán") || s.includes("sedan")) return "sedan";
  if (s.includes("pickup")) return "pickup";
  if (s.includes("monovolumen") || s.includes("utilitario")) return "van";
  return "hatch";
}
// Un auto como grupo SVG. `clase` define el color (i-acento, i-nafta, i-hev…); `gira` anima las ruedas.
export function auto(tipo = "hatch", clase = "i-acento", { x = 0, y = 0, s = 1, gira = false } = {}) {
  const c = CARROCERIAS[tipo] || CARROCERIAS.hatch;
  const rueda = (cx) => `<g class="rueda${gira ? " i-gira" : ""}"><circle class="i-rueda" cx="${cx}" cy="108" r="21"/><circle class="i-llanta" cx="${cx}" cy="108" r="9"/><path class="i-rayo" d="M${cx} 101v14M${cx - 7} 108h14"/></g>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse class="i-sombra" cx="160" cy="130" rx="150" ry="8"/>
    ${c.rieles ? '<rect class="i-rueda" x="92" y="4" width="112" height="5" rx="2.5"/>' : ""}
    <path class="${clase}" d="${c.cuerpo}"/>
    ${c.caja ? '<rect class="i-oscuro" x="14" y="58" width="128" height="7" rx="3"/>' : ""}
    <path class="i-vidrio" d="${c.vidrios}"/>
    <path class="i-oscuro" d="M${c.ruedas[0] + 44} 66h${c.ruedas[1] - c.ruedas[0] - 88}" stroke-width="3" fill="none"/>
    <rect class="i-luz" x="${c.luz}" y="74" width="12" height="7" rx="3.5"/>
    <rect class="i-luz-tras" x="${tipo === "pickup" ? 12 : 16}" y="72" width="7" height="9" rx="3"/>
    ${rueda(c.ruedas[0])}${rueda(c.ruedas[1])}
  </g>`;
}
// Auto suelto para listas y fichas.
export function autoSvg(v, clase = "") {
  return `<svg class="auto-svg ${clase}" viewBox="-6 0 332 142" aria-hidden="true">${auto(tipoCarroceria(v.segmento), "i-" + v.tecnologia)}</svg>`;
}

/* ---------- Escenas del carrusel (360×220) ---------- */
const chispa = (x, y, s = 1, clase = "i-sol") => `<path class="${clase} i-titila" transform="translate(${x} ${y}) scale(${s})" d="M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z"/>`;
const ruta = (y = 180) => `<rect class="i-asfalto" x="-20" y="${y}" width="400" height="30" rx="15"/>
  <g class="i-avanza"><path class="i-linea" d="${Array.from({ length: 9 }, (_, i) => `M${i * 60 - 20} ${y + 15}h28`).join("")}"/></g>`;

export function escenaAsesor() {
  return `<svg viewBox="0 0 360 220">
    <circle class="i-sol" cx="300" cy="46" r="24"/>
    <g class="i-ciudad"><rect x="18" y="92" width="34" height="92" rx="4"/><rect x="58" y="62" width="40" height="122" rx="4"/><rect x="104" y="104" width="28" height="80" rx="4"/>
      <rect x="226" y="82" width="36" height="102" rx="4"/><rect x="268" y="110" width="30" height="74" rx="4"/><rect x="304" y="74" width="38" height="110" rx="4"/></g>
    ${ruta(178)}
    <g class="i-mov"><path d="M14 150h34M4 166h30M22 134h20"/></g>
    ${auto("suv", "i-acento", { x: 44, y: 54, s: 0.9, gira: true })}
    <g class="i-flota"><rect class="i-globo" x="206" y="10" width="70" height="50" rx="16"/><path class="i-globo" d="M226 58l-4 14 18-14z"/>
      <text class="i-signo" x="241" y="47" text-anchor="middle">?</text></g>
    ${chispa(190, 30, 0.8)}${chispa(330, 110, 0.6, "i-coral")}
  </svg>`;
}
export function escenaTecnologias() {
  const t = [["hatch", "nafta", "Nafta", 0, 0], ["sedan", "hev", "Híbrido", 180, 0], ["suv", "phev", "Enchufable", 0, 110], ["suv", "bev", "Eléctrico", 180, 110]];
  return `<svg viewBox="0 0 360 220">${t.map(([tipo, tec, n, x, y]) => `
    ${auto(tipo, "i-" + tec, { x: x + 12, y: y + 30, s: 0.48 })}
    <circle class="i-globo" cx="${x + 26}" cy="${y + 20}" r="15"/>
    <svg x="${x + 16}" y="${y + 10}" width="20" height="20" viewBox="0 0 24 24" class="ico t-${tec}">${ICONOS[ICONO_TEC[tec]]}</svg>
    <text class="i-etq" x="${x + 48}" y="${y + 25}">${n}</text>`).join("")}</svg>`;
}
export function escenaCostos(filas) {
  // filas: [{ tec, etiqueta, proporcion (0–1) }]
  return `<svg viewBox="0 0 360 220">
    ${filas.map((f, i) => `<text class="i-etq" x="0" y="${56 + i * 44}">${f.etiqueta}</text>
      <rect class="i-pista" x="96" y="${40 + i * 44}" width="230" height="24" rx="12"/>
      <rect class="i-${f.tec} i-crece" x="96" y="${40 + i * 44}" width="${Math.max(24, f.proporcion * 230).toFixed(1)}" height="24" rx="12"/>`).join("")}
    <g class="i-flota"><circle class="i-sol" cx="318" cy="22" r="17"/><circle class="i-sol-osc" cx="318" cy="22" r="11"/><text class="i-moneda" x="318" y="27" text-anchor="middle">$</text></g>
    <g class="i-flota lenta"><circle class="i-sol" cx="286" cy="12" r="11"/><text class="i-moneda chica" x="286" y="16" text-anchor="middle">$</text></g>
  </svg>`;
}
export function escenaCatalogo() {
  const fichas = [["pickup", "i-nafta"], ["sedan", "i-phev"], ["suv", "i-hev"]];
  return `<svg viewBox="0 0 360 220">
    ${fichas.map(([tipo, c], i) => `<g transform="translate(${20 + i * 20} ${14 + i * 24})">
      <rect class="i-tarjeta" width="250" height="122" rx="16"/>
      ${auto(tipo, c, { x: 12, y: 34, s: 0.42 })}
      <rect class="i-renglon" x="158" y="36" width="72" height="10" rx="5"/><rect class="i-renglon" x="158" y="56" width="50" height="10" rx="5"/>
      <rect class="i-acento" x="158" y="84" width="64" height="18" rx="9"/></g>`).join("")}
    <g class="i-flota"><circle class="i-globo" cx="300" cy="150" r="30"/><svg x="282" y="132" width="36" height="36" viewBox="0 0 24 24" class="ico t-acento">${ICONOS.lupa}</svg></g>
    ${chispa(330, 40, 0.7)}${chispa(12, 190, 0.5, "i-coral")}
  </svg>`;
}
export function escenaCierre() {
  return `<svg viewBox="0 0 360 150" aria-hidden="true">
    ${ruta(112)}
    <g class="i-mov"><path d="M20 90h40M10 104h30"/></g>
    ${auto("hatch", "i-acento", { x: 70, y: 0, s: 0.72, gira: true })}
    <g class="i-flota"><rect class="i-coral" x="286" y="20" width="4" height="92" rx="2"/><path class="i-coral" d="M290 22h40l-10 12 10 12h-40z"/></g>
    ${chispa(40, 30, 0.7)}${chispa(300, 124, 0.5, "i-sol")}
  </svg>`;
}
export function escenaComparar() {
  return `<svg viewBox="0 20 360 100" aria-hidden="true">
    ${auto("suv", "i-hev", { x: 0, y: 20, s: 0.5 })}
    ${auto("sedan", "i-phev", { x: 200, y: 20, s: 0.5 })}
    <circle class="i-sol" cx="180" cy="62" r="22"/><text class="i-vs" x="180" y="69" text-anchor="middle">VS</text>
  </svg>`;
}


/* ---------- Diagramas de cada tecnología: qué mueve al auto y de dónde sale la energía ---------- */
// Dibujo propio: el auto visto de costado y "en rayos X", con el frente a la izquierda. Adentro, tanque,
// motor a combustión, batería, motor eléctrico y toma de carga; las líneas animadas muestran por dónde va la energía.
const D = {
  // Carrocería tipo SUV/hatch con arcos de rueda y ventanas.
  carroceria: `<path class="dg-carroceria" d="M22 122V98q0-14 14-18l56-10q20-30 58-38l88-2q28 0 52 30l36 10q14 4 14 22v30q0 8-8 8h-31a29 29 0 0 0-58 0H111a29 29 0 0 0-58 0H30q-8 0-8-8z"/>
    <path class="dg-vidrio" d="M104 70q16-24 48-30l42-1v31zM202 39l34-1q20 1 42 28l1 4h-77z"/>
    <path class="dg-suelo" d="M12 158h336"/>`,
  rueda: (x) => `<g class="dg-rueda"><circle class="dg-cubierta" cx="${x}" cy="134" r="22"/><circle class="dg-llanta" cx="${x}" cy="134" r="12"/><circle class="dg-maza" cx="${x}" cy="134" r="4"/></g>`,
  tanque: (x, y) => `<g class="dg-tanque"><rect x="${x}" y="${y}" width="44" height="20" rx="6"/><path class="dg-icono" d="M${x + 22} ${y + 4}c-3 4-5 6.5-5 8.5a5 5 0 0 0 10 0c0-2-2-4.5-5-8.5z"/></g>`,
  motorC: (x, y) => `<g class="dg-motor-c"><rect x="${x}" y="${y}" width="52" height="21" rx="5"/><path class="dg-icono" d="M${x + 10} ${y + 7}h32M${x + 10} ${y + 11}h32M${x + 10} ${y + 15}h20"/></g>`,
  bateria: (x, y, ancho) => `<g class="dg-bateria"><rect x="${x}" y="${y}" width="${ancho}" height="16" rx="5"/><rect x="${x + ancho}" y="${y + 4}" width="4" height="8" rx="1.5"/><path class="dg-rayo" d="M${x + ancho / 2 + 2} ${y + 2.5}l-6 6.5h4l-2 4.5 6-6.5h-4z"/></g>`,
  motorE: (x, y) => `<g class="dg-motor-e"><circle cx="${x}" cy="${y}" r="12"/><circle class="dg-icono-f" cx="${x}" cy="${y}" r="4.5"/></g>`,
  // Toma de carga en el guardabarros trasero y cable con la ficha afuera del auto.
  enchufe: `<g class="dg-enchufe"><rect class="dg-toma" x="312" y="80" width="10" height="14" rx="3"/><path class="dg-cable" d="M322 87c16 0 22 18 19 41"/><rect x="334" y="128" width="14" height="13" rx="3"/><path class="dg-icono" d="M338 141v6M344 141v6"/></g>`,
  flujo: (d, clase) => `<path class="dg-flujo ${clase}" d="${d}"/>`
};
// Ruedas delantera (x 82) y trasera (x 272); los motores mandan fuerza a la maza delantera.
export function diagramaTecnologia(tec) {
  const ruedas = D.rueda(82) + D.rueda(272);
  let cuerpo = "";
  if (tec === "nafta" || tec === "diesel") {
    cuerpo = `${D.tanque(250, 78)}${D.motorC(36, 80)}
      ${D.flujo("M250 88H88", "f-comb")}${D.flujo("M62 101L78 128", "f-mec")}`;
  } else if (tec === "hev") {
    cuerpo = `${D.tanque(250, 78)}${D.motorC(36, 80)}${D.motorE(116, 96)}${D.bateria(178, 108, 46)}
      ${D.flujo("M250 82H88", "f-comb")}${D.flujo("M88 95H104", "f-elec f-carga")}${D.flujo("M178 116H130q-14 0-14-8", "f-elec f-ambos")}
      ${D.flujo("M58 101L76 127", "f-mec")}${D.flujo("M108 105L89 127", "f-mec")}`;
  } else if (tec === "phev") {
    cuerpo = `${D.tanque(250, 78)}${D.motorC(36, 80)}${D.motorE(116, 96)}${D.bateria(126, 110, 104)}${D.enchufe}
      ${D.flujo("M250 82H88", "f-comb")}${D.flujo("M88 95H104", "f-elec f-carga")}${D.flujo("M126 118h-10v-10", "f-elec f-ambos")}${D.flujo("M317 94q0 24-83 24", "f-elec")}
      ${D.flujo("M58 101L76 127", "f-mec")}${D.flujo("M108 105L89 127", "f-mec")}`;
  } else {
    cuerpo = `${D.motorE(64, 90)}${D.bateria(116, 110, 124)}${D.enchufe}
      ${D.flujo("M116 118H96q-18 0-24-18", "f-elec")}${D.flujo("M317 94q0 24-73 24", "f-elec")}
      ${D.flujo("M60 102L77 127", "f-mec")}`;
  }
  return `<svg class="diagrama t-${tec}" viewBox="0 0 360 166" aria-hidden="true">${D.carroceria}${cuerpo}${ruedas}</svg>`;
}
