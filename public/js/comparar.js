// Comparador de hasta tres modelos.
import { app, estado, esc, chip, nombre, precio2, formatoArs, imagenAuto, toggleComparar } from "./base.js";
import { calcularCosto } from "/shared/costos.js";
import { escenaComparar } from "/ilustraciones.js";

export function vistaComparar() {
  const vs = estado.comparar.map(id => estado.vehiculos.find(v => v.id === id)).filter(Boolean);
  if (vs.length < 2) {
    app.innerHTML = `<h1>Comparar</h1><div class="vacio con-dibujo">${escenaComparar()}<p>Elegí dos o tres modelos desde el <a href="#/asesor">asesor</a> o el <a href="#/catalogo">catálogo</a> y acá los ponemos lado a lado.${vs.length ? `<br><br>Por ahora tenés: ${vs.map(v => esc(nombre(v))).join(", ")}.` : ""}</p></div>`;
    return;
  }
  const P = estado.params, costos = vs.map(v => calcularCosto(v, estado.perfil, P, estado.precios));
  const fila = (etq, vals, mejor) => {
    let idx = -1;
    if (mejor && vals.every(x => typeof x.n === "number")) { const arr = vals.map(x => x.n); idx = arr.indexOf(mejor === "max" ? Math.max(...arr) : Math.min(...arr)); }
    return `<tr><td>${etq}</td>${vals.map((x, i) => `<td class="${i === idx ? "mejor" : ""}">${x.t}</td>`).join("")}</tr>`;
  };
  app.innerHTML = `
    <h1>Lado a lado</h1>
    <p class="lead">Con tu perfil actual: ${costos[0].km_anio.toLocaleString("es-AR")} km al año, patente en ${esc(costos[0].jurisdiccion)}. Resaltamos lo mejor de cada fila.</p>
    <div class="tarjeta tabla-scroll"><table class="comp">
      <thead><tr><th></th>${vs.map(v => `<th>${imagenAuto(v, "mini comp-img")}${esc(nombre(v))}<br><span class="suave" style="font-weight:400">${esc(v.version)}</span><br>${chip(v.tecnologia)} <button class="boton chico secundario" data-quitar="${v.id}" style="margin-top:6px">Quitar</button></th>`).join("")}</tr></thead>
      <tbody>
        ${fila("Precio", costos.map(c => ({ n: c.precio.ars, t: precio2(c.precio.ars) })), "min")}
        ${fila("Costo de uso 5 años", costos.map(c => ({ n: c.totales.costo_uso, t: formatoArs(c.totales.costo_uso) })), "min")}
        ${fila("Todo incluido, por mes", costos.map(c => ({ n: c.totales.por_mes, t: formatoArs(c.totales.por_mes) })), "min")}
        ${fila("Energía 5 años", costos.map(c => ({ n: c.totales.energia, t: formatoArs(c.totales.energia) })), "min")}
        ${fila("Patente 5 años", costos.map(c => ({ n: c.totales.patente, t: formatoArs(c.totales.patente) })), "min")}
        ${fila("Pierde valor en 5 años", costos.map(c => ({ n: c.totales.depreciacion, t: formatoArs(c.totales.depreciacion) })), "min")}
        ${fila("Motor", vs.map(v => ({ t: `${esc(v.motor)} · ${v.potencia_cv} cv` })))}
        ${fila("Potencia", vs.map(v => ({ n: v.potencia_cv, t: v.potencia_cv + " cv" })), "max")}
        ${fila("Consumo", vs.map(v => ({ t: v.tecnologia === "bev" ? v.consumo.kwh_100 + " kWh/100" : v.consumo.l_100 + " l/100" + (v.tecnologia === "phev" ? " · " + v.consumo.kwh_100 + " kWh/100 eléctrico" : "") })))}
        ${fila("Autonomía eléctrica", vs.map(v => ({ n: v.consumo.autonomia_electrica_km, t: v.consumo.autonomia_electrica_km ? v.consumo.autonomia_electrica_km + " km" : "—" })), "max")}
        ${fila("Plazas / baúl", vs.map(v => ({ n: v.baul_l, t: `${v.plazas} · ${v.baul_l} l` })), "max")}
        ${fila("Latin NCAP", vs.map(v => ({ n: v.seguridad_ncap ?? -1, t: v.seguridad_ncap != null ? v.seguridad_ncap + " ★" : "sin evaluar" })), "max")}
        ${fila("Garantía", vs.map(v => ({ t: esc(v.garantia) })))}
        ${fila("Respaldo de marca", vs.map(v => ({ n: v.puntajes.respaldo, t: v.puntajes.respaldo + "/10" })), "max")}
        ${fila("Equipamiento", vs.map(v => ({ n: v.puntajes.equipamiento, t: v.puntajes.equipamiento + "/10" })), "max")}
        ${fila("Mantenimiento barato", vs.map(v => ({ n: v.puntajes.mantenimiento, t: v.puntajes.mantenimiento + "/10" })), "max")}
        ${fila("Reventa", vs.map(v => ({ n: v.puntajes.reventa, t: v.puntajes.reventa + "/5" })), "max")}
        ${fila("A favor", vs.map(v => ({ t: `<ul style="margin:0;padding-left:16px">${v.pros.map(esc).map(x => `<li>${x}</li>`).join("")}</ul>` })))}
        ${fila("Ojo con", vs.map(v => ({ t: `<ul style="margin:0;padding-left:16px">${v.contras.map(esc).map(x => `<li>${x}</li>`).join("")}</ul>` })))}
      </tbody></table></div>`;
  app.querySelectorAll("[data-quitar]").forEach(b => b.addEventListener("click", () => { toggleComparar(b.dataset.quitar); vistaComparar(); }));
}
