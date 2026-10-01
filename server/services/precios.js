// Mantiene en memoria los precios (InfoAuto o vacío) y los refresca cada N horas sin bloquear el servidor.
import { InfoAuto } from "./infoauto.js";

export function crearServicioPrecios(vehiculos, log = console) {
  const infoauto = new InfoAuto();
  let precios = infoauto.leerCache();
  infoauto.estado.vehiculos_con_precio = Object.keys(precios).length;
  const horas = Number(process.env.INFOAUTO_REFRESH_HOURS || 24);

  async function refrescar() {
    try { precios = await infoauto.refrescar(vehiculos, log); }
    catch (e) { log.error("[infoauto] refresh falló:", e.message); }
  }
  if (infoauto.configurado) {
    refrescar();
    setInterval(refrescar, horas * 3600 * 1000).unref();
  }
  return {
    get: () => precios,
    estado: () => ({ ...infoauto.estado, fuente: infoauto.configurado ? "infoauto" : "referencia" }),
    refrescar
  };
}
