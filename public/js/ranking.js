// Rankings por tipo de uso: perfiles típicos ya cargados, con los tres modelos que mejor puntúan en cada uno.
import { app, estado, esc, chip, nombre, usd, formatoArs, formatoUsd, imagenAuto, perfilAQuery, PERFIL_DEFAULT } from "./base.js";
import { filtrar, rankear } from "/shared/recomendador.js";
import { PERFILES, PERFIL_BASE_RANKING } from "/shared/perfiles.js";
export { PERFILES };

export function rankingDe(def) {
  const P = estado.params;
  const perfil = { ...PERFIL_DEFAULT, ...def.perfil };
  const pesosBase = Object.fromEntries(P.criterios.map(c => [c.id, c.peso]));
  const momento = P.momentos.find(m => m.id === perfil.momento);
  const pesos = { ...pesosBase, ...(momento?.pesos || {}), ...(def.pesos || {}) };
  let candidatos = filtrar(estado.vehiculos, perfil, P, estado.precios);
  if (def.segmentos) candidatos = candidatos.filter(v => def.segmentos.includes(v.segmento));
  if (def.excluir) candidatos = candidatos.filter(v => !def.excluir(v));
  const { ranking } = rankear(candidatos, perfil, P, pesos, estado.precios);
  return { perfil, pesos, ranking };
}

export function vistaRanking() {
  const tarjetas = PERFILES.map((def, i) => {
    const { perfil, pesos, ranking } = rankingDe(def);
    const top = ranking.slice(0, 3);
    const link = `#/asesor?${perfilAQuery(perfil, pesos)}`;
    return `<article class="perfil-card reveal" style="--i:${i}">
      <header class="perfil-cab">
        <div><h2>${esc(def.nombre)}</h2><p class="suave">${esc(def.desc)}</p>${def.nota ? `<p class="suave" style="font-size:13px;margin-top:4px">${esc(def.nota)}</p>` : ""}</div>
        <a class="boton chico secundario" href="${link}">Ajustar a mi caso</a>
      </header>
      <div class="podio">
        ${top.map((r, j) => `<a class="podio-item p${j + 1}" href="#/modelo/${r.vehiculo.id}">
          <span class="podio-n">${j + 1}</span>
          ${imagenAuto(r.vehiculo, "mini")}
          <span class="podio-txt"><b>${esc(nombre(r.vehiculo))}</b> ${chip(r.vehiculo.tecnologia)}<small>${formatoUsd(usd(r.costo.precio.ars))} · ${formatoArs(r.costo.totales.por_mes)}/mes todo incluido</small><small class="suave">${esc(r.vehiculo.pros[0] || "")}</small></span>
        </a>`).join("") || `<p class="suave">Sin modelos para este perfil con los datos actuales.</p>`}
      </div>
      <p class="perfil-pie suave">${perfil.km_dia} km/día · ${perfil.carga_casa ? "carga en casa" : "sin carga en casa"} · ${esc(estado.params.patente.jurisdicciones.find(j => j.id === perfil.jurisdiccion)?.nombre || "")} · hasta ${formatoUsd(perfil.presupuesto_usd)}${def.pesos ? " · pesos ajustados al perfil" : ""}</p>
    </article>`;
  }).join("");

  app.innerHTML = `
    <section class="cab-pagina">
      <h1>Los más recomendados, según para qué lo querés</h1>
      <p class="lead">Nueve formas típicas de usar un auto en Argentina, con los tres modelos que mejor puntúan en cada una con nuestro método. Si te ves en alguna, entrá y ajustala a tu caso: el ranking se recalcula con tus números.</p>
    </section>
    <div class="perfiles">${tarjetas}</div>
    <p class="suave" style="margin-top:24px">Los puestos salen del mismo motor que el asesor: costo de uso a 5 años con el dólar de hoy, respaldo de marca, eficiencia, practicidad, equipamiento, mantenimiento y afinidad con el perfil. Nadie paga por aparecer.</p>`;
}
