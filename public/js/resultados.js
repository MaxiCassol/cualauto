// Resultados del asesor: barra de resumen, tecnología, costos, ranking y checklist.
import { estado, esc, n, usd, chip, nombre, leer, guardar, kmAnio, formatoArs, formatoUsd, imagenAuto, toggleComparar, urlCompartir, aviso, textoActualizacion, variacionDesdeVisita, fechaCorta, htmlDonar, enlazarDonar, medirEvento } from "./base.js";
import { lecturaBrecha, filtrar } from "/shared/recomendador.js";
import { calcularCosto, precioArs, curvaDepreciacion } from "/shared/costos.js";
import { mesesRecupero, valorPermuta } from "/shared/financiacion.js";
import { calcular, editarPerfil, reiniciarPerfil } from "./asesor.js";

// Órdenes alternativos para la lista: la recomendación sigue siendo la nota, pero se puede mirar por lo que a cada uno le importa.
const ordDesc = (f) => (a, b) => (f(b) ?? -1) - (f(a) ?? -1);
const ordAsc = (f) => (a, b) => (f(a) ?? 1e18) - (f(b) ?? 1e18);
const ORDENES = {
  puntaje: { nombre: "Recomendación (tu nota)", cmp: ordDesc(r => r.puntaje), fmt: r => r.puntaje.toFixed(2) },
  precio: { nombre: "Precio, de menor a mayor", cmp: ordAsc(r => r.costo.precio.ars), fmt: r => formatoUsd(usd(r.costo.precio.ars)) },
  costo: { nombre: "Costo de uso a 5 años", cmp: ordAsc(r => r.costo.totales.costo_uso), fmt: r => formatoArs(r.costo.totales.costo_uso) },
  mes: { nombre: "Todo incluido por mes", cmp: ordAsc(r => r.costo.totales.por_mes), fmt: r => formatoArs(r.costo.totales.por_mes) + "/mes" },
  baul: { nombre: "Baúl más grande", cmp: ordDesc(r => r.vehiculo.baul_l), fmt: r => r.vehiculo.baul_l ? r.vehiculo.baul_l + " L" : "s/d" },
  potencia: { nombre: "Más potencia", cmp: ordDesc(r => r.vehiculo.potencia_cv), fmt: r => r.vehiculo.potencia_cv ? r.vehiculo.potencia_cv + " CV" : "s/d" },
  autonomia: { nombre: "Más autonomía total", cmp: ordDesc(r => r.vehiculo.consumo?.autonomia_total_km), fmt: r => r.vehiculo.consumo?.autonomia_total_km ? r.vehiculo.consumo.autonomia_total_km + " km" : "s/d" },
  electrica: { nombre: "Más autonomía eléctrica", cmp: ordDesc(r => r.vehiculo.consumo?.autonomia_electrica_km), fmt: r => r.vehiculo.consumo?.autonomia_electrica_km ? r.vehiculo.consumo.autonomia_electrica_km + " km" : "sin modo eléctrico" },
  eficiencia: { nombre: "Eficiencia (costo por km)", cmp: ordDesc(r => r.puntajes.eficiencia), fmt: r => r.puntajes.eficiencia.toFixed(1) + " / 10" },
  seguridad: { nombre: "Seguridad (Latin NCAP)", cmp: ordDesc(r => r.vehiculo.seguridad_ncap), fmt: r => r.vehiculo.seguridad_ncap != null ? r.vehiculo.seguridad_ncap + " ★" : "sin ensayo" },
  equipamiento: { nombre: "Equipamiento", cmp: ordDesc(r => r.puntajes.equipamiento), fmt: r => r.puntajes.equipamiento.toFixed(1) + " / 10" },
  respaldo: { nombre: "Marca y respaldo", cmp: ordDesc(r => r.puntajes.respaldo), fmt: r => r.puntajes.respaldo.toFixed(1) + " / 10" },
  plazas: { nombre: "Más plazas", cmp: ordDesc(r => r.vehiculo.plazas), fmt: r => r.vehiculo.plazas + " plazas" }
};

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
        <button type="button" class="boton chico secundario" id="pdf" title="Guardar o imprimir el resultado">PDF</button>
        <button type="button" class="boton chico" id="compartir">Compartir</button>
      </div>
    </div>`;

  if (!ranking.length) {
    const salidas = sugerenciasVacio(p);
    cont.innerHTML = resumen + `<div class="vacio aparece">
      <p><b>Con esas condiciones no queda ningún modelo.</b> Lo que más cerca te deja de tener opciones:</p>
      <div class="fila salidas">${salidas.map((x, i) => `<button type="button" class="boton ${i ? "secundario" : ""}" data-salida="${i}">${esc(x.etiqueta)}</button>`).join("")}</div>
    </div>`;
    enlazarResumen(cont);
    cont.querySelectorAll("[data-salida]").forEach(b => b.addEventListener("click", () => {
      Object.assign(estado.perfil, salidas[Number(b.dataset.salida)].cambios);
      guardar("perfil", estado.perfil); calcular({ animar: true });
    }));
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
    // En cuántos meses el ahorro de uso paga la diferencia de precio frente al naftero de referencia.
    let recupero = "";
    if (ref && ref.vehiculo.id !== v.id) {
      const m = mesesRecupero({ precioA: ref.costo.precio.ars, costoUsoAnualA: ref.costo.totales.costo_uso / 5, precioB: porTec[t].costo.precio.ars, costoUsoAnualB: c.costo_uso / 5 });
      const dif = porTec[t].costo.precio.ars - ref.costo.precio.ars;
      if (m === 0) recupero = `Cuesta ${formatoUsd(usd(-dif))} menos que el ${esc(nombre(ref.vehiculo))} y además gasta menos.`;
      else if (m == null) recupero = `No ahorra en el uso frente al ${esc(nombre(ref.vehiculo))}.`;
      else if (m <= 60) recupero = `Cuesta ${formatoUsd(usd(dif))} más que el ${esc(nombre(ref.vehiculo))}: la diferencia se recupera en <b>${m} meses</b> con lo que ahorrás por mes.`;
      else recupero = `Cuesta ${formatoUsd(usd(dif))} más que el ${esc(nombre(ref.vehiculo))}: con tu uso, la diferencia tardaría ${Math.round(m / 12)} años en recuperarse.`;
    }
    return `<div class="costo-fila" data-tec="${t}">
      <div>${chip(t)} <span class="modelo">${esc(nombre(v))}</span></div>
      <div class="barra">${seg(c.energia, "c-energia")}${seg(c.patente, "c-patente")}${estado.incluirTodo ? seg(c.seguro, "c-seguro") + seg(c.mantenimiento, "c-mant") + seg(c.depreciacion, "c-dep") : ""}</div>
      <div class="monto">${formatoArs(c[clave])}${ahorro != null ? `<small class="suave"> ${ahorro >= 0 ? "−" : "+"}${Math.abs(ahorro)} %</small>` : ""}</div>
      ${recupero ? `<p class="recupero">${recupero}</p>` : ""}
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
  const primero = ranking[0];
  const sumaPesos = criterios.reduce((a, c) => a + c.peso, 0) || 1;
  const ordenKey = ORDENES[estado.orden] ? estado.orden : "puntaje";
  const lista = ordenKey === "puntaje" ? ranking.slice(0, 10) : [...ranking].sort(ORDENES[ordenKey].cmp).slice(0, 10);
  const selOrden = `<label class="ordenar">Ordenar por <select id="ordenar">${Object.entries(ORDENES).map(([k, o]) => `<option value="${k}" ${k === ordenKey ? "selected" : ""}>${o.nombre}</option>`).join("")}</select></label>`;
  const rankHtml = lista.map((r, idx) => {
    const i = r.puesto - 1;
    const v = r.vehiculo, c = r.costo;
    const enComp = estado.comparar.includes(v.id);
    const variacion = variacionDesdeVisita(v.id, c.precio.ars);
    // Desglose frente al primero: en qué criterios gana, en cuáles pierde y cuánto pesa cada uno en la nota final.
    const desglose = criterios.filter(x => x.peso > 0).map(x => {
      const mio = r.puntajes[x.id], top = primero.puntajes[x.id], dif = (mio - top) * x.peso / sumaPesos;
      return `<div class="desg-fila"><span class="desg-nom">${esc(x.nombre)} <small>${x.peso} %</small></span>
        <span class="desg-barras"><i class="b-top" style="--w:${top * 10}%"></i><i class="b-mio" style="--w:${mio * 10}%"></i></span>
        <span class="desg-val">${mio.toFixed(1)}${i ? ` <small class="${dif > 0.005 ? "bien" : dif < -0.005 ? "regular" : "suave"}">${dif > 0.005 ? "+" : ""}${dif.toFixed(2)}</small>` : ""}</span></div>`;
    }).join("");
    const resumenDesg = i === 0 ? "Es el que mejor suma con tus pesos. Las barras muestran su nota en cada criterio." : (() => {
      const difs = criterios.filter(x => x.peso > 0).map(x => ({ x, d: (r.puntajes[x.id] - primero.puntajes[x.id]) * x.peso / sumaPesos })).sort((a, b) => a.d - b.d);
      const pierde = difs.filter(d => d.d < -0.05).slice(0, 2).map(d => d.x.nombre.toLowerCase()), gana = difs.filter(d => d.d > 0.05).slice(-2).map(d => d.x.nombre.toLowerCase());
      return `Queda ${r.diferencia_con_primero.toFixed(2)} puntos abajo del ${esc(nombre(primero.vehiculo))}${pierde.length ? `, sobre todo por ${pierde.join(" y ")}` : ""}${gana.length ? `; le gana en ${gana.join(" y ")}` : ""}.`;
    })();
    return `<article class="rank" style="--i:${idx}" data-id="${v.id}">
      <div class="n">${ordenKey === "puntaje" ? r.puesto : idx + 1}${ordenKey !== "puntaje" ? `<small title="Puesto en la recomendación">#${r.puesto}</small>` : ""}</div>
      <div>
        <a class="rank-img" href="#/modelo/${v.id}" tabindex="-1" aria-hidden="true">${imagenAuto(v, "mini")}</a>
        <div class="cab"><h3><a href="#/modelo/${v.id}">${esc(nombre(v))}</a></h3><span class="suave">${esc(v.version)}</span> ${chip(v.tecnologia)} <span class="puntaje" style="margin-left:auto" data-v="${r.puntaje}">${r.puntaje.toFixed(2)}</span></div>
        ${ordenKey !== "puntaje" ? `<p class="dato-orden">${ORDENES[ordenKey].nombre}: <b>${ORDENES[ordenKey].fmt(r)}</b></p>` : ""}
        <div class="datos">
          <span>${c.precio.fuente === "infoauto" ? "Lista" : "Precio ref."} <b>${formatoUsd(usd(c.precio.ars))}</b> · <b>${formatoArs(c.precio.ars)}</b></span>
          <span>Costo de uso 5 años <b>${formatoArs(c.totales.costo_uso)}</b></span>
          <span>Todo incluido <b class="por-mes" data-v="${c.totales.por_mes}">${formatoArs(c.totales.por_mes)}</b>/mes</span>
          ${v.seguridad_ncap != null ? `<span>Latin NCAP <b>${v.seguridad_ncap} ★</b></span>` : ""}
          ${p.condicion === "usado" ? `<span>Modelo ${c.precio.anio}</span>` : ""}
          ${variacion ? `<span class="var ${variacion.pct > 0 ? "sube" : "baja"}">${variacion.pct > 0 ? "↑" : "↓"} ${Math.abs(variacion.pct)} % desde tu visita del ${fechaCorta(variacion.fecha)}</span>` : ""}
        </div>
        ${r.va_con_vos?.length ? `<p class="vavos">Va con vos: ${esc(r.va_con_vos.join(" · "))}.</p>` : ""}
        <div class="pc"><ul>${v.pros.map(x => `<li>${esc(x)}</li>`).join("")}</ul><ul class="ojo">${v.contras.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <details class="desglose"><summary>¿Por qué está ${i === 0 ? "primero" : "acá"}?</summary>
          <p class="suave" style="font-size:14px;margin:8px 0 10px">${resumenDesg}</p>
          <div class="desg">${desglose}</div>
          ${i ? `<p class="desg-ley"><span class="sw sw-top"></span> ${esc(nombre(primero.vehiculo))} &nbsp; <span class="sw sw-mio"></span> ${esc(nombre(v))} &nbsp; · el número chico es cuánto suma o resta ese criterio en la nota final</p>` : ""}
        </details>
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

  // Cifras y barras anteriores, para que el cambio al mover un peso se vea como transición y no como salto.
  const previos = { cifras: {}, barras: {} };
  cont.querySelectorAll(".rank[data-id]").forEach(el => { previos.cifras[el.dataset.id] = { puntaje: Number(el.querySelector(".puntaje")?.dataset.v), mes: Number(el.querySelector(".por-mes")?.dataset.v) }; });
  cont.querySelectorAll(".costo-fila[data-tec] .barra i").forEach(el => { previos.barras[el.closest(".costo-fila").dataset.tec + "|" + el.className] = el.style.getPropertyValue("--w"); });

  cont.className = animar ? "animar" : "quieto";
  cont.innerHTML = resumen + `
    <section class="bloque etapa" style="--e:0">
      <h2>1. Qué tecnología tiene sentido para vos</h2>
      <p class="suave">Con ${n(kmAnio(p))} km al año, ${p.carga_casa ? "carga en casa" : "sin carga en casa"} y patente en ${esc(jur)}.</p>
      <div class="tarjeta">${tecHtml}</div>
    </section>

    <section class="bloque etapa" style="--e:1">
      <h2>2. Cuánto cuesta tenerlo cinco años</h2>
      <p class="suave">Misma movilidad, distinta tecnología. Tomamos el modelo mejor puntuado de cada una entre las opciones que entran en tu presupuesto. Valores de hoy, sin inflación, para poder comparar. <span class="actualizado">${esc(textoActualizacion())}</span></p>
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
      <div class="ranking-cab">${selOrden}<span class="suave">${ordenKey === "puntaje" ? "El número es el puesto con tus pesos." : "Los 10 mejores en ese dato entre todos los que entran en tu presupuesto; el # chico es su puesto en la recomendación."}</span></div>
      <div class="ranking">${rankHtml}</div>
      ${ranking.length > 10 ? `<p class="suave">Hay ${ranking.length - 10} modelos más que entran en tu presupuesto. Los ves en el <a href="#/catalogo">catálogo</a>.</p>` : ""}
    </section>

    <section class="bloque etapa" style="--e:3" id="permuta">
      <h2>4. ¿Y tu auto actual?</h2>
      <p class="suave">Si tenés un auto hoy, estimamos cuánto vale como parte de pago y cuánto cambia tu gasto mensual al cambiarlo.</p>
      ${htmlPermuta(ranking)}
    </section>

    <section class="bloque etapa" style="--e:4">
      <h2>5. Lo que la web no puede decidir por vos</h2>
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
      ${htmlDonar()}
      <p class="suave" style="margin-top:18px"><button type="button" class="enlace" id="reiniciar">Empezar de nuevo con otro perfil</button></p>
    </section>`;

  // Las barras arrancan en cero y crecen hasta su ancho en el siguiente cuadro: una sola secuencia, no efectos sueltos.
  requestAnimationFrame(() => requestAnimationFrame(() => cont.classList.add("lista")));
  if (!animar) transicionar(cont, previos);

  enlazarResumen(cont);
  enlazarPermuta(cont);
  cont.querySelector("#ordenar")?.addEventListener("change", (e) => { estado.orden = e.target.value; const y = window.scrollY; pintarResultados(); window.scrollTo({ top: y }); });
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
  enlazarDonar(cont);
}

// Qué cambio mínimo haría aparecer al menos cinco modelos: primero un solo ajuste, después combinaciones.
function sugerenciasVacio(p) {
  const { vehiculos, params, precios } = estado;
  const cuenta = (perfil) => filtrar(vehiculos, perfil, params, precios).length;
  const relaj = [];
  if (p.tecnologias?.length) relaj.push({ etq: "comparar todas las tecnologías", cambios: { tecnologias: [] } });
  if (p.plazas > 2) relaj.push({ etq: "no exigir tantas plazas", cambios: { plazas: 2 } });
  if (p.uso !== "indistinto") relaj.push({ etq: "no limitar el uso principal", cambios: { uso: "indistinto" } });
  if (p.condicion === "0km") relaj.push({ etq: "mirar usados de 2 años", cambios: { condicion: "usado", anios_uso: 2 } });
  const subconjuntos = [[]];
  for (let k = 1; k <= relaj.length; k++) for (let i = 0; i < relaj.length; i++) for (let j = i + 1; j <= relaj.length; j++) {
    const c = relaj.slice(i, j); if (c.length === k) subconjuntos.push(c);
  }
  const vistos = new Set(), salidas = [];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const lista = (xs) => xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1];
  for (const sub of subconjuntos) {
    const cambios = Object.assign({}, ...sub.map(x => x.cambios));
    const base = { ...p, ...cambios };
    let etiqueta = null;
    if (sub.length && cuenta(base) >= 5) etiqueta = cap(lista(sub.map(x => x.etq)));
    else {
      for (let b = p.presupuesto_usd + 1000; b <= 150000; b += 1000) {
        if (cuenta({ ...base, presupuesto_usd: b }) >= 5) { cambios.presupuesto_usd = b; etiqueta = `Subir el presupuesto a ${formatoUsd(b)}` + (sub.length ? ", " + lista(sub.map(x => x.etq)) : ""); break; }
      }
    }
    if (etiqueta && !vistos.has(etiqueta)) { vistos.add(etiqueta); salidas.push({ etiqueta, cambios }); }
    if (salidas.length >= 3) break;
  }
  return salidas;
}

/* ---------- Tu auto actual: valor de permuta y diferencia mensual ---------- */
// Usados de InfoAuto (data/usados.json): marca → modelo → { v: versión de referencia, a: { año: miles de pesos } }.
// Se baja una sola vez y sólo cuando hace falta; si no está, el formulario usa los modelos del catálogo.
let cargaUsados = null;
function usadosIA() {
  if (estado.usados !== undefined) return Promise.resolve(estado.usados);
  return cargaUsados ??= fetch("data/usados.json").then(r => r.ok ? r.json() : null).catch(() => null).then(u => (estado.usados = u?.marcas ? u : null));
}
const opcionesAnios = (anios, actual) => anios.map(y => `<option ${Number(actual) === Number(y) ? "selected" : ""}>${y}</option>`).join("");

function valorUsadoIA(a, P) {
  const g = estado.usados?.marcas?.[a.marca]?.[a.grupo];
  const miles = g?.a?.[a.anio];
  if (!miles) return null;
  const anios = Math.max(0, new Date().getFullYear() - Number(a.anio));
  const excedente = (Number(a.km) || 0) - 15000 * Math.max(1, anios);
  const ajuste = Math.max(-0.25, Math.min(0.1, -0.02 * excedente / 10000));
  const particular = Math.round(miles * 1000 * (1 + ajuste));
  return { particular, agencia: Math.round(particular * 0.87), ajuste_km: Math.round(ajuste * 100), version: g.v, anios };
}

function htmlPermuta(ranking) {
  const a = estado.perfil.auto_actual || {};
  const anioHoy = new Date().getFullYear();
  const U = estado.usados?.marcas;
  let campos;
  if (U) {
    // Todas las marcas y modelos de InfoAuto.
    const marcas = Object.keys(U).sort((x, y) => x.localeCompare(y, "es"));
    const grupos = a.marca && U[a.marca] ? Object.keys(U[a.marca]) : [];
    const anios = a.marca && a.grupo && U[a.marca]?.[a.grupo] ? Object.keys(U[a.marca][a.grupo].a).sort((x, y) => y - x) : [];
    campos = `
        <div><label class="suave" for="pa-marca">Marca</label><select id="pa-marca" name="marca"><option value="">Elegí la marca</option>${marcas.map(m => `<option ${a.marca === m ? "selected" : ""}>${esc(m)}</option>`).join("")}<option value="otra" ${a.valor_usd ? "selected" : ""}>Otra / no la encuentro</option></select></div>
        <div><label class="suave" for="pa-grupo">Modelo</label><select id="pa-grupo" name="grupo" ${grupos.length ? "" : "disabled"}><option value="">${grupos.length ? "Elegí el modelo" : "Primero la marca"}</option>${grupos.map(g => `<option ${a.grupo === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select></div>
        <div><label class="suave" for="pa-anio">Año</label><select id="pa-anio" name="anio" ${anios.length ? "" : "disabled"}>${anios.length ? opcionesAnios(anios, a.anio) : `<option value="">—</option>`}</select></div>`;
  } else {
    const marcas = [...new Set(estado.vehiculos.map(v => v.marca))].sort();
    const opciones = marcas.map(m => `<optgroup label="${esc(m)}">${estado.vehiculos.filter(v => v.marca === m).map(v => `<option value="${v.id}" ${a.id === v.id ? "selected" : ""}>${esc(v.modelo)} ${esc(v.version)}</option>`).join("")}</optgroup>`).join("");
    campos = `
        <div><label class="suave" for="pa-id">Modelo</label><select id="pa-id" name="id"><option value="">No tengo auto / no está en la lista</option>${opciones}</select></div>
        <div><label class="suave" for="pa-anio">Año</label><select id="pa-anio" name="anio">${opcionesAnios(Array.from({ length: 16 }, (_, i) => anioHoy - i), a.anio || anioHoy - 4)}</select></div>`;
  }
  const manualVisible = U ? a.valor_usd || a.marca === "otra" : !a.id;
  const form = `
    <form class="tarjeta permuta-form" id="formPermuta">
      <div class="fila">${campos}
        <div><label class="suave" for="pa-km">Kilómetros</label><input id="pa-km" name="km" type="number" inputmode="numeric" min="0" step="1000" value="${a.km ?? 60000}"></div>
        <div id="pa-manual" ${manualVisible ? "" : "hidden"}><label class="suave" for="pa-valor">Lo que creés que vale (USD)</label><input id="pa-valor" name="valor_usd" type="number" inputmode="numeric" min="0" step="500" value="${a.valor_usd ?? ""}" placeholder="opcional"></div>
      </div>
      <div class="fila" style="margin-top:10px"><button class="boton chico" type="submit">Calcular</button>${a.id || a.grupo || a.valor_usd ? `<button class="boton chico secundario" type="button" id="pa-quitar">Quitar</button>` : ""}
        ${U ? `<span class="suave" style="font-size:13px;align-self:center">Valores de usados de InfoAuto, ${Object.values(U).reduce((n, m) => n + Object.keys(m).length, 0).toLocaleString("es-AR")} modelos.</span>` : ""}</div>
    </form>`;
  if (!a.id && !a.grupo && !a.valor_usd) return form;

  const P = estado.params, perfil = estado.perfil;
  let valorUsd, valorArs, costoActualMes = null, nombreActual, detalle = "";
  // Si el auto actual también está en nuestro catálogo, podemos calcular cuánto te cuesta tenerlo por mes.
  const enCatalogo = a.id ? estado.vehiculos.find(x => x.id === a.id)
    : a.grupo ? estado.vehiculos.find(v => norm2(v.infoauto?.marca || v.marca) === norm2(a.marca) && norm2(v.infoauto?.grupo || v.modelo) === norm2(a.grupo)) : null;
  const costoMes = (v, anios) => calcularCosto(v, { ...perfil, condicion: "usado", anios_uso: Math.min(4, Math.max(1, anios)) }, P, estado.precios).totales.por_mes;
  if (a.grupo && estado.usados) {
    const val = valorUsadoIA(a, P);
    if (!val) return form + `<p class="suave">No tenemos precio de ${esc(a.grupo)} ${esc(a.anio)} en InfoAuto. Probá con otro año o cargá el valor a mano.</p>`;
    valorArs = val.particular; valorUsd = usd(val.particular); nombreActual = `${a.marca} ${a.grupo} ${a.anio}`;
    if (enCatalogo) costoActualMes = costoMes(enCatalogo, val.anios);
    detalle = `Un <b>${esc(nombreActual)}</b> vale unos <b>${formatoUsd(valorUsd)}</b> (${formatoArs(valorArs)}) entre particulares según InfoAuto; una concesionaria lo toma alrededor de <b>${formatoUsd(usd(val.agencia))}</b>.${val.ajuste_km ? ` Los km ${val.ajuste_km < 0 ? "le restan" : "le suman"} un ${Math.abs(val.ajuste_km)} %.` : ""} <span class="suave">Referencia: ${esc(val.version)}; tu versión puede valer más o menos.</span>${costoActualMes != null ? ` Tenerlo te cuesta hoy unos <b>${formatoArs(costoActualMes)}/mes</b> con todo incluido.` : ""}`;
  } else if (a.id && enCatalogo) {
    const v = enCatalogo;
    const anios = Math.max(0, anioHoy - Number(a.anio));
    const val = valorPermuta({ precio0km: precioArs(v, P, estado.precios).ars, curva: curvaDepreciacion(v, P), anios, km: Number(a.km) || 0 });
    valorArs = val.particular; valorUsd = usd(val.particular); nombreActual = `${nombre(v)} ${a.anio}`;
    costoActualMes = costoMes(v, anios);
    detalle = `Entre particulares vale unos <b>${formatoUsd(valorUsd)}</b> (${formatoArs(valorArs)}); una concesionaria lo toma alrededor de <b>${formatoUsd(usd(val.agencia))}</b>.${val.ajuste_km ? ` Los km ${val.ajuste_km < 0 ? "le restan" : "le suman"} un ${Math.abs(val.ajuste_km)} %.` : ""} Tenerlo te cuesta hoy unos <b>${formatoArs(costoActualMes)}/mes</b> con todo incluido${anios > 5 ? " (en autos de más de 5 años la estimación es más gruesa)" : ""}.`;
  } else if (a.valor_usd) {
    valorUsd = Number(a.valor_usd); valorArs = valorUsd * P.tipo_cambio_ars_usd; nombreActual = "tu auto";
    detalle = `Tomamos los <b>${formatoUsd(valorUsd)}</b> que indicaste como valor de entrega.`;
  } else return form;
  const filas = ranking.slice(0, 3).map(r => {
    const dif = r.costo.precio.ars - valorArs;
    const difMes = costoActualMes != null ? r.costo.totales.por_mes - costoActualMes : null;
    return `<tr><td>${esc(nombre(r.vehiculo))}</td><td>${formatoUsd(usd(r.costo.precio.ars))}</td><td><b>${dif > 0 ? formatoUsd(usd(dif)) : "nada: te sobra " + formatoUsd(usd(-dif))}</b><br><small class="suave">${formatoArs(Math.max(0, dif))}</small></td>
      <td>${difMes == null ? "—" : difMes > 0 ? `<span class="regular">+ ${formatoArs(difMes)}/mes</span>` : `<span class="bien">ahorrás ${formatoArs(-difMes)}/mes</span>`}</td></tr>`;
  }).join("");
  return form + `
    <div class="tarjeta" style="margin-top:12px">
      <p>${detalle}</p>
      <div class="tabla-scroll"><table class="tabla permuta-tabla"><thead><tr><th>Para pasar a</th><th>Precio</th><th>Te falta poner</th><th>Tu gasto mensual cambia</th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="suave" style="font-size:13px;margin:10px 0 0">El gasto mensual incluye energía, patente, seguro, mantenimiento y pérdida de valor de cada auto, con tu uso.${costoActualMes == null ? " Tu auto actual no está en nuestro catálogo, así que no calculamos su gasto mensual." : " Un auto nuevo pierde más valor por año que uno usado: por eso cambiar casi siempre cuesta más por mes, y la pregunta es cuánto."}</p>
    </div>`;
}
const norm2 = (s) => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");

function enlazarPermuta(cont) {
  const f = cont.querySelector("#formPermuta"); if (!f) return;
  const repintar = () => { const y = window.scrollY; pintarResultados(); window.scrollTo({ top: y }); };
  // La primera vez que se ve el formulario, bajamos los usados y lo rehacemos con todas las marcas.
  if (estado.usados === undefined) usadosIA().then(u => { if (u && document.contains(f)) repintar(); });
  const U = () => estado.usados?.marcas;
  f.querySelector("#pa-id")?.addEventListener("change", (e) => { f.querySelector("#pa-manual").hidden = !!e.target.value; });
  f.querySelector("#pa-marca")?.addEventListener("change", (e) => {
    const m = e.target.value, sel = f.querySelector("#pa-grupo"), anio = f.querySelector("#pa-anio");
    f.querySelector("#pa-manual").hidden = m !== "otra";
    const gs = U()?.[m] ? Object.keys(U()[m]) : [];
    sel.innerHTML = `<option value="">${gs.length ? "Elegí el modelo" : "—"}</option>` + gs.map(g => `<option>${esc(g)}</option>`).join("");
    sel.disabled = !gs.length; anio.innerHTML = `<option value="">—</option>`; anio.disabled = true;
  });
  f.querySelector("#pa-grupo")?.addEventListener("change", (e) => {
    const m = f.querySelector("#pa-marca").value, g = U()?.[m]?.[e.target.value], anio = f.querySelector("#pa-anio");
    const anios = g ? Object.keys(g.a).sort((x, y) => y - x) : [];
    anio.innerHTML = anios.length ? opcionesAnios(anios, anios[Math.min(4, anios.length - 1)]) : `<option value="">—</option>`;
    anio.disabled = !anios.length;
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const km = Number(d.get("km")) || 0, valor = d.get("valor_usd") ? Number(d.get("valor_usd")) : null;
    if (d.get("grupo")) estado.perfil.auto_actual = { marca: d.get("marca"), grupo: d.get("grupo"), anio: Number(d.get("anio")), km };
    else if (d.get("id")) estado.perfil.auto_actual = { id: d.get("id"), anio: Number(d.get("anio")), km };
    else estado.perfil.auto_actual = valor ? { valor_usd: valor } : null;
    guardar("perfil", estado.perfil);
    repintar();
  });
  f.querySelector("#pa-quitar")?.addEventListener("click", () => { estado.perfil.auto_actual = null; guardar("perfil", estado.perfil); repintar(); });
}

function enlazarResumen(cont) {
  cont.querySelectorAll("[data-editar]").forEach(b => b.addEventListener("click", () => editarPerfil(Number(b.dataset.editar))));
  cont.querySelector("#compartir")?.addEventListener("click", compartir);
  cont.querySelector("#pdf")?.addEventListener("click", () => { document.querySelectorAll("#resultados details").forEach(d => d.open = true); window.print(); });
}

// Al recalcular (pesos, seguro): las barras parten del ancho anterior y las cifras cuentan hasta el valor nuevo.
function transicionar(cont, previos) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  cont.querySelectorAll(".costo-fila[data-tec] .barra i").forEach(el => {
    const k = el.closest(".costo-fila").dataset.tec + "|" + el.className;
    const fin = el.style.getPropertyValue("--w");
    if (previos.barras[k] && previos.barras[k] !== fin) {
      el.style.setProperty("--w", previos.barras[k]);
      requestAnimationFrame(() => requestAnimationFrame(() => el.style.setProperty("--w", fin)));
    }
  });
  cont.querySelectorAll(".rank[data-id]").forEach(el => {
    const prev = previos.cifras[el.dataset.id]; if (!prev) return;
    const pt = el.querySelector(".puntaje"), pm = el.querySelector(".por-mes");
    if (pt && isFinite(prev.puntaje)) contar(pt, prev.puntaje, Number(pt.dataset.v), x => x.toFixed(2));
    if (pm && isFinite(prev.mes)) contar(pm, prev.mes, Number(pm.dataset.v), x => formatoArs(x));
  });
}
function contar(el, desde, hasta, fmt, ms = 450) {
  if (desde === hasta) return;
  const t0 = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(desde + (hasta - desde) * e);
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

export async function compartir() {
  medirEvento("compartir-resultado");
  const url = urlCompartir();
  const top = estado.resultados?.ranking?.slice(0, 3).map((r, i) => `${i + 1}. ${nombre(r.vehiculo)}`).join(", ");
  const texto = top ? `Mi ranking en cuálauto: ${top}.` : "Mi perfil en cuálauto";
  try {
    if (navigator.share) { await navigator.share({ title: "cuálauto", text: texto, url }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); aviso("Link copiado. Quien lo abra ve tu mismo ranking."); }
  catch { prompt("Copiá este link:", url); }
}
