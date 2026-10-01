# cuálauto

Asesor independiente para responder una pregunta simple: **¿qué auto me conviene comprar en Argentina?**

Sigue el mismo camino que un comprador informado en 2026:

1. **Primero la tecnología** (nafta, híbrido, enchufable, eléctrico) según km por día, carga en casa, viajes largos y dónde patentás.
2. **Después el costo real de tenerlo 5 años**: energía + patente (con el régimen diferencial de CABA), y opcionalmente seguro, mantenimiento y pérdida de valor.
3. **Recién ahí los modelos**, puntuados con criterios explícitos y pesos que el usuario mueve (precio, marca/red, autonomía, practicidad, equipamiento, mantenimiento, reventa) más un criterio que los números no cubren: **cómo va con vos**. Imagen buscada (pasar desapercibido o hacerse notar), tamaño cómodo, carácter del auto y momento de vida (familia, en pareja, solo/a y con ganas de disfrutarlo, trabajo con clientes, herramienta de empresa, perfil bajo) ajustan plazas, pesos sugeridos y puntaje, sin pedirle explicaciones a nadie. Mostramos la brecha entre puestos: cuando es menor a un punto, el ranking sirve para elegir a cuáles ir a ver.
4. **Lo que la web no decide**: checklist de concesionaria y test drive, con casilleros para anotar el precio real de cada cotización.

Sin vendedores, sin comisiones, sin links a concesionarias.

## Estructura

```
server/            Express: API + estáticos
  index.js         arranque, seguridad, rate limit
  routes/api.js    /api/vehiculos, /api/recomendar, /api/costo/:id, /api/health
  services/        catálogo, adaptador InfoAuto, servicio de precios con caché
shared/            motor de cálculo compartido (se ejecuta igual en Node y en el navegador)
  costos.js        costo a 5 años, precios 0km y usados, depreciación
  recomendador.js  tecnología recomendada, filtro, ranking y lectura de la brecha
public/            frontend sin framework: index.html, styles.css, app.js
data/
  vehicles.json    catálogo: 56 modelos, 24 marcas (editable a mano)
  params.json      combustible, tarifas eléctricas, patente por jurisdicción, seguro, mantenimiento, curvas de depreciación, pesos
tests/             node:test (motor de cálculo y recomendador)
scripts/           validar catálogo, construir preview de un solo archivo, herramientas InfoAuto
deploy/            nginx + script de instalación del VPS
.github/workflows/ CI (test + build) y deploy por SSH a producción
```

## Correr en local (Windows)

```powershell
git clone <tu-repo> cualauto
cd cualauto
npm install
copy .env.example .env      # completá INFOAUTO_USER / INFOAUTO_PASS si los tenés
npm run dev                 # http://localhost:3000
npm test
```

`npm run build:preview` genera `dist/preview.html`: toda la web en un archivo, sin servidor, con el catálogo embebido. Se abre con doble click y sirve para mostrar el producto o publicarlo en cualquier hosting estático.

## InfoAuto

Con `INFOAUTO_USER` y `INFOAUTO_PASS` en `.env`, el servidor:

- al arrancar y cada `INFOAUTO_REFRESH_HOURS` (24 por defecto) busca cada modelo por `infoauto.marca` + `infoauto.grupo`, elige la versión vigente más parecida a `version` y guarda el precio de lista y los precios de usados por año en `data/prices-cache.json`;
- muestra "Precios de lista tomados de InfoAuto" en la web y usa esos valores en todos los cálculos.

Para fijar una versión exacta, buscá su `codia` y cargalo en `vehicles.json`:

```bash
node scripts/infoauto-buscar.mjs              # lista marcas
node scripts/infoauto-buscar.mjs BYD          # grupos de la marca
node scripts/infoauto-buscar.mjs BYD "ATTO 2" # versiones con codia y precio de lista
node scripts/refresh-prices.mjs               # fuerza una actualización y avisa qué modelos quedaron sin precio
```

Las rutas de la API están en `server/services/infoauto.js` (`RUTAS`); si tu contrato usa otra versión, se ajustan ahí.

`POST /api/precios/refrescar` con cabecera `x-admin-token: <ADMIN_TOKEN>` fuerza el refresco desde afuera (definí `ADMIN_TOKEN` en `.env`).

## Fotos de los modelos

