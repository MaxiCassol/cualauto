// Asesor: el cuestionario en cuatro pasos y el disparo del cálculo.
import { app, estado, esc, n, guardar, kmAnio, PERFIL_DEFAULT, medirEvento } from "./base.js";
import { TECNOLOGIAS, CARACTERES, recomendarTecnologia, filtrar, rankear } from "/shared/recomendador.js";
import { pintarResultados } from "./resultados.js";

export const PASOS = [
  { id: 1, nombre: "Tu uso" },
  { id: 2, nombre: "Carga y patente" },
  { id: 3, nombre: "Presupuesto y gente" },
  { id: 4, nombre: "Cómo va con vos" }
];

function notaJurisdiccion(j) {
  if (!j) return "";
  const pct = (j.alicuota_anual * 100).toFixed(1).replace(".", ",");
  if (j.id === "caba") return `En CABA la patente ronda el ${pct} % anual del valor, pero híbridos y enchufables no pagan los dos primeros años y los eléctricos, ninguno de los cinco.`;
  return `En ${j.nombre} la patente ronda el ${pct} % anual del valor del auto${j.municipal ? " (la cobra cada municipio, así que varía según dónde vivas)" : ""}. Es un promedio: si conocés tu alícuota, cargala abajo.`;
}

export function vistaAsesor(opciones = {}) {
  const p = estado.perfil, P = estado.params;
  const tarifas = P.electricidad.tarifas.map(t => `<option value="${t.id}" ${p.tarifa_id === t.id ? "selected" : ""}>${esc(t.nombre)} · $ ${t.ars_kwh}/kWh</option>`).join("");
  const jurs = [...P.patente.jurisdicciones].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const jurActual = P.patente.jurisdicciones.find(j => j.id === p.jurisdiccion) || P.patente.jurisdicciones.find(j => j.id === P.patente.jurisdiccion_default);
  const jur = `<select name="jurisdiccion" id="jurisdiccion" class="select-jur">${jurs.map(j => `<option value="${j.id}" ${jurActual?.id === j.id ? "selected" : ""}>${esc(j.nombre)} · patente ~${(j.alicuota_anual * 100).toFixed(1).replace(".", ",")} % anual</option>`).join("")}</select>`;
  const opc = (name, valores, actual, etiquetas) => valores.map((v, i) => `<label><input type="radio" name="${name}" value="${v}" ${String(actual) === String(v) ? "checked" : ""}>${etiquetas[i]}</label>`).join("");
  const conResultados = !!estado.resultados && !opciones.editar;
  if (!conResultados) estado.paso = opciones.paso || 1;

  app.innerHTML = `
    <section class="asesor-cab" ${conResultados ? "hidden" : ""}>
      <h1>Contanos cómo lo vas a usar</h1>
      <p class="lead">Cuatro pasos cortos. Con eso armamos tu perfil: primero la tecnología que tiene sentido para vos, después el costo real a cinco años, y recién ahí los modelos. Nada de lo que cargues sale de tu navegador.</p>
    </section>

    <form id="form" class="asesor ${conResultados ? "plegado" : ""}" novalidate>
      <ol class="progreso" aria-label="Pasos">
        ${PASOS.map(s => `<li data-paso="${s.id}"><button type="button" data-ir-paso="${s.id}"><span class="num">${s.id}</span><span class="txt">${s.nombre}</span></button></li>`).join("")}
      </ol>

      <fieldset class="paso" data-paso="1">
        <legend>Tu uso</legend>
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
          <div class="rango"><input type="range" id="viajes" name="viajes_largos_km_anio" min="0" max="20000" step="500" value="${p.viajes_largos_km_anio}"><output for="viajes">${n(p.viajes_largos_km_anio)} km</output></div>
          <p class="ayuda">Un viaje a la costa ida y vuelta son unos 800 km.</p>
        </div>
        <p class="km-total">Eso da unos <b id="kmAnio">${n(kmAnio(p))}</b> km al año.</p>
      </fieldset>

      <fieldset class="paso" data-paso="2" hidden>
        <legend>Carga y patente</legend>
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
          <div class="fila-jur">${jur}</div>
          <p class="ayuda" id="ayudaJur">${notaJurisdiccion(jurActual)}</p>
          <details class="detalle-suave" ${p.alicuota_patente != null ? "open" : ""}><summary>Conozco mi alícuota de patente</summary>
            <div class="fila" style="margin-top:8px"><div><label for="alicuota" class="suave" style="font-size:14px">Porcentaje anual sobre el valor del auto</label>
            <input type="number" id="alicuota" name="alicuota_pct" min="0" max="10" step="0.1" placeholder="${(P.patente.jurisdicciones.find(j => j.id === p.jurisdiccion)?.alicuota_anual * 100 || 2).toFixed(1)}" value="${p.alicuota_patente != null ? (p.alicuota_patente * 100).toFixed(1) : ""}"></div>
            <p class="ayuda" style="align-self:end">Figura en la boleta como alícuota o se calcula dividiendo lo que pagás por año por el valor fiscal. Dejalo vacío para usar la de tu provincia.</p></div>
          </details>
        </div>
      </fieldset>

      <fieldset class="paso" data-paso="3" hidden>
        <legend>Presupuesto y gente</legend>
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
          <span class="titulo">¿Querés limitar la tecnología?</span>
          <div class="opciones"><label><input type="checkbox" name="tec_igual" value="1" ${!p.tecnologias?.length ? "checked" : ""}>Me da igual, comparen todas</label>${Object.entries(TECNOLOGIAS).map(([id, t]) => `<label><input type="checkbox" name="tecnologias" value="${id}" ${p.tecnologias?.includes(id) ? "checked" : ""}>${t.nombre}</label>`).join("")}</div>
          <p class="ayuda">Podés marcar una o varias; con "me da igual" entran todas y te decimos cuál conviene.</p>
        </div>
      </fieldset>

      <fieldset class="paso" data-paso="4" hidden>
        <legend>Cómo va con vos</legend>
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
      </fieldset>

      <div class="paso-nav">
        <button type="button" class="boton secundario" id="atras">Atrás</button>
        <span class="paso-de" id="pasoDe"></span>
        <button type="button" class="boton" id="siguiente">Siguiente</button>
        <button type="submit" class="boton" id="enviar" hidden>Ver qué me conviene</button>
      </div>
    </form>
    <div id="resultados"></div>`;

  const form = document.getElementById("form");
  mostrarPaso(estado.paso, false);

  form.addEventListener("input", (e) => {
    const t = e.target;
    if (t.type === "range") t.nextElementSibling.value = (t.name === "km_dia" ? t.value + " km" : n(t.value) + " km");
    if (t.name === "carga_casa") document.getElementById("cargaExtra").hidden = t.value !== "1";
    if (t.name === "condicion") document.getElementById("usadoExtra").hidden = t.value !== "usado";
    if (t.name === "uso") document.getElementById("usoSec").hidden = t.value === "indistinto";
    if (t.name === "jurisdiccion") {
      const j = P.patente.jurisdicciones.find(x => x.id === t.value);
      document.getElementById("alicuota").placeholder = ((j?.alicuota_anual || 0.02) * 100).toFixed(1);
      document.getElementById("ayudaJur").textContent = notaJurisdiccion(j);
    }
    if (t.name === "tec_igual" && t.checked) form.querySelectorAll('[name="tecnologias"]').forEach(c => { c.checked = false; });
    if (t.name === "tecnologias") { const alguna = form.querySelectorAll('[name="tecnologias"]:checked').length > 0; form.querySelector('[name="tec_igual"]').checked = !alguna; }
    if (t.name === "caracter") { const marcados = form.querySelectorAll('[name="caracter"]:checked'); if (marcados.length > 3) t.checked = false; }
    document.getElementById("kmAnio").textContent = n(kmAnio(leerPerfil(form)));
  });
  form.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "siguiente") mostrarPaso(estado.paso + 1);
    else if (b.id === "atras") mostrarPaso(estado.paso - 1);
    else if (b.dataset.irPaso) mostrarPaso(Number(b.dataset.irPaso));
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const perfil = leerPerfil(form);
    const momento = P.momentos.find(m => m.id === perfil.momento);
    if (momento) {
      perfil.plazas = Math.max(perfil.plazas, momento.plazas);
      if (perfil.momento !== estado.perfil.momento) estado.pesos = { ...Object.fromEntries(P.criterios.map(c => [c.id, c.peso])), ...momento.pesos };
    }
    estado.perfil = perfil; guardar("perfil", perfil); guardar("pesos", estado.pesos);
    form.classList.add("plegado"); document.querySelector(".asesor-cab").hidden = true;
    calcular({ animar: true, desplazar: true });
  });
  if (estado.resultados && !opciones.editar) calcular({ animar: opciones.animar, desplazar: false });
}

