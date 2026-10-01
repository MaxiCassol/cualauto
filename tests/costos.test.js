import test from "node:test";
import assert from "node:assert/strict";
import { calcularCosto, proporcionElectrica, kmAnio } from "../shared/costos.js";
import { cargarVehiculos, cargarParams } from "../server/services/catalogo.js";

const vehiculos = cargarVehiculos();
const params = cargarParams();
const perfilHilo = { km_dia: 90, dias_semana: 5, viajes_largos_km_anio: 400, carga_casa: true, jurisdiccion: "caba", tarifa_id: "plena" };

test("el perfil del hilo suma cerca de 22.000 km al año", () => {
  assert.ok(Math.abs(kmAnio(perfilHilo) - 22000) < 500);
});

test("un PHEV con carga en casa hace la mayor parte del día en eléctrico", () => {
  const b10 = vehiculos.find(v => v.id === "leapmotor-b10-reev");
  const pe = proporcionElectrica(b10, perfilHilo);
  assert.ok(pe > 0.85 && pe <= 1, "proporción eléctrica " + pe);
  assert.ok(proporcionElectrica(b10, { ...perfilHilo, carga_casa: false }) < 0.1);
});

test("híbrido y enchufable cuestan menos de usar que el naftero, como en el hilo", () => {
  const hrv = calcularCosto(vehiculos.find(v => v.id === "honda-hrv"), perfilHilo, params);
  const zs = calcularCosto(vehiculos.find(v => v.id === "mg-zs-hybrid"), perfilHilo, params);
  const b10 = calcularCosto(vehiculos.find(v => v.id === "leapmotor-b10-reev"), perfilHilo, params);
  assert.ok(zs.totales.costo_uso < hrv.totales.costo_uso);
  assert.ok(b10.totales.costo_uso < zs.totales.costo_uso);
  const ahorroHev = 1 - zs.totales.costo_uso / hrv.totales.costo_uso;
  const ahorroPhev = 1 - b10.totales.costo_uso / hrv.totales.costo_uso;
  assert.ok(ahorroHev > 0.2 && ahorroHev < 0.55, "ahorro HEV " + ahorroHev);
  assert.ok(ahorroPhev > 0.35 && ahorroPhev < 0.75, "ahorro PHEV " + ahorroPhev);
});

test("en CABA el híbrido no paga patente los dos primeros años y el eléctrico ninguno", () => {
  const zs = calcularCosto(vehiculos.find(v => v.id === "mg-zs-hybrid"), perfilHilo, params);
  assert.equal(zs.filas[0].patente, 0);
  assert.equal(zs.filas[1].patente, 0);
  assert.ok(zs.filas[2].patente > 0);
  const bev = calcularCosto(vehiculos.find(v => v.id === "byd-yuan-pro"), perfilHilo, params);
  assert.equal(bev.totales.patente, 0);
});

test("un usado arranca más barato y el beneficio de patente sigue desde su año de radicación", () => {
  const v = vehiculos.find(v => v.id === "toyota-corolla-hev");
  const nuevo = calcularCosto(v, perfilHilo, params);
  const usado = calcularCosto(v, { ...perfilHilo, condicion: "usado", anios_uso: 2 }, params);
  assert.ok(usado.precio.ars < nuevo.precio.ars);
  assert.ok(usado.filas[0].patente > 0, "un usado de 2 años ya está en el 3er año de radicación");
  assert.ok(usado.totales.depreciacion < nuevo.totales.depreciacion);
});
