// Motor de costo de uso a 5 años. Se usa igual en el servidor y en el navegador.
// Todo se calcula con valores de hoy (sin inflación) para poder comparar tecnologías, como en el hilo original.

export const ANIOS = 5;

export function nivelMantenimiento(puntaje) {
  // puntaje 10 = muy barato de mantener → nivel 1 ; puntaje 1 → nivel 5
  const nivel = Math.round((11 - (puntaje ?? 6)) / 2);
  return Math.min(5, Math.max(1, nivel));
}

export function curvaDepreciacion(vehiculo, params) {
  const nivel = String(vehiculo.puntajes?.reventa ?? 3);
  return params.depreciacion.curvas[nivel] || params.depreciacion.curvas["3"];
}

export function precioArs(vehiculo, params, precios = {}) {
  const real = precios[vehiculo.id];
  if (real && real.lista_ars) return { ars: real.lista_ars, fuente: "infoauto", actualizado: real.actualizado };
  return { ars: Math.round(vehiculo.precio_ref_usd * params.tipo_cambio_ars_usd), fuente: "referencia" };
}

// Precio de un usado de N años (1..4). Con InfoAuto se usa el precio por año; si no, la curva de depreciación.
export function precioUsadoArs(vehiculo, aniosUso, params, precios = {}) {
  const real = precios[vehiculo.id];
  const anio = new Date().getFullYear() - aniosUso;
  if (real?.usados?.[anio]) return { ars: real.usados[anio], fuente: "infoauto", anio };
  const base = precioArs(vehiculo, params, precios).ars;
  const curva = curvaDepreciacion(vehiculo, params);
  const factor = curva[Math.min(aniosUso, curva.length) - 1];
  return { ars: Math.round(base * factor), fuente: "estimado", anio };
}

export function kmAnio(perfil) {
  if (perfil.km_anio) return perfil.km_anio;
  const dias = perfil.dias_semana ?? 5;
  return Math.round((perfil.km_dia ?? 40) * dias * 48 + (perfil.viajes_largos_km_anio ?? 0));
}

export function precioKwh(perfil, params) {
  if (!perfil.carga_casa) return params.electricidad.publica_ars_kwh;
  const t = params.electricidad.tarifas.find(x => x.id === (perfil.tarifa_id || params.electricidad.tarifa_default))
    || params.electricidad.tarifas[0];
  let precio = t.ars_kwh;
  if (perfil.solar) precio = precio * (1 - params.electricidad.solar_reduccion);
  return precio;
}

// Proporción de km que un PHEV hace en modo eléctrico según autonomía real y km diarios.
export function proporcionElectrica(vehiculo, perfil) {
  if (vehiculo.tecnologia !== "phev") return vehiculo.tecnologia === "bev" ? 1 : 0;
  if (!perfil.carga_casa) return 0.05;
  const auto = vehiculo.consumo.autonomia_electrica_km || 0;
  const kmDia = perfil.km_dia || 40;
  const total = kmAnio(perfil);
  const viajes = perfil.viajes_largos_km_anio || 0;
  const diario = Math.max(0, total - viajes);
  const shareDiario = Math.min(1, auto / kmDia);
  return total ? (diario * shareDiario) / total : shareDiario;
}

export function energiaAnual(vehiculo, perfil, params) {
  const km = kmAnio(perfil);
  const c = vehiculo.consumo;
  const litro = vehiculo.tecnologia === "diesel" ? params.combustible.diesel_ars_litro : params.combustible.nafta_ars_litro;
  const kwh = precioKwh(perfil, params);
  const pe = proporcionElectrica(vehiculo, perfil);
  const kmElec = km * pe;
  const kmComb = km - kmElec;
  const litros = kmComb * (c.l_100 || 0) / 100;
  const kwhs = kmElec * (c.kwh_100 || 0) / 100;
  return {
    km, litros: Math.round(litros), kwh: Math.round(kwhs), proporcion_electrica: pe,
    combustible_ars: Math.round(litros * litro), electricidad_ars: Math.round(kwhs * kwh),
    total_ars: Math.round(litros * litro + kwhs * kwh)
  };
}

