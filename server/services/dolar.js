// Cotización del dólar del día desde DolarAPI (https://dolarapi.com, gratis y sin clave).
// Usa el promedio entre compra y venta del tipo elegido (blue por defecto) y cae al valor de params.json si falla.
const TIPOS = { blue: "blue", oficial: "oficial", mep: "bolsa", ccl: "contadoconliqui", cripto: "cripto" };

export function crearServicioDolar(params, log = console, fetchFn = globalThis.fetch) {
  const tipo = process.env.DOLAR_TIPO || "blue";
  const horas = Number(process.env.DOLAR_REFRESH_HOURS || 1);
  let actual = { tipo, compra: null, venta: null, promedio: params.tipo_cambio_ars_usd, fecha: null, fuente: "referencia" };

  async function refrescar() {
    try {
      const res = await fetchFn(`https://dolarapi.com/v1/dolares/${TIPOS[tipo] || tipo}`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const d = await res.json();
      const compra = Number(d.compra), venta = Number(d.venta);
      if (!(compra > 0 && venta > 0)) throw new Error("respuesta inválida");
      actual = { tipo, compra, venta, promedio: Math.round((compra + venta) / 2), fecha: d.fechaActualizacion || new Date().toISOString(), fuente: "dolarapi" };
    } catch (e) {
      log.warn("[dolar] no se pudo actualizar, se mantiene $ " + actual.promedio + ": " + e.message);
    }
    return actual;
  }
  if (process.env.NODE_ENV !== "test") {
    refrescar();
    setInterval(refrescar, horas * 3600 * 1000).unref();
  }
  return { get: () => actual, refrescar };
}
