import { calcularCosto, precioArs, precioUsadoArs, kmAnio } from "./costos.js";

export const USOS = { ciudad: "ciudad", ruta: "ruta y autopista", familia: "la familia", trabajo: "trabajo y carga" };

export const TECNOLOGIAS = {
  nafta: { nombre: "Naftero", corto: "Nafta" },
  diesel: { nombre: "Diésel", corto: "Diésel" },
  hev: { nombre: "Híbrido", corto: "HEV" },
  phev: { nombre: "Híbrido enchufable", corto: "PHEV" },
  bev: { nombre: "Eléctrico", corto: "BEV" }
};

const clamp = (v, a = 0, b = 10) => Math.min(b, Math.max(a, v));

// Paso 1 del hilo: antes de mirar modelos, qué tecnología tiene sentido para este uso.
export function recomendarTecnologia(perfil) {
  const kmDia = perfil.km_dia || 40;
  const km = kmAnio(perfil);
  const viajes = perfil.viajes_largos_km_anio || 0;
  const casa = !!perfil.carga_casa;
  const caba = (perfil.jurisdiccion || "caba") === "caba";
  const muchosKm = km >= 15000;
  const muchosViajes = viajes >= 6000;
  const r = {};

  r.nafta = { puntos: 5, razones: ["Precio de compra más bajo y cualquier taller lo conoce"] };
  if (muchosKm) { r.nafta.puntos -= 2; r.nafta.razones.push("Con " + km.toLocaleString("es-AR") + " km al año, la nafta es el gasto que más pesa"); }
  else { r.nafta.puntos += 1; r.nafta.razones.push("Con pocos km al año, el ahorro de un electrificado tarda en compensar la diferencia de precio"); }

  r.hev = { puntos: 6, razones: ["Consume entre 30 y 40 % menos que un naftero sin depender de un enchufe"] };
  if (muchosKm) { r.hev.puntos += 2; }
  if (caba) { r.hev.puntos += 1; r.hev.razones.push("En CABA paga patente reducida los primeros 5 años"); }
  if (muchosViajes) { r.hev.puntos += 1; r.hev.razones.push("Es el que menos cambia su consumo entre ciudad y ruta"); }

  r.phev = { puntos: 5, razones: [] };
  if (casa) {
    r.phev.puntos += 4;
    r.phev.razones.push(kmDia <= 110
      ? "Con " + kmDia + " km por día y carga nocturna, casi todo el uso diario es eléctrico"
      : "Hacés más km diarios que la autonomía eléctrica típica (80-150 km): parte del día va a nafta");
    if (kmDia > 110) r.phev.puntos -= 1;
  } else {
    r.phev.puntos -= 3;
    r.phev.razones.push("Sin carga en casa, un enchufable termina siendo un híbrido más caro y más pesado");
  }
  if (muchosViajes) r.phev.razones.push("Los viajes largos van a nafta: no dependés de cargadores en ruta");
  if (caba) { r.phev.puntos += 1; r.phev.razones.push("Patente bonificada en CABA los primeros 5 años"); }
  r.phev.razones.push("Combina dos sistemas: el mantenimiento puede ser algo más caro que el de un eléctrico puro");

  r.bev = { puntos: 4, razones: [] };
  if (casa) { r.bev.puntos += 3; r.bev.razones.push("El costo por km más bajo si cargás en casa"); r.bev.razones.push("Sin motor a combustión: mantenimiento mínimo"); }
  else { r.bev.puntos -= 4; r.bev.razones.push("Sin carga en casa, hoy es muy difícil de sostener en Argentina"); }
  if (muchosViajes) { r.bev.puntos -= 2; r.bev.razones.push("Los viajes largos dependen de una red de carga todavía escasa: hay que planificarlos (o alquilar otro auto para esos días)"); }
  if (caba) { r.bev.puntos += 1; r.bev.razones.push("Exento de patente 5 años en CABA"); }
  if (kmDia > 200) { r.bev.puntos -= 2; r.bev.razones.push("Más de 200 km diarios exige una autonomía que pocos modelos accesibles tienen"); }
  r.bev.razones.push("Valor de reventa incierto: el mercado de usados eléctricos recién empieza");

  r.diesel = { puntos: 3, razones: ["Sólo tiene sentido en pickups o uso de trabajo con mucha ruta"] };
  if (perfil.uso === "trabajo") r.diesel.puntos += 3;

  const lista = Object.entries(r).map(([id, v]) => ({ id, nombre: TECNOLOGIAS[id].nombre, puntos: clamp(v.puntos), razones: v.razones }))
    .sort((a, b) => b.puntos - a.puntos);
  return lista;
}