export function mostrarPaso(k, desplazar = true) {
  const form = document.getElementById("form"); if (!form) return;
  k = Math.min(PASOS.length, Math.max(1, k));
  estado.paso = k;
  form.querySelectorAll(".paso").forEach(f => { f.hidden = Number(f.dataset.paso) !== k; });
  form.querySelectorAll(".progreso li").forEach(li => {
    const i = Number(li.dataset.paso);
    li.classList.toggle("actual", i === k); li.classList.toggle("hecho", i < k);
  });
  form.querySelector("#atras").hidden = k === 1;
  form.querySelector("#siguiente").hidden = k === PASOS.length;
  form.querySelector("#enviar").hidden = k !== PASOS.length;
  form.querySelector("#pasoDe").textContent = `Paso ${k} de ${PASOS.length}`;
  if (desplazar && !form.classList.contains("plegado")) form.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function leerPerfil(form) {
  const d = new FormData(form);
  return {
    presupuesto_usd: Number(d.get("presupuesto_usd")) || 30000,
    km_dia: Number(d.get("km_dia")), dias_semana: Number(d.get("dias_semana")),
    viajes_largos_km_anio: Number(d.get("viajes_largos_km_anio")),
    carga_casa: d.get("carga_casa") === "1", solar: !!d.get("solar"), tarifa_id: d.get("tarifa_id"),
    jurisdiccion: d.get("jurisdiccion"), plazas: Number(d.get("plazas")), uso: d.get("uso"),
    alicuota_patente: d.get("alicuota_pct") !== "" && isFinite(Number(d.get("alicuota_pct"))) ? Number(d.get("alicuota_pct")) / 100 : undefined,
    uso_secundario: d.get("uso_secundario") === d.get("uso") ? "indistinto" : (d.get("uso_secundario") || "indistinto"),
    condicion: d.get("condicion"), anios_uso: Number(d.get("anios_uso")) || 2,
    tecnologias: d.getAll("tecnologias"),
    momento: d.get("momento") || "", imagen: Number(d.get("imagen")) || 2, tamano: Number(d.get("tamano")) || 0,
    caracter: d.getAll("caracter").slice(0, 3),
    auto_actual: estado.perfil.auto_actual || null
  };
}

export function calcular({ animar = false, desplazar = false } = {}) {
  if (animar) medirEvento("asesor-resultado");
  const { perfil, params, vehiculos, precios } = estado;
  if (!estado.pesos) estado.pesos = Object.fromEntries(params.criterios.map(c => [c.id, c.peso]));
  const tecnologias = recomendarTecnologia(perfil);
  const candidatos = filtrar(vehiculos, perfil, params, precios);
  const r = rankear(candidatos, perfil, params, estado.pesos, precios);
  estado.resultados = { tecnologias, ...r };
  pintarResultados({ animar });
  if (desplazar) requestAnimationFrame(() => document.getElementById("resultados").scrollIntoView({ behavior: "smooth", block: "start" }));
}

// Volver a mostrar el cuestionario para editar respuestas (desde la barra de resumen).
export function editarPerfil(paso = 1) {
  const form = document.getElementById("form");
  form.classList.remove("plegado");
  document.querySelector(".asesor-cab").hidden = false;
  mostrarPaso(paso);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export function reiniciarPerfil() {
  estado.perfil = { ...PERFIL_DEFAULT }; estado.pesos = null; estado.resultados = null;
  guardar("perfil", estado.perfil); guardar("pesos", null);
  vistaAsesor({ paso: 1 });
  window.scrollTo({ top: 0 });
}
