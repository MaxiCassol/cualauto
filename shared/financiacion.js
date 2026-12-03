// Financiación y comparación contado vs. cuotas. Sin dependencias; se usa en el navegador y en los tests.

// Cuota fija (sistema francés). tna en % anual, plazo en meses.
export function cuotaFrancesa(capital, tnaPct, meses) {
  if (!capital || !meses) return 0;
  const i = (tnaPct / 100) / 12;
  if (i === 0) return capital / meses;
  return capital * i / (1 - Math.pow(1 + i, -meses));
}

// Simula un crédito prendario: anticipo, plazo, TNA e inflación esperada.
// Devuelve la cuota, el total pagado, el interés y cuánto "valen hoy" esas cuotas descontadas por inflación.
export function simularFinanciacion({ precio, anticipoPct = 30, meses = 36, tnaPct = 60, inflacionPct = 30 }) {
  const anticipo = Math.round(precio * anticipoPct / 100);
  const capital = precio - anticipo;
  const cuota = cuotaFrancesa(capital, tnaPct, meses);
  const total = anticipo + cuota * meses;
  const interes = total - precio;
  const infM = Math.pow(1 + inflacionPct / 100, 1 / 12) - 1;
  let valorHoy = anticipo;
  for (let k = 1; k <= meses; k++) valorHoy += cuota / Math.pow(1 + infM, k);
  // Tasa real anual aproximada: (1+TNA efectiva)/(1+inflación) - 1
  const tea = Math.pow(1 + (tnaPct / 100) / 12, 12) - 1;
  const tasaReal = (1 + tea) / (1 + inflacionPct / 100) - 1;
  return {
    anticipo, capital, cuota: Math.round(cuota), total: Math.round(total), interes: Math.round(interes),
    valor_hoy: Math.round(valorHoy), ahorro_real: Math.round(precio - valorHoy),
    tea: Math.round(tea * 1000) / 10, tasa_real: Math.round(tasaReal * 1000) / 10,
    conviene_financiar: tasaReal < 0
  };
}

// En cuántos meses el ahorro de uso compensa la diferencia de precio entre dos opciones.
// Devuelve null si la más cara no ahorra nada; 0 si la más eficiente además es más barata.
export function mesesRecupero({ precioA, costoUsoAnualA, precioB, costoUsoAnualB }) {
  const difPrecio = precioB - precioA;             // cuánto más cuesta B
  const ahorroMes = (costoUsoAnualA - costoUsoAnualB) / 12; // cuánto ahorra B por mes
  if (difPrecio <= 0 && ahorroMes >= 0) return 0;
  if (ahorroMes <= 0) return null;
  return Math.ceil(difPrecio / ahorroMes);
}

// Valor estimado de un auto usado a partir del precio 0 km actual, su curva de depreciación y los km recorridos.
// kmRef: km "normales" por año; cada 10.000 km por encima o por debajo mueve el valor un 2 %.
export function valorPermuta({ precio0km, curva, anios, km, kmRef = 15000 }) {
  const a = Math.max(0, Math.min(anios, curva.length));
  const factor = a === 0 ? 0.92 : curva[a - 1];           // un 0 km recién patentado ya perdió ~8 %
  const base = precio0km * factor;
  const excedente = (km || 0) - kmRef * Math.max(1, anios);
  const ajuste = Math.max(-0.25, Math.min(0.1, -0.02 * excedente / 10000));
  const particular = Math.round(base * (1 + ajuste));
  // Una concesionaria toma el usado entre un 10 y un 15 % por debajo de lo que vale entre particulares.
  return { particular, agencia: Math.round(particular * 0.87), factor, ajuste_km: Math.round(ajuste * 100) };
}
