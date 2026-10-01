// Valida el catálogo antes de desplegar: campos obligatorios, ids únicos, rangos.
import { cargarVehiculos, cargarParams } from "../server/services/catalogo.js";
const v = cargarVehiculos(); const p = cargarParams();
const errores = [];
const ids = new Set();
const tec = ["nafta", "diesel", "hev", "phev", "bev"];
for (const x of v) {
  if (ids.has(x.id)) errores.push(`id duplicado ${x.id}`); ids.add(x.id);
  for (const k of ["marca", "modelo", "version", "segmento", "tecnologia", "precio_ref_usd", "plazas", "consumo", "puntajes", "pros", "contras", "usos", "infoauto"]) if (x[k] == null) errores.push(`${x.id}: falta ${k}`);
  if (!tec.includes(x.tecnologia)) errores.push(`${x.id}: tecnología inválida`);
  if (x.precio_ref_usd < 5000 || x.precio_ref_usd > 200000) errores.push(`${x.id}: precio fuera de rango`);
  for (const k of ["respaldo", "practicidad", "equipamiento", "mantenimiento"]) if (!(x.puntajes[k] >= 1 && x.puntajes[k] <= 10)) errores.push(`${x.id}: puntaje ${k} fuera de 1-10`);
  if (!(x.puntajes.reventa >= 1 && x.puntajes.reventa <= 5)) errores.push(`${x.id}: reventa fuera de 1-5`);
  if (["phev", "bev"].includes(x.tecnologia) && !x.consumo.autonomia_electrica_km) errores.push(`${x.id}: falta autonomía eléctrica`);
  if (!x.estilo || !(x.estilo.presencia >= 1 && x.estilo.presencia <= 10) || !(x.estilo.tamano >= 1 && x.estilo.tamano <= 5) || !x.estilo.caracter?.length) errores.push(`${x.id}: estilo incompleto`);
  if (x.tecnologia !== "bev" && !x.consumo.l_100) errores.push(`${x.id}: falta consumo l/100`);
}
const sumaPesos = p.criterios.reduce((a, c) => a + c.peso, 0);
if (sumaPesos !== 100) errores.push(`los pesos por defecto suman ${sumaPesos}, no 100`);
if (errores.length) { console.error(errores.join("\n")); process.exit(1); }
console.log(`catálogo ok: ${v.length} modelos, ${new Set(v.map(x => x.marca)).size} marcas`);
