// Genera dist/preview.html: la web completa en un solo archivo, sin servidor, con el catálogo embebido.
// Las fotos no se embeben: se leen de ../public/img, así que dist/ tiene que quedar junto a public/.
// Sirve para previsualizar, compartir un demo o publicarla como artefacto estático.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { cargarVehiculos, cargarParams, cargarFotos } from "../server/services/catalogo.js";

const sinModulos = (src) => src.replace(/^import .*?;\s*$/gm, "").replace(/^export (default )?/gm, "");
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/styles.css", "utf8");
const js = [readFileSync("shared/costos.js", "utf8"), readFileSync("shared/recomendador.js", "utf8"), readFileSync("public/ilustraciones.js", "utf8"), readFileSync("public/app.js", "utf8")].map(sinModulos).join("\n");
const data = { vehiculos: cargarVehiculos(), params: cargarParams(), precios: {}, fuente: "referencia", fotos: cargarFotos(), fotoBase: "../public/" };

const salida = html
  .replace('<link rel="stylesheet" href="/styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="/app.js"></script>', `<script>window.__DATA__ = ${JSON.stringify(data).replace(/</g, "\\u003c")};</script>\n<script>\n${js}\n</script>`);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/preview.html", salida);
console.log(`dist/preview.html: ${(salida.length / 1024).toFixed(0)} KB`);
