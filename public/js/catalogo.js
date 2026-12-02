// Catálogo completo con filtros.
import { app, estado, esc, q, usd, chip, nombre, leer, guardar, formatoArs, formatoUsd, imagenAuto } from "./base.js";
import { calcularCosto, precioArs } from "/shared/costos.js";
import { TECNOLOGIAS } from "/shared/recomendador.js";

export function vistaCatalogo() {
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
