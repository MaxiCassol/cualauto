# cuálauto

Asesor independiente para responder una pregunta simple: **¿qué auto me conviene comprar en Argentina?**

Sigue el mismo camino que un comprador informado en 2026:

1. **Primero la tecnología** (nafta, híbrido, enchufable, eléctrico) según km por día, carga en casa, viajes largos y dónde patentás.
2. **Después el costo real de tenerlo 5 años**: energía + patente (con el régimen diferencial de CABA), y opcionalmente seguro, mantenimiento y pérdida de valor.
3. **Recién ahí los modelos**, puntuados con criterios explícitos y pesos que el usuario mueve (precio, marca/red, autonomía, practicidad, equipamiento, mantenimiento, reventa) más un criterio que los números no cubren: **cómo va con vos**. Imagen buscada (pasar desapercibido o hacerse notar), tamaño cómodo, carácter del auto y momento de vida (familia, en pareja, solo/a y con ganas de disfrutarlo, trabajo con clientes, herramienta de empresa, perfil bajo) ajustan plazas, pesos sugeridos y puntaje, sin pedirle explicaciones a nadie. Mostramos la brecha entre puestos: cuando es menor a un punto, el ranking sirve para elegir a cuáles ir a ver.
4. **Lo que la web no decide**: checklist de concesionaria y test drive, con casilleros para anotar el precio real de cada cotización.

Sin vendedores, sin comisiones, sin links a concesionarias.

## Cómo está armado

Es un **sitio estático**: no necesita servidor. El build genera un solo `index.html` con el CSS, el JavaScript, el catálogo, los parámetros, los precios y el dólar embebidos. Todo el cálculo corre en el navegador del usuario; nada de lo que carga sale de su dispositivo.

```
public/            frontend sin framework: index.html, styles.css, app.js
shared/            motor de cálculo
  costos.js        costo a 5 años, precios 0km y usados, depreciación
  recomendador.js  tecnología recomendada, filtro, ranking, afinidad y lectura de la brecha
data/
  vehicles.json    catálogo: 56 modelos, 24 marcas, con ficha, puntajes y estilo (editable a mano)
  params.json      combustible, tarifas eléctricas, patente, seguro, mantenimiento, depreciación, pesos, momentos de vida
scripts/
  build-site.mjs        construye dist/ (index.html + 404.html)
  actualizar-datos.mjs  baja precios de InfoAuto y el dólar del día antes de cada publicación
  validate-data.mjs     valida el catálogo
  infoauto-buscar.mjs   busca codias en InfoAuto
tests/             node:test (motor de cálculo, recomendador, dólar)
server/            opcional: Express con la misma lógica como API (ver abajo)
.github/workflows/publicar.yml   prueba, actualiza datos, construye y publica en GitHub Pages
```

## Correr en local (Windows)

```powershell
npm install
npm run build          # genera dist/index.html
start dist\index.html  # se abre con doble click, sin servidor
npm test
```

`npm run datos` actualiza `data/dolar.json` y, si hay credenciales de InfoAuto en `.env`, `data/prices-cache.json`; el siguiente `npm run build` los embebe.

## Publicar en GitHub Pages (gratis)

1. Subí el repo a GitHub. En *Settings → Pages → Source* elegí **GitHub Actions**.
2. En *Settings → Secrets and variables → Actions* cargá `INFOAUTO_USER` e `INFOAUTO_PASS` (secrets). Opcional: la variable `DOLAR_TIPO` (`blue` por defecto; `oficial`, `mep`, `ccl`).
3. Cada push a `main` y cada día a las 06:00 (hora Argentina) el workflow corre tests, baja precios y dólar, construye y publica.

Dominio propio: creá un archivo `CNAME` en la raíz con `cualauto.com.ar`, apuntá en NIC Argentina un registro `A` a las IP de GitHub Pages (185.199.108.153, .109.153, .110.153, .111.153) y `www` como `CNAME` a `<usuario>.github.io`. En *Settings → Pages* activá *Enforce HTTPS* cuando el certificado esté listo (suele tardar menos de una hora).

## Dólar del día

`actualizar-datos.mjs` consulta [DolarAPI](https://dolarapi.com) (gratis, sin clave) y embebe el promedio compra/venta en el build. Además, el navegador vuelve a pedirlo al abrir la página, así el valor es el del momento aunque la última publicación sea de la mañana. Si falla, queda el embebido; si tampoco está, el de `params.json`.

## InfoAuto

Con `INFOAUTO_USER` y `INFOAUTO_PASS` (en `.env` local o como secrets en GitHub), `actualizar-datos.mjs` busca cada modelo por `infoauto.marca` + `infoauto.grupo`, elige la versión vigente más parecida a `version` y guarda precio de lista y precios de usados por año en `data/prices-cache.json`. La web pasa a mostrar "Precios de lista tomados de InfoAuto".

Para fijar una versión exacta, buscá su `codia` y cargalo en `vehicles.json`:

```bash
node scripts/infoauto-buscar.mjs              # lista marcas
node scripts/infoauto-buscar.mjs BYD          # grupos de la marca
node scripts/infoauto-buscar.mjs BYD "ATTO 2" # versiones con codia y precio de lista
```

Las rutas de la API están en `server/services/infoauto.js` (`RUTAS`); si tu contrato usa otra versión, se ajustan ahí.

## Editar el catálogo

`data/vehicles.json` tiene un objeto por modelo con ficha, consumos, autonomía eléctrica, garantía, puntajes (1–10; reventa 1–5), estilo (presencia, tamaño, carácter), estrellas Latin NCAP, pros y contras. `npm run check` valida ids únicos, rangos y campos obligatorios; corre antes de cada publicación.

`data/params.json` concentra los supuestos económicos y los "momentos de vida" del asesor.

## Servidor opcional

`server/` tiene la misma lógica expuesta como API Express (`/api/vehiculos`, `/api/recomendar`, `/api/costo/:id`, `/api/dolar`) con refresco automático de InfoAuto y dólar. No hace falta para publicar; queda para cuando se necesite backend (perfiles guardados, panel de edición, estadísticas). Se arranca con `npm run server` y se despliega con pm2 detrás de nginx en cualquier VPS con Node.

## Decisiones de diseño

- **Sin framework, sin servidor**: HTML, CSS y JavaScript plano en un solo archivo de ~130 KB. Cero dependencias en el cliente, cero infraestructura que mantener.
- **Un solo motor de cálculo** (`shared/`): el ranking se recalcula al instante cuando el usuario mueve un peso; el mismo código sirve para la API opcional.
- **Supuestos a la vista**: la página "Cómo calculamos" lee `params.json` en vivo, así nunca queda desactualizada respecto de lo que calcula la app.
- **Tono**: sin urgencias, sin "comprá ahora", sin links a concesionarias. El producto termina donde empieza la decisión real: el test drive.

## Próximos pasos sugeridos

- Cargar los `codia` de InfoAuto de cada modelo y sumar las versiones intermedias.
- Agregar las alícuotas de patente reales de cada provincia (hoy CABA, PBA y un promedio).
- Un pequeño panel de administración para editar fichas sin tocar JSON.
- Compartir un resultado por link (el perfil cabe en la URL).
