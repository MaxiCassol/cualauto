import express from "express";
import helmet from "helmet";
import compression from "compression";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cargarVehiculos, cargarParams, cargarFotos } from "./services/catalogo.js";
import { crearServicioPrecios } from "./services/precios.js";
import { crearServicioDolar } from "./services/dolar.js";
import { crearApi } from "./routes/api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 3000);

const vehiculos = cargarVehiculos();
const params = cargarParams();
const fotos = cargarFotos();
const precios = crearServicioPrecios(vehiculos);
const dolar = crearServicioDolar(params);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(compression());
app.use(express.json({ limit: "50kb" }));

// Límite simple por IP para la API (sin dependencias): 120 req/min.
const ventanas = new Map();
app.use("/api", (req, res, next) => {
  const ip = req.ip;
  const ahora = Date.now();
  const w = ventanas.get(ip) || { inicio: ahora, n: 0 };
  if (ahora - w.inicio > 60000) { w.inicio = ahora; w.n = 0; }
  w.n++;
  ventanas.set(ip, w);
  if (w.n > 120) return res.status(429).json({ error: "Demasiadas solicitudes, esperá un minuto" });
  next();
});

app.use("/api", crearApi({ vehiculos, params, precios, dolar, fotos }));

const estaticos = { maxAge: process.env.NODE_ENV === "production" ? "1h" : 0, etag: true };
app.use("/shared", express.static(path.join(RAIZ, "shared"), estaticos));
app.use(express.static(path.join(RAIZ, "public"), estaticos));
app.get("*", (req, res) => res.sendFile(path.join(RAIZ, "public", "index.html")));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Error interno" });
});

app.listen(PORT, () => console.log(`cuálauto escuchando en http://localhost:${PORT} · precios: ${precios.estado().fuente} · dólar: ${dolar.get().fuente}`));
