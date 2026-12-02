// Resultados del asesor: barra de resumen, tecnología, costos, ranking y checklist.
import { estado, esc, n, usd, chip, nombre, leer, guardar, kmAnio, formatoArs, formatoUsd, imagenAuto, toggleComparar, urlCompartir, aviso } from "./base.js";
import { lecturaBrecha } from "/shared/recomendador.js";
import { calcular, editarPerfil, reiniciarPerfil } from "./asesor.js";

export function pintarResultados({ animar = false } = {}) {
  const { tecnologias, ranking, criterios, brecha } = estado.resultados;
  const P = estado.params, p = estado.perfil;
  const cont = document.getElementById("resultados");
  const jur = P.patente.jurisdicciones.find(j => j.id === p.jurisdiccion)?.nombre || "CABA";

  // Barra de resumen: qué respondiste, siempre a la vista.
  const resumen = `
    <div class="resumen" id="resumen">
      <div class="resumen-chips">
        <button type="button" data-editar="1">${p.km_dia} km/día · ${n(kmAnio(p))} km/año</button>
        <button type="button" data-editar="2">${p.carga_casa ? "carga en casa" : "sin carga en casa"} · ${esc(jur)}</button>
        <button type="button" data-editar="3">${formatoUsd(p.presupuesto_usd)} · ${p.condicion === "usado" ? `usado ${p.anios_uso} ${p.anios_uso === 1 ? "año" : "años"}` : "0 km"} · ${p.plazas >= 7 ? "6-7" : p.plazas} personas</button>
        ${p.momento ? `<button type="button" data-editar="4">${esc(P.momentos.find(m => m.id === p.momento)?.nombre || "")}</button>` : ""}
      </div>
      <div class="resumen-acciones">
        <button type="button" class="boton chico secundario" data-editar="1">Editar</button>
        <button type="button" class="boton chico" id="compartir">Compartir</button>
      </div>
    </div>`;

  if (!ranking.length) {
    cont.innerHTML = resumen + `<div class="vacio aparece">No encontramos modelos con esas condiciones. Probá subiendo el presupuesto, bajando las plazas o sin limitar la tecnología.</div>`;
    enlazarResumen(cont);
    return;
  }

  // 1. Tecnología
  const tecHtml = tecnologias.slice(0, 4).map((t, i) => `
    <div class="tec" style="--i:${i}">
      <div><div class="nombre">${esc(t.nombre)}</div><div class="barra"><i style="--w:${t.puntos * 10}%"></i></div><div class="pts">${t.puntos} / 10 para tu uso</div></div>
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
    const seg = (num, cls) => `<i class="${cls}" style="--w:${(num / max) * 100}%" title="${cls}"></i>`;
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
  const rankHtml = ranking.slice(0, 10).map((r, i) => {
    const v = r.vehiculo, c = r.costo;
    const enComp = estado.comparar.includes(v.id);
    return `<article class="rank" style="--i:${i}">
      <div class="n">${r.puesto}</div>
      <div>
        <a class="rank-img" href="#/modelo/${v.id}" tabindex="-1" aria-hidden="true">${imagenAuto(v, "mini")}</a>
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
  const cotHtml = top3.map(r => { const c = estado.cotizaciones[r.id] || {}; return `<tr>
      <td>${esc(nombre(r.vehiculo))}</td>
      <td><input inputmode="numeric" data-cot="${r.id}" data-campo="contado" value="${esc(c.contado || "")}" placeholder="$"></td>
      <td><input inputmode="numeric" data-cot="${r.id}" data-campo="financiado" value="${esc(c.financiado || "")}" placeholder="cuota × meses"></td>
      <td><input data-cot="${r.id}" data-campo="entrega" value="${esc(c.entrega || "")}" placeholder="días"></td>
      <td><input data-cot="${r.id}" data-campo="notas" value="${esc(c.notas || "")}" placeholder="bonificación, garantía, sensación"></td>
    </tr>`; }).join("");

  cont.className = animar ? "animar" : "quieto";
  cont.innerHTML = resumen + `
    <section class="bloque etapa" style="--e:0">
      <h2>1. Qué tecnología tiene sentido para vos</h2>
      <p class="suave">Con ${n(kmAnio(p))} km al año, ${p.carga_casa ? "carga en casa" : "sin carga en casa"} y patente en ${esc(jur)}.</p>
      <div class="tarjeta">${tecHtml}</div>
    </section>

    <section class="bloque etapa" style="--e:1">
      <h2>2. Cuánto cuesta tenerlo cinco años</h2>
      <p class="suave">Misma movilidad, distinta tecnología. Tomamos el modelo mejor puntuado de cada una entre las opciones que entran en tu presupuesto. Valores de hoy, sin inflación, para poder comparar.</p>
      <div class="tarjeta">
        <div class="costos-tec">${costosHtml}</div>
        <div class="leyenda"><span><i class="c-energia"></i>Energía o combustible</span><span><i class="c-patente"></i>Patente</span>${estado.incluirTodo ? `<span><i class="c-seguro"></i>Seguro</span><span><i class="c-mant"></i>Mantenimiento</span><span><i class="c-dep"></i>Depreciación</span>` : ""}</div>
        <div class="opciones" style="margin-top:14px"><label><input type="checkbox" id="incluirTodo" ${estado.incluirTodo ? "checked" : ""}>Sumar seguro, mantenimiento y pérdida de valor</label></div>
      </div>
    </section>

    <section class="bloque etapa" style="--e:2">
      <h2>3. Los modelos, ordenados con tus prioridades</h2>
      <p class="suave">Pesos sugeridos. Movelos: el orden cambia en el momento.</p>
      <div class="tarjeta">
        <div class="pesos" id="pesos">${pesosHtml}</div>
        <p class="suma ${suma === 100 ? "" : "mal"}" id="sumaPesos">Suman ${suma}${suma === 100 ? "" : " (normalizamos a 100 igual)"}</p>
      </div>
      <p style="margin-top:22px"><b>${esc(lecturaBrecha(ranking))}</b> <span class="suave">Entre el primero y el último de la lista hay ${brecha.toFixed(2)} puntos.</span></p>
      ${franja}
      <div class="ranking">${rankHtml}</div>
      ${ranking.length > 10 ? `<p class="suave">Hay ${ranking.length - 10} modelos más que entran en tu presupuesto. Los ves en el <a href="#/catalogo">catálogo</a>.</p>` : ""}
    </section>

    <section class="bloque etapa" style="--e:3">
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
      <p class="suave" style="margin-top:18px"><button type="button" class="enlace" id="reiniciar">Empezar de nuevo con otro perfil</button></p>
    </section>`;

  // Las barras arrancan en cero y crecen hasta su ancho en el siguiente cuadro: una sola secuencia, no efectos sueltos.
  requestAnimationFrame(() => requestAnimationFrame(() => cont.classList.add("lista")));

  enlazarResumen(cont);
  cont.querySelector("#incluirTodo").addEventListener("change", (e) => { estado.incluirTodo = e.target.checked; const y = window.scrollY; pintarResultados(); window.scrollTo({ top: y }); });
  cont.querySelector("#pesos").addEventListener("input", (e) => {
    const t = e.target; if (t.type !== "range") return;
    t.nextElementSibling.value = t.value;
    estado.pesos[t.name.replace("peso-", "")] = Number(t.value);
    guardar("pesos", estado.pesos);
    clearTimeout(pintarResultados._t);
    pintarResultados._t = setTimeout(() => { const y = window.scrollY; calcular(); window.scrollTo({ top: y }); }, 250);
  });
  cont.querySelectorAll("[data-comparar]").forEach(b => b.addEventListener("click", () => {
    toggleComparar(b.dataset.comparar);
    cont.querySelectorAll("[data-comparar]").forEach(x => { x.textContent = estado.comparar.includes(x.dataset.comparar) ? "Quitar de comparar" : "Comparar"; });
  }));
  cont.querySelectorAll("[data-cot]").forEach(i => i.addEventListener("input", () => {
    const c = estado.cotizaciones[i.dataset.cot] || (estado.cotizaciones[i.dataset.cot] = {});
    c[i.dataset.campo] = i.value; guardar("cotizaciones", estado.cotizaciones);
  }));
  cont.querySelectorAll("[data-check]").forEach(c => c.addEventListener("change", () => { const s = leer("check") || {}; s[c.dataset.check] = c.checked; guardar("check", s); }));
  cont.querySelector("#reiniciar").addEventListener("click", reiniciarPerfil);
}

function enlazarResumen(cont) {
  cont.querySelectorAll("[data-editar]").forEach(b => b.addEventListener("click", () => editarPerfil(Number(b.dataset.editar))));
  cont.querySelector("#compartir")?.addEventListener("click", compartir);
}

export async function compartir() {
  const url = urlCompartir();
  const top = estado.resultados?.ranking?.slice(0, 3).map((r, i) => `${i + 1}. ${nombre(r.vehiculo)}`).join(", ");
  const texto = top ? `Mi ranking en cuálauto: ${top}.` : "Mi perfil en cuálauto";
  try {
    if (navigator.share) { await navigator.share({ title: "cuálauto", text: texto, url }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); aviso("Link copiado. Quien lo abra ve tu mismo ranking."); }
  catch { prompt("Copiá este link:", url); }
}
