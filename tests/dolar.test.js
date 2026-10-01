import test from "node:test";
import assert from "node:assert/strict";
import { crearServicioDolar } from "../server/services/dolar.js";
process.env.NODE_ENV = "test";
const params = { tipo_cambio_ars_usd: 1450 };
const silencio = { warn() {}, info() {} };

test("toma el promedio compra/venta de DolarAPI", async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => ({ compra: 1480, venta: 1500, fechaActualizacion: "2026-09-28T13:00:00.000Z" }) });
  const d = await crearServicioDolar(params, silencio, fakeFetch).refrescar();
  assert.equal(d.promedio, 1490); assert.equal(d.fuente, "dolarapi");
});

test("si la API falla, mantiene el valor de referencia", async () => {
  const fakeFetch = async () => { throw new Error("sin red"); };
  const d = await crearServicioDolar(params, silencio, fakeFetch).refrescar();
  assert.equal(d.promedio, 1450); assert.equal(d.fuente, "referencia");
});