export function filtrar(vehiculos, perfil, params, precios = {}) {
  const presupuestoUsd = perfil.presupuesto_usd || 30000;
  const tolerancia = perfil.tolerancia ?? 0.2;
  const maxUsd = presupuestoUsd * (1 + tolerancia);
  const plazas = perfil.plazas || 2;
  return vehiculos.filter(v => {
    const { ars } = perfil.condicion === "usado"
      ? precioUsadoArs(v, perfil.anios_uso || 2, params, precios)
      : precioArs(v, params, precios);
    const usd = ars / params.tipo_cambio_ars_usd;
    if (usd > maxUsd) return false;
    if (v.plazas < plazas) return false;
    if (perfil.condicion === "usado" && v.anio_desde > new Date().getFullYear() - (perfil.anios_uso || 2)) return false;
    if (perfil.tecnologias?.length && !perfil.tecnologias.includes(v.tecnologia)) return false;
    if (perfil.uso && perfil.uso !== "indistinto" && !v.usos.includes(perfil.uso)) return false;
    if (perfil.segmentos?.length && !perfil.segmentos.includes(v.segmento)) return false;
    return true;
  });
}

// Qué tanto va el auto con la persona: imagen buscada, tamaño cómodo, carácter y momento de vida.
export const CARACTERES = {
  tranquilo: "Tranquilo, para todos los días", urbano: "Ágil para la ciudad", discreto: "Discreto, de perfil bajo", deportivo: "Con carácter deportivo",
  ejecutivo: "Elegante, para trabajar con clientes", aventurero: "Aventurero, con presencia", familiar: "Práctico para la familia", tecnologico: "Tecnológico, con pantallas y asistencias", trabajo: "Herramienta de trabajo"
};

export function afinidad(vehiculo, perfil, params) {
  const e = vehiculo.estilo || { presencia: 5, tamano: 3, caracter: [] };
  const razones = [];
  let puntos = 0, pesoTotal = 0;
  // Imagen: 1 = que no llame la atención, 2 = intermedio, 3 = que se note.
  if (perfil.imagen) {
    const objetivo = { 1: 2.5, 2: 5.5, 3: 8.5 }[perfil.imagen] ?? 5.5;
    const s = clamp(10 - Math.abs(e.presencia - objetivo) * 2.2);
    puntos += s * 3; pesoTotal += 3;
    if (s >= 8) razones.push(perfil.imagen === 1 ? "pasa desapercibido" : perfil.imagen === 3 ? "se hace notar" : "ni llamativo ni invisible");
  }
  // Tamaño: 1 chico, 2 mediano, 3 grande, 0 indistinto.
  if (perfil.tamano) {
    const objetivo = { 1: 1.5, 2: 3, 3: 4.5 }[perfil.tamano];
    const s = clamp(10 - Math.abs(e.tamano - objetivo) * 3);
    puntos += s * 2; pesoTotal += 2;
    if (s >= 8) razones.push(perfil.tamano === 1 ? "chico y fácil de estacionar" : perfil.tamano === 3 ? "grande, con presencia" : "de tamaño medio");
  }
  // Carácter elegido + carácter que sugiere el momento de vida.
  const momento = params.momentos?.find(m => m.id === perfil.momento);
  const buscados = [...new Set([...(perfil.caracter || []), ...(momento?.caracter || [])])];
  if (buscados.length) {
    const coincide = buscados.filter(c => e.caracter.includes(c));
    const s = clamp((coincide.length / Math.min(buscados.length, 2)) * 10);
    puntos += s * 3; pesoTotal += 3;
    coincide.slice(0, 2).forEach(c => razones.push(CARACTERES[c].toLowerCase()));
  }
  if (!pesoTotal) return { puntaje: 6, razones: [] };
  return { puntaje: Math.round((puntos / pesoTotal) * 10) / 10, razones };
}