Cada modelo tiene una foto de [Wikimedia Commons](https://commons.wikimedia.org) con licencia libre (CC0, CC BY o CC BY-SA), guardada en `public/img/autos/<id>.jpg`. Autor, licencia y enlace quedan en `data/fotos.json`, y la ficha los muestra debajo de la foto: CC BY y CC BY-SA exigen ese crédito, no lo saques. Si un modelo no tiene foto o no carga, se ve un dibujo de su carrocería con el color de la tecnología.

```powershell
$env:NODE_EXTRA_CA_CERTS="C:ProgramDataAVGAntiviruswscert.pem"   # sólo si un antivirus intercepta HTTPS
node scripts/fotos-commons.mjs                # busca foto para los modelos que no tienen
node scripts/fotos-commons.mjs byd-dolphin-mini   # rehace uno
```

Para elegir una foto a mano, poné el título exacto del archivo en `data/fotos-manual.json` (`{ "<id>": "File:Nombre.jpg" }`) y volvé a correr el script. Commons limita las consultas: el script espera entre pedidos y reintenta.

## Dólar del día

`server/services/dolar.js` consulta cada hora [DolarAPI](https://dolarapi.com) (gratis, sin clave), toma el promedio entre compra y venta del tipo elegido (`DOLAR_TIPO`, blue por defecto) y lo inyecta en `tipo_cambio_ars_usd`. Toda la web muestra los precios en dólares y en pesos con ese valor, y al pie indica cotización, hora y fuente. Si la API falla, se mantiene el último valor o el de `params.json`.

## Editar el catálogo

`data/vehicles.json` tiene un objeto por modelo con ficha, consumos, autonomía eléctrica, garantía, puntajes (1–10; reventa 1–5), estrellas Latin NCAP, pros y contras. `npm run check` valida ids únicos, rangos y campos obligatorios; corre en CI antes de cada deploy.

`data/params.json` concentra todos los supuestos económicos. Precio de nafta, diésel y tipo de cambio también se pueden pisar con variables de entorno (`PRECIO_NAFTA_ARS`, `PRECIO_DIESEL_ARS`, `TIPO_CAMBIO_ARS_USD`) sin tocar el archivo.

## Despliegue en el VPS de Hostinger

Una sola vez, en el VPS (plantilla Ubuntu con Node):

```bash
export REPO=git@github.com:usuario/cualauto.git
curl -fsSL https://raw.githubusercontent.com/usuario/cualauto/main/deploy/setup-vps.sh | bash -s cualauto.com.ar
```

El script instala pm2, nginx y certbot, clona el repo en `/var/www/cualauto`, arranca la app con `ecosystem.config.cjs` y configura el proxy con HTTPS. Después editá `/var/www/cualauto/.env` y corré `pm2 restart cualauto`.

### CI/CD con GitHub Actions

- `CI` corre en cada push y PR: `npm run check`, `npm test`, `npm run build:preview` (el preview queda como artefacto descargable).
- `Deploy a VPS` corre cuando CI termina en verde sobre `main` (o a mano desde Actions): entra por SSH, hace `git reset --hard origin/main`, `npm ci --omit=dev`, recarga pm2 y verifica `/api/health`.

Secrets a cargar en el repo (Settings → Secrets → Actions):

| Secret | Valor |
| --- | --- |
| `VPS_HOST` | IP o dominio del VPS |
| `VPS_USER` | usuario SSH (con permisos sobre la carpeta) |
| `VPS_SSH_KEY` | clave privada dedicada al deploy (la pública va en `~/.ssh/authorized_keys` del VPS) |
| `VPS_PORT` | opcional, 22 por defecto |
| `VPS_PATH` | `/var/www/cualauto` |

## Decisiones de diseño

- **Sin framework ni build para el frontend**: HTML, CSS y ES modules. Cero dependencias en el cliente; carga en un segundo desde un VPS chico.
- **Un solo motor de cálculo** (`shared/`) que corre en el servidor y en el navegador: el ranking se recalcula al instante cuando el usuario mueve un peso, y la API devuelve exactamente lo mismo.
- **Supuestos a la vista**: la página "Cómo calculamos" lee `params.json` en vivo, así nunca queda desactualizada respecto de lo que calcula la app.
- **Tono**: sin urgencias, sin "comprá ahora", sin links a concesionarias. El producto termina donde empieza la decisión real: el test drive.

## Próximos pasos sugeridos

- Cargar los `codia` de InfoAuto de cada modelo y sumar las versiones intermedias.
- Agregar las alícuotas de patente reales de cada provincia (hoy CABA, PBA y un promedio).
- Un pequeño panel de administración para editar fichas sin tocar JSON.
- Compartir un resultado por link (el perfil cabe en la URL).
