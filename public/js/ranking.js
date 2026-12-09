// Rankings por tipo de uso: perfiles típicos ya cargados, con los tres modelos que mejor puntúan en cada uno.
import { app, estado, esc, chip, nombre, usd, formatoArs, formatoUsd, imagenAuto, perfilAQuery, PERFIL_DEFAULT } from "./base.js";
import { filtrar, rankear } from "/shared/recomendador.js";

export const PERFILES = [
  { id: "capital", nombre: "Viajo a Capital todos los días", desc: "Entre 80 y 100 km diarios, carga en casa y patente en CABA. El caso donde más pesa el costo de uso.",
    perfil: { km_dia: 90, dias_semana: 5, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 30000, plazas: 4, momento: "pareja" } },
  { id: "familia", nombre: "Familia con chicos", desc: "Cinco a bordo, baúl que aguante el finde y seguridad primero. Uso mixto, presupuesto medio.",
    perfil: { km_dia: 45, dias_semana: 6, viajes_largos_km_anio: 4000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 35000, plazas: 5, uso: "familia", momento: "familia", caracter: ["familiar"] } },
  { id: "primer-auto", nombre: "Mi primer auto, para la ciudad", desc: "Poca plata, pocos km, que sea fácil de estacionar y barato de mantener.",
    perfil: { km_dia: 25, dias_semana: 5, viajes_largos_km_anio: 1000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 18000, plazas: 2, uso: "ciudad", tamano: 1, imagen: 1 },
    pesos: { precio: 30, mantenimiento: 20, respaldo: 20, afinidad: 10, practicidad: 5, equipamiento: 5, eficiencia: 10 } },
  { id: "trabajo", nombre: "Trabajo con carga", desc: "Pickups y utilitarios para llevar mercadería o herramientas: capacidad de carga, kilómetros y que no se rompa.",
    perfil: { km_dia: 120, dias_semana: 6, viajes_largos_km_anio: 6000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 35000, plazas: 2, uso: "trabajo", momento: "empresa" },
    segmentos: ["pickup", "utilitario"] },
  { id: "apps", nombre: "Para manejar en apps (Uber, Cabify, DiDi)", desc: "Lo que eligen los choferes: sedanes baratos, de 4 puertas, con baúl para valijas y repuestos en cualquier lado. Muchos km por día en ciudad, así que también pesa el costo por km.",
    perfil: { km_dia: 180, dias_semana: 6, viajes_largos_km_anio: 0, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 21000, plazas: 5, uso: "ciudad" },
    pesos: { precio: 30, mantenimiento: 20, eficiencia: 20, respaldo: 15, practicidad: 15, tecnologia: 0, equipamiento: 0, afinidad: 0, reventa: 0 },
    segmentos: ["sedán chico"],
    // Afuera: baúles donde no entra una valija grande (Kwid, Mobi) y eléctricos que no aguantan 180 km sin cargar en casa.
    excluir: (v) => (v.baul_l || 0) < 300 || (v.tecnologia === "bev" && (v.consumo?.autonomia_total_km || 0) < 350),
    nota: "Las apps piden 4 puertas, aire y, según la ciudad, no más de 10 a 15 años de antigüedad. Muchos choferes le agregan GNC para bajar el costo por km." },
  { id: "ruta", nombre: "Ruta y vacaciones", desc: "Mucha autopista, viajes largos varias veces al año y confort a 130. La autonomía manda.",
    perfil: { km_dia: 50, dias_semana: 5, viajes_largos_km_anio: 12000, carga_casa: true, jurisdiccion: "cordoba", presupuesto_usd: 36000, plazas: 4, uso: "ruta", caracter: ["aventurero"] } },
  { id: "electrico", nombre: "Eléctrico para la ciudad", desc: "Tenés dónde cargar de noche, hacés ciudad y querés olvidarte de la estación de servicio.",
    perfil: { km_dia: 40, dias_semana: 6, viajes_largos_km_anio: 1500, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 32000, plazas: 4, uso: "ciudad", tecnologias: ["bev"] } },
  { id: "notar", nombre: "Que se note", desc: "Etapa nueva, presupuesto medio-alto y ganas de disfrutarlo: diseño, potencia y tecnología.",
    perfil: { km_dia: 35, dias_semana: 5, viajes_largos_km_anio: 3000, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 38000, plazas: 2, momento: "solo", imagen: 3, caracter: ["deportivo", "tecnologico"] } },
  { id: "seguro", nombre: "Lo seguro: reventa y respaldo", desc: "Preferís marca conocida, taller en cada pueblo y que valga plata dentro de cinco años.",
    perfil: { km_dia: 50, dias_semana: 5, viajes_largos_km_anio: 3000, carga_casa: false, jurisdiccion: "santafe", presupuesto_usd: 34000, plazas: 5 },
    pesos: { respaldo: 30, reventa: 25, precio: 15, eficiencia: 10, practicidad: 10, equipamiento: 5, mantenimiento: 5, afinidad: 0 } }
];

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
