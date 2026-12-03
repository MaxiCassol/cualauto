import test from "node:test";
import assert from "node:assert/strict";
import { cuotaFrancesa, simularFinanciacion, mesesRecupero, valorPermuta } from "../shared/financiacion.js";

test("cuota francesa: sin interés divide en partes iguales y con interés sube", () => {
  assert.equal(Math.round(cuotaFrancesa(1200, 0, 12)), 100);
  const c = cuotaFrancesa(10_000_000, 60, 36);
  assert.ok(c > 10_000_000 / 36 && c < 10_000_000 / 36 * 2.2, "cuota " + c);
});

test("financiar conviene cuando la tasa real es negativa", () => {
  const barato = simularFinanciacion({ precio: 40_000_000, anticipoPct: 30, meses: 36, tnaPct: 30, inflacionPct: 60 });
  assert.ok(barato.conviene_financiar && barato.valor_hoy < 40_000_000);
  const caro = simularFinanciacion({ precio: 40_000_000, anticipoPct: 30, meses: 36, tnaPct: 90, inflacionPct: 20 });
  assert.ok(!caro.conviene_financiar && caro.valor_hoy > 40_000_000);
  assert.equal(barato.anticipo, 12_000_000);
  assert.ok(barato.total > 40_000_000);
});

test("meses de recupero", () => {
  assert.equal(mesesRecupero({ precioA: 30e6, costoUsoAnualA: 5e6, precioB: 36e6, costoUsoAnualB: 2.6e6 }), 30);
  assert.equal(mesesRecupero({ precioA: 30e6, costoUsoAnualA: 5e6, precioB: 28e6, costoUsoAnualB: 4e6 }), 0);
  assert.equal(mesesRecupero({ precioA: 30e6, costoUsoAnualA: 3e6, precioB: 36e6, costoUsoAnualB: 4e6 }), null);
});

test("valor de permuta baja con los años y con los km", () => {
  const curva = [0.85, 0.78, 0.72, 0.66, 0.61];
  const dos = valorPermuta({ precio0km: 40e6, curva, anios: 2, km: 30000 });
  assert.equal(dos.particular, Math.round(40e6 * 0.78));
  const muchosKm = valorPermuta({ precio0km: 40e6, curva, anios: 2, km: 80000 });
  assert.ok(muchosKm.particular < dos.particular && muchosKm.ajuste_km === -10);
  assert.ok(dos.agencia < dos.particular);
  const viejo = valorPermuta({ precio0km: 40e6, curva, anios: 9, km: 150000 });
  assert.ok(viejo.particular > 0 && viejo.particular < dos.particular);
});
