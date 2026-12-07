// Ficha de un modelo: datos, foto, costo año por año y precio como usado.
import { app, estado, esc, q, usd, chip, nombre, formatoArs, formatoUsd, imagenAuto, creditoFoto, toggleComparar, aviso, medirEvento } from "./base.js";
import { calcularCosto, precioUsadoArs } from "/shared/costos.js";
import { simularFinanciacion } from "/shared/financiacion.js";
import { htmlDondeVerlo } from "./anunciar.js";
import { leer, guardar, historialDe, sparkline, registrarVisita, variacionDesdeVisita, fechaCorta } from "./base.js";

export function vistaFicha(id) {
  const v = estado.vehiculos.find(x => x.id === id);
  if (!v) { app.innerHTML = `<div class="vacio">No existe ese modelo. <a href="#/catalogo">Volver al catálogo</a></div>`; return; }
  const P = estado.params, perfil = estado.perfil;
  const c = calcularCosto(v, perfil, P, estado.precios);
  const c0 = perfil.condicion === "usado" ? calcularCosto(v, { ...perfil, condicion: "0km" }, P, estado.precios) : c;
  const usados = [1, 2, 3, 4].map(a => ({ a, ...precioUsadoArs(v, a, P, estado.precios) }));
  const enComp = estado.comparar.includes(v.id);
  const filas = c.filas.map(f => `<tr><td>Año ${f.anio}</td><td>${formatoArs(f.energia)}</td><td>${formatoArs(f.patente)}${f.patente_proporcion < 1 ? ` <small class="suave">(${Math.round(f.patente_proporcion * 100)} %)</small>` : ""}</td><td>${formatoArs(f.seguro)}</td><td>${formatoArs(f.mantenimiento)}</td><td>${formatoArs(f.depreciacion)}</td><td>${formatoArs(f.valor_fin)}</td></tr>`).join("");
  const T = c.totales;
  const fin = { anticipoPct: 30, meses: 36, tnaPct: 60, inflacionPct: 30, ...(leer("fin") || {}) };
  // Qué pasó con el precio desde la última vez que viste esta ficha, y cómo se movió en los últimos meses.
  const variacion = variacionDesdeVisita(v.id, c0.precio.ars);
  registrarVisita(v.id, c0.precio.ars);
  const hist = historialDe(v.id);
  let htmlHist = "";
  if (hist) {
    const ini = hist[0], fin0 = hist[hist.length - 1];
    const varArs = Math.round((fin0.ars / ini.ars - 1) * 100), varUsd = ini.usd && fin0.usd ? Math.round((fin0.usd / ini.usd - 1) * 100) : null;
    htmlHist = `<section class="bloque"><h2>Cómo se movió el precio</h2>
      <div class="tarjeta hist">
        <div class="hist-graf">${sparkline(hist.map(p => p.ars))}<div class="hist-ejes"><span>${fechaCorta(ini.fecha)}</span><span>${fechaCorta(fin0.fecha)}</span></div></div>
        <div class="hist-datos">
          <div><small>En pesos</small><b>${varArs > 0 ? "+" : ""}${varArs} %</b><small>${formatoArs(ini.ars)} → ${formatoArs(fin0.ars)}</small></div>
          ${varUsd != null ? `<div><small>En dólares</small><b>${varUsd > 0 ? "+" : ""}${varUsd} %</b><small>${formatoUsd(ini.usd)} → ${formatoUsd(fin0.usd)}</small></div>` : ""}
          <div><small>Días con datos</small><b>${hist.length}</b><small>${estado.fuente === "infoauto" ? "precio de lista InfoAuto" : "precio de referencia al dólar del día"}</small></div>
        </div>
      </div>
      <p class="suave" style="font-size:13px">${estado.fuente === "infoauto" ? "El precio de lista es el que publica la marca; el de concesionaria puede tener bonificaciones." : "Mientras no haya conexión con InfoAuto, la variación en pesos refleja sobre todo el movimiento del dólar."}</p>
    </section>`;
  }

  // Cada dato con su referencia: frente al segmento y frente a tu presupuesto. Un número solo no le dice nada a quien no sabe de autos.
  const pares = estado.vehiculos.filter(x => x.segmento === v.segmento && x.id !== v.id);
  const prom = (f) => { const xs = pares.map(f).filter(x => x > 0); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
  const ctx = (valor, promedio, { mejorAlto = true, que = "", cuantoMas = "más", cuantoMenos = "menos" } = {}) => {
    if (!promedio || !valor || pares.length < 2) return "";
    const d = Math.round((valor / promedio - 1) * 100);
    if (Math.abs(d) < 6) return `en la media de ${que}`;
    const bien = (d > 0) === mejorAlto;
    return `<span class="${bien ? "bien" : "regular"}">${Math.abs(d)} % ${d > 0 ? cuantoMas : cuantoMenos}</span> que ${que}`;
  };
  const seg = `su segmento (${esc(v.segmento)})`;
  const consumoV = v.tecnologia === "bev" ? v.consumo.kwh_100 : v.consumo.l_100;
  const consumoProm = v.tecnologia === "bev" ? prom(x => x.consumo.kwh_100) : prom(x => x.tecnologia === "bev" ? 0 : x.consumo.l_100);
  const relPres = c0.precio.ars / (perfil.presupuesto_usd * P.tipo_cambio_ars_usd);
  const ctxPrecio = relPres <= 1 ? `<span class="bien">entra en tu presupuesto</span> de ${formatoUsd(perfil.presupuesto_usd)}` : `<span class="regular">${Math.round((relPres - 1) * 100)} % por encima</span> de tu presupuesto de ${formatoUsd(perfil.presupuesto_usd)}`;
  const ctxPrecioSeg = ctx(c0.precio.ars, prom(x => (estado.precios[x.id]?.lista_ars) || x.precio_ref_usd * P.tipo_cambio_ars_usd), { mejorAlto: false, que: seg, cuantoMas: "más caro", cuantoMenos: "más barato" });
  app.innerHTML = `
    <p><a href="#/catalogo">← Catálogo</a></p>
    <div class="ficha-cab"><h1 style="margin:0">${esc(nombre(v))}</h1><span class="suave">${esc(v.version)}</span>${chip(v.tecnologia)}</div>
    <div class="ficha-media">${imagenAuto(v, "grande")}${creditoFoto(v)}</div>
    ${variacion ? `<p class="nota" style="margin:0 0 14px">Desde tu última visita (${fechaCorta(variacion.fecha)}) el precio ${variacion.pct > 0 ? "subió" : "bajó"} un ${Math.abs(variacion.pct)} %.</p>` : ""}
    <p class="suave">${esc(v.segmento)} · fabricado en ${esc(v.origen)} · en venta desde ${v.anio_desde} · garantía ${esc(v.garantia)}</p>
    <div class="specs">
      <div><small>${c0.precio.fuente === "infoauto" ? "Precio de lista" : "Precio de referencia"}</small><b>${formatoUsd(usd(c0.precio.ars))}</b><small>${formatoArs(c0.precio.ars)}</small><small class="ctx">${ctxPrecio}${ctxPrecioSeg ? "; " + ctxPrecioSeg : ""}</small></div>
      <div><small>Motor</small><b>${esc(v.motor)}</b><small>${v.potencia_cv} cv · ${esc(v.caja)}</small><small class="ctx">${ctx(v.potencia_cv, prom(x => x.potencia_cv), { que: seg, cuantoMas: "más potente", cuantoMenos: "menos potente" })}</small></div>
      <div><small>Consumo</small><b>${v.tecnologia === "bev" ? v.consumo.kwh_100 + " kWh/100 km" : v.consumo.l_100 + " l/100 km"}</b><small>${v.tecnologia === "phev" ? v.consumo.kwh_100 + " kWh/100 km en eléctrico" : "autonomía " + v.consumo.autonomia_total_km + " km"}</small><small class="ctx">${ctx(consumoV, consumoProm, { mejorAlto: false, que: seg, cuantoMas: "más consumo", cuantoMenos: "menos consumo" })}</small></div>
      ${["phev", "bev"].includes(v.tecnologia) ? `<div><small>Autonomía eléctrica real</small><b>${v.consumo.autonomia_electrica_km} km</b><small>${v.tecnologia === "phev" ? "después sigue a nafta" : "total"}</small><small class="ctx">${v.consumo.autonomia_electrica_km >= perfil.km_dia ? `<span class="bien">cubre tus ${perfil.km_dia} km diarios</span> con una carga` : `<span class="regular">no llega a tus ${perfil.km_dia} km diarios</span>: parte del día ${v.tecnologia === "phev" ? "va a nafta" : "necesita otra carga"}`}</small></div>` : ""}
      <div><small>Espacio</small><b>${v.plazas} plazas</b><small>baúl ${v.baul_l} l</small><small class="ctx">${ctx(v.baul_l, prom(x => x.baul_l), { que: seg, cuantoMas: "más baúl", cuantoMenos: "menos baúl" })}</small></div>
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

    ${htmlHist}

    <section class="bloque" id="financiacion">
      <h2>Si lo financiás</h2>
      <p class="suave">Cuota estimada con sistema francés y qué significa esa cuota frente a la inflación que esperás. Las tasas reales las vas a conocer en la concesionaria o en tu banco; acá ves cómo cambia la cuenta.</p>
      <div class="tarjeta">
        <form class="fin" id="formFin">
          <div><label for="fin-ant">Anticipo</label><input type="range" id="fin-ant" name="anticipoPct" min="0" max="80" step="5" value="${fin.anticipoPct}"><output>${fin.anticipoPct} %</output></div>
          <div><label for="fin-meses">Plazo</label><select id="fin-meses" name="meses">${[12, 18, 24, 36, 48, 60].map(m => `<option ${fin.meses === m ? "selected" : ""}>${m}</option>`).join("")}</select><output>meses</output></div>
          <div><label for="fin-tna">Tasa nominal anual (TNA)</label><input type="number" id="fin-tna" name="tnaPct" min="0" max="300" step="1" value="${fin.tnaPct}"><output>%</output></div>
          <div><label for="fin-inf">Inflación anual que esperás</label><input type="number" id="fin-inf" name="inflacionPct" min="0" max="300" step="1" value="${fin.inflacionPct}"><output>%</output></div>
        </form>
        <div id="finRes"></div>
      </div>
    </section>

    <section class="bloque">
      <h2>Si lo comprás usado</h2>
      <p class="suave">${usados[0].fuente === "infoauto" ? "Precios de InfoAuto por año." : "Estimación con la curva de depreciación del modelo; con InfoAuto se reemplazan por los precios reales por año."}</p>
      <div class="grilla" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${usados.map(u => `<div class="tarjeta"><small class="suave">${u.a} ${u.a === 1 ? "año" : "años"} · modelo ${u.anio}</small><br><b>${formatoUsd(usd(u.ars))}</b><br><small class="suave">${formatoArs(u.ars)}</small></div>`).join("")}</div>
    </section>

    ${htmlDondeVerlo(v)}

    <div class="fila" style="margin-top:20px">
      <button class="boton ${enComp ? "secundario" : ""}" id="btnComp">${enComp ? "Quitar de comparar" : "Agregar a comparar"}</button>
      <button class="boton secundario" id="btnCompartirFicha" type="button">Compartir</button>
      <a class="boton secundario" href="#/comparar">Ver comparación (${estado.comparar.length})</a>
    </div>`;
  q("#btnComp").addEventListener("click", () => { toggleComparar(v.id); vistaFicha(id); });
  // Link "lindo" del modelo: es una página estática con foto, precio y título para WhatsApp y redes, que abre la ficha.
  q("#btnCompartirFicha").addEventListener("click", async () => {
    medirEvento("compartir-ficha");
    const url = `${location.origin}/modelo/${v.id}/`, texto = `${nombre(v)} en cuálauto: precio y lo que cuesta tenerlo 5 años`;
    try { if (navigator.share) { await navigator.share({ title: nombre(v), text: texto, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); aviso("Link copiado: al pegarlo se ve con foto y precio."); } catch { prompt("Copiá el link:", url); }
  });

  const formFin = q("#formFin");
  const pintarFin = () => {
    const d = new FormData(formFin);
    const cfg = { anticipoPct: Number(d.get("anticipoPct")), meses: Number(d.get("meses")), tnaPct: Number(d.get("tnaPct")), inflacionPct: Number(d.get("inflacionPct")) };
    guardar("fin", cfg);
    formFin.querySelector("#fin-ant").nextElementSibling.value = cfg.anticipoPct + " %";
    const r = simularFinanciacion({ precio: c0.precio.ars, ...cfg });
    q("#finRes").innerHTML = `
      <div class="fin-res">
        <div><small>Anticipo</small><b>${formatoArs(r.anticipo)}</b><small>${formatoUsd(usd(r.anticipo))}</small></div>
        <div><small>Cuota mensual</small><b>${formatoArs(r.cuota)}</b><small>× ${cfg.meses} meses</small></div>
        <div><small>Total pagado</small><b>${formatoArs(r.total)}</b><small>${formatoArs(r.interes)} de interés</small></div>
        <div><small>Las cuotas valen hoy</small><b>${formatoArs(r.valor_hoy)}</b><small>descontadas por la inflación que esperás</small></div>
      </div>
      <p class="veredicto ${r.conviene_financiar ? "" : "no"}">${r.conviene_financiar
        ? `Con ${cfg.tnaPct} % de tasa y ${cfg.inflacionPct} % de inflación, la tasa real es negativa (${r.tasa_real} % anual): financiar te sale más barato que pagar contado, unos ${formatoArs(r.ahorro_real)} de hoy. Si tenés el efectivo, conviene invertirlo y pagar la cuota.`
        : `Con ${cfg.tnaPct} % de tasa y ${cfg.inflacionPct} % de inflación, la tasa real es positiva (${r.tasa_real} % anual): el crédito te cuesta unos ${formatoArs(-r.ahorro_real)} de hoy más que el contado. Tiene sentido sólo si no llegás al precio total o si la cuota te ordena.`}</p>
      <p class="suave" style="font-size:13px;margin:10px 0 0">No incluye gastos de otorgamiento, seguro del crédito ni prenda, que suman entre 3 y 8 % del capital. Preguntalos: el costo financiero total (CFT) es el número que importa.</p>`;
  };
  formFin.addEventListener("input", pintarFin);
  pintarFin();
}