export function jurisdiccion(perfil, params) {
  return params.patente.jurisdicciones.find(j => j.id === (perfil.jurisdiccion || params.patente.jurisdiccion_default))
    || params.patente.jurisdicciones[0];
}

export function calcularCosto(vehiculo, perfil, params, precios = {}) {
  const anios = perfil.anios || ANIOS;
  const usado = perfil.condicion === "usado" ? (perfil.anios_uso || 2) : 0;
  const precio = usado ? precioUsadoArs(vehiculo, usado, params, precios) : precioArs(vehiculo, params, precios);
  const curva = curvaDepreciacion(vehiculo, params);
  const jur = jurisdiccion(perfil, params);
  const alic = perfil.alicuota_patente ?? jur.alicuota_anual;
  const beneficio = jur.beneficio?.[vehiculo.tecnologia];
  const segPct = params.seguro.porcentaje_anual[vehiculo.tecnologia] ?? 0.035;
  const nivel = nivelMantenimiento(vehiculo.puntajes?.mantenimiento);
  const mantBase = params.mantenimiento.ars_anual_por_nivel[String(nivel)];
  const energia = energiaAnual(vehiculo, perfil, params);
  const factorKm = energia.km / params.mantenimiento.km_referencia;

  const filas = [];
  let valorInicio = precio.ars;
  const tot = { energia: 0, patente: 0, seguro: 0, mantenimiento: 0, depreciacion: 0 };
  for (let i = 0; i < anios; i++) {
    // Para un usado, la curva sigue desde la antigüedad actual.
    const idx = Math.min(usado + i, curva.length - 1);
    const idxPrev = usado + i - 1;
    const factorFin = curva[idx];
    const factorIni = idxPrev < 0 ? 1 : curva[Math.min(idxPrev, curva.length - 1)];
    const base0 = usado ? precio.ars / factorIni : precio.ars; // precio 0km equivalente
    valorInicio = Math.round(base0 * factorIni);
    const valorFin = Math.round(base0 * factorFin);
    // Beneficio de patente: sólo aplica a 0km (los años de radicación cuentan desde el patentamiento).
    const anioRadicacion = usado + i;
    const proporcionPaga = beneficio && anioRadicacion < beneficio.length ? beneficio[anioRadicacion] : 1;
    const patente = Math.round(valorInicio * alic * proporcionPaga);
    const seguro = Math.round(valorInicio * segPct);
    const mantenimiento = Math.round(mantBase * factorKm * (1 + 0.08 * anioRadicacion));
    const depreciacion = valorInicio - valorFin;
    filas.push({ anio: i + 1, valor_inicio: valorInicio, valor_fin: valorFin, energia: energia.total_ars, patente, patente_proporcion: proporcionPaga, seguro, mantenimiento, depreciacion });
    tot.energia += energia.total_ars; tot.patente += patente; tot.seguro += seguro; tot.mantenimiento += mantenimiento; tot.depreciacion += depreciacion;
  }
  const costoUso = tot.energia + tot.patente; // la definición del hilo
  const costoTotal = costoUso + tot.seguro + tot.mantenimiento + tot.depreciacion;
  return {
    vehiculo_id: vehiculo.id, precio, anios, km_anio: energia.km, energia, jurisdiccion: jur.nombre,
    totales: { ...tot, costo_uso: costoUso, costo_total: costoTotal, por_mes: Math.round(costoTotal / (anios * 12)), por_km: Math.round(costoTotal / (energia.km * anios)) },
    filas
  };
}

export function formatoArs(n) {
  if (n == null || isNaN(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e6) return "$ " + (n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + " M";
  return "$ " + Math.round(n).toLocaleString("es-AR");
}

export function formatoUsd(n) {
  return "USD " + Math.round(n).toLocaleString("es-AR");
}
