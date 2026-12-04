// Adaptador InfoAuto. Trae precios de lista (0km) y de usados por año, los cachea en data/prices-cache.json
// y los expone como { [vehiculo_id]: { lista_ars, usados: { [anio]: ars }, actualizado, codia } }.
// Si no hay credenciales, no hace nada y la app usa los precios de referencia del catálogo.
//
// Los endpoints siguen la API documentada de InfoAuto: base https://api.infoauto.com.ar/cars, autenticación en
// /auth/* y datos públicos en /pub/*. Si tu contrato usa otra versión, ajustá RUTAS o INFOAUTO_BASE_URL.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./catalogo.js";

const CACHE = path.join(DATA_DIR, "prices-cache.json");
const RUTAS = {
  login: "/auth/login",
  refresh: "/auth/refresh",
  marcas: "/pub/brands/",
  grupos: (marcaId) => `/pub/brands/${marcaId}/groups/`,
  modelos: (marcaId, grupoId) => `/pub/brands/${marcaId}/groups/${grupoId}/models/`,
  modelo: (codia) => `/pub/models/${codia}/`,
  precios: (codia) => `/pub/models/${codia}/prices/`,
  precioLista: (codia) => `/pub/models/${codia}/list_price/`
};

const norm = (s) => (s || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export class InfoAuto {
  constructor(env = process.env) {
    this.base = (env.INFOAUTO_BASE_URL || "https://api.infoauto.com.ar/cars").replace(/\/(pub\/?)?$/, "");
    this.user = env.INFOAUTO_USER;
    this.pass = env.INFOAUTO_PASS;
    this.token = null;
    this.tokenExp = 0;
    this.estado = { configurado: !!(this.user && this.pass), ultimo_refresh: null, ultimo_error: null, vehiculos_con_precio: 0 };
  }

  get configurado() { return this.estado.configurado; }

  async login() {
    const res = await fetch(this.base + RUTAS.login, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${this.user}:${this.pass}`).toString("base64") }
    });
    if (!res.ok) throw new Error(`InfoAuto login ${res.status}`);
    const data = await res.json();
    this.token = data.access_token;
    this.tokenExp = Date.now() + 50 * 60 * 1000;
  }

  async get(ruta) {
    if (!this.token || Date.now() > this.tokenExp) await this.login();
    const res = await fetch(this.base + ruta, { headers: { Authorization: "Bearer " + this.token } });
    if (res.status === 401) { await this.login(); return this.get(ruta); }
    if (!res.ok) throw new Error(`InfoAuto GET ${ruta} → ${res.status}`);
    return res.json();
  }

  // Las listas vienen paginadas (page, page_size); juntamos todas las páginas.
  async getTodo(ruta) {
    const todo = [];
    for (let page = 1; page <= 50; page++) {
      const sep = ruta.includes("?") ? "&" : "?";
      const lote = await this.get(`${ruta}${sep}page=${page}&page_size=100`);
      if (!Array.isArray(lote) || !lote.length) break;
      todo.push(...lote);
      if (lote.length < 100) break;
    }
    return todo;
  }

  async buscarCodia(vehiculo) {
    const marcas = await this.getTodo(RUTAS.marcas);
    const marca = marcas.find(m => norm(m.name) === norm(vehiculo.infoauto?.marca || vehiculo.marca));
    if (!marca) return null;
    const grupos = await this.getTodo(RUTAS.grupos(marca.id));
    const objetivo = norm(vehiculo.infoauto?.grupo || vehiculo.modelo);
    const grupo = grupos.find(g => norm(g.name) === objetivo) || grupos.find(g => norm(g.name).includes(objetivo));
    if (!grupo) return null;
    const modelos = await this.getTodo(RUTAS.modelos(marca.id, grupo.id));
    // Elegimos la versión vigente (0km) más parecida a la versión de referencia; si no, la más barata vigente.
    const vigentes = modelos.filter(m => m.list_price || m.prices);
    const ver = norm(vehiculo.version);
    const porNombre = vigentes.find(m => norm(m.description).includes(ver.slice(0, 6)));
    const elegido = porNombre || vigentes.sort((a, b) => (a.list_price || 1e12) - (b.list_price || 1e12))[0];
    return elegido?.codia || null;
  }

  async preciosDe(vehiculo) {
    const codia = vehiculo.infoauto?.codia || await this.buscarCodia(vehiculo);
    if (!codia) return null;
    const modelo = await this.get(RUTAS.modelo(codia));
    const lista = modelo.list_price || (await this.get(RUTAS.precioLista(codia)).catch(() => null))?.price || null;
    let usados = {};
    try {
      const precios = await this.get(RUTAS.precios(codia));
      for (const p of precios) if (p.year && p.price) usados[p.year] = p.price;
    } catch { /* algunos modelos no tienen serie de usados */ }
    return { codia, lista_ars: lista, usados, actualizado: new Date().toISOString() };
  }

  leerCache() {
    if (!existsSync(CACHE)) return {};
    try { return JSON.parse(readFileSync(CACHE, "utf8")); } catch { return {}; }
  }

  async refrescar(vehiculos, log = console) {
    if (!this.configurado) return this.leerCache();
    const cache = this.leerCache();
    let ok = 0;
    for (const v of vehiculos) {
      try {
        const p = await this.preciosDe(v);
        if (p) { cache[v.id] = p; ok++; }
      } catch (e) {
        log.warn(`[infoauto] ${v.id}: ${e.message}`);
        this.estado.ultimo_error = e.message;
      }
    }
    writeFileSync(CACHE, JSON.stringify(cache, null, 2));
    this.estado.ultimo_refresh = new Date().toISOString();
    this.estado.vehiculos_con_precio = Object.keys(cache).length;
    log.info(`[infoauto] precios actualizados: ${ok}/${vehiculos.length}`);
    return cache;
  }
}
