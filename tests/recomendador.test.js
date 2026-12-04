import test from "node:test";
import assert from "node:assert/strict";
import { recomendarTecnologia, filtrar, rankear, lecturaBrecha } from "../shared/recomendador.js";
import { cargarVehiculos, cargarParams } from "../server/services/catalogo.js";
import { sanearPerfil } from "../server/routes/api.js";

const vehiculos = cargarVehiculos();
const params = cargarParams();
const perfilHilo = sanearPerfil({ presupuesto_usd: 30000, km_dia: 90, viajes_largos_km_anio: 2000, carga_casa: true, jurisdiccion: "caba", plazas: 5 });

test("con carga en casa y 90 km diarios, el enchufable o el eléctrico encabezan", () => {
  const t = recomendarTecnologia(perfilHilo);
  assert.ok(["phev", "bev"].includes(t[0].id), t[0].id);
});

test("sin carga en casa el híbrido convencional gana y el eléctrico queda último", () => {
  const t = recomendarTecnologia({ ...perfilHilo, carga_casa: false });
  assert.equal(t[0].id, "hev");
  assert.equal(t[t.length - 1].id, "bev");
});

test("el filtro respeta presupuesto con tolerancia y plazas", () => {
  const c = filtrar(vehiculos, perfilHilo, params);
  assert.ok(c.length > 10);
  assert.ok(c.every(v => v.precio_ref_usd <= 30000 * 1.2));
  const siete = filtrar(vehiculos, { ...perfilHilo, plazas: 7, presupuesto_usd: 45000 }, params);
  assert.ok(siete.every(v => v.plazas >= 7));
});

test("el ranking de enchufables queda parejo, como encontró el hilo", () => {
  const phev = filtrar(vehiculos, { ...perfilHilo, tecnologias: ["phev"] }, params);
  const { ranking, brecha } = rankear(phev, perfilHilo, params, {});
  assert.ok(ranking.length >= 10, "enchufables en presupuesto: " + ranking.length);
  assert.ok(brecha < 2.5, "brecha " + brecha);
  assert.ok(ranking.every(r => r.puntaje >= 0 && r.puntaje <= 10));
  assert.ok(ranking[0].puesto === 1);
  assert.ok(typeof lecturaBrecha(ranking) === "string");
});

test("los pesos cambian el orden", () => {
  const c = filtrar(vehiculos, perfilHilo, params);
  const a = rankear(c, perfilHilo, params, { respaldo: 60 }).ranking[0].id;
  const b = rankear(c, perfilHilo, params, { respaldo: 0, precio: 60 }).ranking[0].id;
  assert.notEqual(a, b);
});

test("la afinidad separa al que quiere perfil bajo del que quiere hacerse notar", () => {
  const c = filtrar(vehiculos, perfilHilo, params);
  const bajo = rankear(c, { ...perfilHilo, imagen: 1, momento: "perfil_bajo" }, params, { afinidad: 50 }).ranking[0].vehiculo.estilo.presencia;
  const alto = rankear(c, { ...perfilHilo, imagen: 3, momento: "solo", caracter: ["deportivo"] }, params, { afinidad: 50 }).ranking[0].vehiculo.estilo.presencia;
  assert.ok(bajo <= 4 && alto >= 7, `presencia bajo ${bajo}, alto ${alto}`);
});

test("familia con chicos exige 5 plazas y sin datos de estilo la afinidad es neutra", () => {
  const r = rankear(filtrar(vehiculos, perfilHilo, params), { ...perfilHilo, imagen: 0 }, params, {});
  assert.ok(r.ranking.every(x => x.puntajes.afinidad === 6));
  assert.ok(params.momentos.find(m => m.id === "familia").plazas >= 5);
});

test("el uso secundario no descarta modelos pero premia a los que también lo cubren", () => {
  const perfil = { ...perfilHilo, uso: "ciudad", uso_secundario: "ruta" };
  const c = filtrar(vehiculos, perfil, params);
  assert.ok(c.some(v => !v.usos.includes("ruta")), "no debe filtrar por el secundario");
  const { ranking } = rankear(c, perfil, params, { practicidad: 50 });
  const conRuta = ranking.find(r => r.vehiculo.usos.includes("ruta"));
  const sinRuta = ranking.find(r => !r.vehiculo.usos.includes("ruta") && r.vehiculo.puntajes.practicidad === conRuta.vehiculo.puntajes.practicidad);
  if (sinRuta) assert.ok(conRuta.puntajes.practicidad > sinRuta.puntajes.practicidad);
  assert.ok(conRuta.va_con_vos.some(x => x.includes("ruta")));
});
