import { Router } from "express";
import { recomendarTecnologia, filtrar, rankear, lecturaBrecha } from "../../shared/recomendador.js";
import { calcularCosto } from "../../shared/costos.js";

export function crearApi({ vehiculos, params: base, precios, dolar, fotos = {} }) {
  const r = Router();
  // Los parámetros llevan el dólar del día: todo el motor convierte con el mismo valor que ve el usuario.
  const params = () => { const d = dolar.get(); return { ...base, tipo_cambio_ars_usd: d.promedio, dolar: d }; };

  r.get("/health", (req, res) => res.json({ ok: true, version: base.version, precios: precios.estado(), dolar: dolar.get() }));

  r.get("/params", (req, res) => res.json(params()));

  r.get("/dolar", (req, res) => res.json(dolar.get()));

  r.get("/vehiculos", (req, res) => {
    const p = precios.get();
    res.json({ vehiculos, precios: p, fuente: precios.estado().fuente, fotos });
  });

  r.get("/vehiculos/:id", (req, res) => {
    const v = vehiculos.find(x => x.id === req.params.id);
    if (!v) return res.status(404).json({ error: "No existe ese modelo" });
    res.json({ vehiculo: v, precio: precios.get()[v.id] || null });
  });

  // Perfil de uso → tecnología recomendada + ranking + costos. Mismo motor que corre en el navegador.
  r.post("/recomendar", (req, res) => {
    const perfil = sanearPerfil(req.body?.perfil || {});
    const pesos = req.body?.pesos || {};
    const tecnologias = recomendarTecnologia(perfil);
    const P = params();
    const candidatos = filtrar(vehiculos, perfil, P, precios.get());
    const { ranking, criterios, brecha } = rankear(candidatos, perfil, P, pesos, precios.get());
    res.json({ perfil, tecnologias, criterios, brecha, dolar: P.dolar, lectura: lecturaBrecha(ranking),
      ranking: ranking.map(x => ({ ...x, vehiculo: { id: x.vehiculo.id, marca: x.vehiculo.marca, modelo: x.vehiculo.modelo, version: x.vehiculo.version, tecnologia: x.vehiculo.tecnologia } })) });
  });

  r.post("/costo/:id", (req, res) => {
    const v = vehiculos.find(x => x.id === req.params.id);
    if (!v) return res.status(404).json({ error: "No existe ese modelo" });
    res.json(calcularCosto(v, sanearPerfil(req.body?.perfil || {}), params(), precios.get()));
  });

  r.post("/precios/refrescar", async (req, res) => {
    if (req.get("x-admin-token") !== process.env.ADMIN_TOKEN || !process.env.ADMIN_TOKEN) return res.status(403).json({ error: "No autorizado" });
    await precios.refrescar();
    res.json(precios.estado());
  });

  return r;
}

function num(v, def, min, max) {
  const n = Number(v);
  if (!isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

export function sanearPerfil(p) {
  return {
    presupuesto_usd: num(p.presupuesto_usd, 30000, 5000, 200000),
    km_dia: num(p.km_dia, 40, 1, 600),
    dias_semana: num(p.dias_semana, 5, 1, 7),
    viajes_largos_km_anio: num(p.viajes_largos_km_anio, 2000, 0, 60000),
    plazas: num(p.plazas, 2, 1, 9),
    uso: ["ciudad", "ruta", "familia", "trabajo", "indistinto"].includes(p.uso) ? p.uso : "indistinto",
    uso_secundario: ["ciudad", "ruta", "familia", "trabajo"].includes(p.uso_secundario) && p.uso_secundario !== p.uso ? p.uso_secundario : "indistinto",
    carga_casa: !!p.carga_casa,
    solar: !!p.solar,
    tarifa_id: typeof p.tarifa_id === "string" ? p.tarifa_id.slice(0, 30) : undefined,
    jurisdiccion: typeof p.jurisdiccion === "string" ? p.jurisdiccion.slice(0, 20) : undefined,
    alicuota_patente: p.alicuota_patente != null ? num(p.alicuota_patente, undefined, 0, 0.1) : undefined,
    condicion: p.condicion === "usado" ? "usado" : "0km",
    anios_uso: num(p.anios_uso, 2, 1, 4),
    tecnologias: Array.isArray(p.tecnologias) ? p.tecnologias.filter(t => ["nafta", "diesel", "hev", "phev", "bev"].includes(t)) : [],
    segmentos: Array.isArray(p.segmentos) ? p.segmentos.slice(0, 10).map(String) : [],
    tolerancia: num(p.tolerancia, 0.2, 0, 1),
    imagen: num(p.imagen, 0, 0, 3),
    tamano: num(p.tamano, 0, 0, 3),
    momento: typeof p.momento === "string" ? p.momento.slice(0, 20) : undefined,
    caracter: Array.isArray(p.caracter) ? p.caracter.slice(0, 9).map(String) : []
  };
}
