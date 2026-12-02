// Ficha de un modelo: datos, foto, costo año por año y precio como usado.
import { app, estado, esc, q, usd, chip, nombre, formatoArs, formatoUsd, imagenAuto, creditoFoto, toggleComparar } from "./base.js";
import { calcularCosto, precioUsadoArs } from "/shared/costos.js";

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