// Paso 2 del hilo: puntuar con criterios explícitos y pesos ajustables.
export function rankear(vehiculos, perfil, params, pesos, precios = {}) {
  const criterios = params.criterios.map(c => ({ ...c, peso: pesos?.[c.id] ?? c.peso }));
  const sumaPesos = criterios.reduce((a, c) => a + c.peso, 0) || 1;
  const presupuestoArs = (perfil.presupuesto_usd || 30000) * params.tipo_cambio_ars_usd;

  const base = vehiculos.map(v => {
    const costo = calcularCosto(v, perfil, params, precios);
    return { v, costo, precio: costo.precio.ars, costoKm: costo.totales.costo_uso / (costo.km_anio * costo.anios) };
  });
  if (!base.length) return { ranking: [], criterios, brecha: 0 };

  const minKm = Math.min(...base.map(b => b.costoKm));
  const maxKm = Math.max(...base.map(b => b.costoKm));
  const minP = Math.min(...base.map(b => b.precio));
  // Tecnología: la nota del paso 1 (recomendarTecnologia) aplicada al auto, así el ranking no contradice la recomendación.
  const notaTec = Object.fromEntries(recomendarTecnologia(perfil).map(t => [t.id, t.puntos]));

  const ranking = base.map(({ v, costo, precio, costoKm }) => {
    const puntajes = {};
    // Precio: 10 si está en el 85 % del presupuesto o es el más barato; baja linealmente hasta 0 al superar el presupuesto en 40 %.
    const relPres = precio / presupuestoArs;
    let precioScore = relPres <= 0.85 ? 10 : 10 - ((relPres - 0.85) / 0.55) * 10;
    precioScore = Math.max(precioScore, precio === minP ? 9 : 0);
    puntajes.precio = clamp(precioScore);
    puntajes.respaldo = clamp(v.puntajes.respaldo);
    puntajes.tecnologia = clamp(notaTec[v.tecnologia] ?? 5);
    // Eficiencia: costo por km relativo al grupo (mejor = 10, peor = 3), más un plus por autonomía total.
    const rango = maxKm - minKm || 1;
    const eff = 10 - 7 * ((costoKm - minKm) / rango);
    const autonomia = v.consumo.autonomia_total_km || 500;
    puntajes.eficiencia = clamp(eff * 0.85 + Math.min(10, autonomia / 100) * 0.15);
    const plusPlazas = (perfil.plazas || 2) >= 5 && v.plazas >= 7 ? 1 : 0;
    // Uso secundario: no filtra, pero suma si el auto también sirve para eso (y resta un poco si no).
    const sec = perfil.uso_secundario && perfil.uso_secundario !== "indistinto" ? perfil.uso_secundario : null;
    const cubreSec = sec ? v.usos.includes(sec) : null;
    puntajes.practicidad = clamp(v.puntajes.practicidad + plusPlazas + (cubreSec === true ? 1.5 : cubreSec === false ? -1.5 : 0));
    puntajes.equipamiento = clamp(v.puntajes.equipamiento);
    puntajes.mantenimiento = clamp(v.puntajes.mantenimiento);
    puntajes.reventa = clamp(v.puntajes.reventa * 2);
    const af = afinidad(v, perfil, params);
    puntajes.afinidad = clamp(af.puntaje);
    if (cubreSec === true) af.razones.push("también sirve para " + USOS[sec]);

    let total = 0;
    for (const c of criterios) total += (puntajes[c.id] ?? 5) * c.peso;
    total = total / sumaPesos;
    return { id: v.id, vehiculo: v, puntaje: Math.round(total * 100) / 100, puntajes, costo, va_con_vos: af.razones };
  }).sort((a, b) => b.puntaje - a.puntaje);

  ranking.forEach((r, i) => { r.puesto = i + 1; r.diferencia_con_primero = Math.round((ranking[0].puntaje - r.puntaje) * 100) / 100; });
  const brecha = ranking.length > 1 ? Math.round((ranking[0].puntaje - ranking[ranking.length - 1].puntaje) * 100) / 100 : 0;
  return { ranking, criterios, brecha };
}

// Lectura en lenguaje simple de qué tan clara es la decisión.
export function lecturaBrecha(ranking) {
  if (ranking.length < 2) return "Con una sola opción no hay comparación posible: ampliá el presupuesto o el uso.";
  const top = ranking.slice(0, Math.min(6, ranking.length));
  const spread = top[0].puntaje - top[top.length - 1].puntaje;
  if (spread < 0.8) return "Entre el primero y el " + top.length + "° hay menos de un punto. No hay ganador indiscutible: usá este orden para decidir cuáles ir a ver y manejar.";
  if (spread < 1.5) return "Hay un grupo de cabeza bastante parejo. Los primeros tres merecen una visita a la concesionaria.";
  return "Con tus prioridades hay una diferencia clara a favor de las primeras opciones.";
}
