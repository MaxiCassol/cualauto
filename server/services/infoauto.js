// Adaptador InfoAuto. Trae precios de lista (0km) y de usados por año, los cachea en data/prices-cache.json
// y los expone como { [vehiculo_id]: { lista_ars, usados: { [anio]: ars }, foto, descripcion, actualizado, codia } }.
// Lo que devuelve la API (verificado con el diagnóstico): /pub/brands/, /pub/brands/{id}/groups/,
// /pub/brands/{b}/groups/{g}/models/ (con codia, description, list_price: bool, prices: bool, prices_from/to, photo_url),
// /pub/models/{codia}/prices/ ([{year, price}] en MILES de pesos; en versiones 0 km el año en curso es el precio de lista).
// /pub/models/{codia}/ y /list_price/ no están habilitados en este contrato.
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

  // Memoria por corrida: marcas y grupos se piden una sola vez.
  async marcas() { return this._marcas ??= await this.getTodo(RUTAS.marcas); }
  async grupos(marcaId) { this._grupos ??= {}; return this._grupos[marcaId] ??= await this.getTodo(RUTAS.grupos(marcaId)); }

  // Devuelve el modelo (versión) de InfoAuto que mejor representa al vehículo, o null.
  async buscarModelo(vehiculo) {
    const marcas = await this.marcas();
    const objetivoMarca = norm(vehiculo.infoauto?.marca || vehiculo.marca);
    const marca = marcas.find(m => norm(m.name) === objetivoMarca) || marcas.find(m => norm(m.name).includes(objetivoMarca));
    if (!marca) { this.motivo = `marca "${objetivoMarca}" no está (empiezan igual: ${marcas.filter(m => norm(m.name)[0] === objetivoMarca[0]).map(m => m.name).slice(0, 10).join(", ")})`; return null; }
    const grupos = await this.grupos(marca.id);
    const objetivo = norm(vehiculo.infoauto?.grupo || vehiculo.modelo);
    // InfoAuto a veces agrupa varios modelos bajo un nombre genérico ("TIGGO" para Tiggo 4 y 7, "SEAL", "ATTO"):
    // si no hay grupo exacto, probamos el grupo cuyo nombre es el comienzo del modelo y filtramos por descripción.
    let grupo = grupos.find(g => norm(g.name) === objetivo) || grupos.find(g => norm(g.name).includes(objetivo));
    let exigir = [...(vehiculo.infoauto?.contiene || [])].map(norm);
    if (!grupo) {
      grupo = grupos.filter(g => norm(g.name).length >= 3 && objetivo.startsWith(norm(g.name))).sort((a, b) => norm(b.name).length - norm(a.name).length)[0];
      if (grupo && !exigir.length) exigir = [objetivo];
    }
    if (!grupo) { this.motivo = `grupo "${objetivo}" no está en ${marca.name} (hay: ${grupos.filter(g => g.list_price).map(g => g.name).join(", ") || grupos.map(g => g.name).slice(-15).join(", ")})`; return null; }
    const modelos = await this.getTodo(RUTAS.modelos(marca.id, grupo.id));
    if (vehiculo.infoauto?.codia) return modelos.find(m => m.codia === vehiculo.infoauto.codia) || { codia: vehiculo.infoauto.codia, list_price: true, prices: true };
    // Preferimos versiones 0 km (list_price) parecidas a la de referencia; si no, la serie de usados más reciente.
    const pasa = (m) => exigir.every(w => norm(m.description).includes(w));
    const filtrados = modelos.filter(pasa);
    if (!filtrados.length) {
      // No está la versión pedida: no inventamos precio, pero sí usamos la foto oficial de una versión del mismo modelo.
      this.motivo = `${marca.name} ${grupo.name}: ninguna versión contiene ${exigir.join(" + ")} (sólo foto)`;
      // infoauto.foto_contiene limita qué versiones sirven de foto (p. ej. que sea sedán y no hatch).
      const fc = (vehiculo.infoauto?.foto_contiene || []).map(norm);
      const conFoto = modelos.find(m => m.photo_url && (!fc.length || fc.some(w => norm(m.description).includes(w))));
      return conFoto ? { soloFoto: true, photo_url: conFoto.photo_url, description: conFoto.description } : null;
    }
    const cero = filtrados.filter(m => m.list_price);
    const candidatos = cero.length ? cero : filtrados.filter(m => m.prices).sort((a, b) => (b.prices_to || 0) - (a.prices_to || 0));
    if (!candidatos.length) { this.motivo = `${marca.name} ${grupo.name}: ninguna versión con precio`; return null; }
    const palabras = norm(vehiculo.version).match(/[A-Z0-9]{2,}/g) || [];
    // Además de las palabras de la versión, premiamos que la descripción coincida con la tecnología.
    const TEC = { hev: ["HYBRID", "HEV", "HIBRID"], phev: ["PHEV", "DMI", "DM", "REEV", "PLUGIN"], bev: ["EV", "ELECTRIC", "ETECH"], diesel: ["TD", "TDI", "DIESEL", "CRDI", "HDI", "D4D"], nafta: [] };
    const NO = { nafta: ["HYBRID", "HEV", "PHEV", "EV", "ETECH", "TD", "TDI", "DIESEL"], hev: ["PHEV"], phev: [], bev: [], diesel: [] };
    const puntaje = (m) => { const d = norm(m.description), toks = (m.description || "").toUpperCase().split(/[^A-Z0-9]+/);
      return palabras.reduce((a, w) => a + (d.includes(w) ? 1 : 0), 0) + ((TEC[vehiculo.tecnologia] || []).some(w => toks.includes(w) || d.includes(w + "")) ? 3 : 0) - ((NO[vehiculo.tecnologia] || []).some(w => toks.includes(w)) ? 5 : 0); };
    return [...candidatos].sort((a, b) => puntaje(b) - puntaje(a))[0];
  }

  async preciosDe(vehiculo) {
    this.motivo = null;
    const modelo = await this.buscarModelo(vehiculo);
    if (modelo?.soloFoto) return { codia: null, descripcion: modelo.description, lista_ars: null, usados: {}, foto: modelo.photo_url, solo_foto: true, actualizado: new Date().toISOString() };
    if (!modelo?.codia) return null;
    const codia = modelo.codia;
    // Precios de InfoAuto: en miles de pesos.
    const aArs = (x) => { const n = Number(typeof x === "object" && x !== null ? (x.list_price ?? x.price ?? x.value) : x); return n > 0 ? Math.round(n * 1000) : null; };
    let usados = {};
    try {
      const precios = await this.get(RUTAS.precios(codia));
      for (const p of precios) if (p.year && p.price) usados[p.year] = aArs(p.price);
    } catch { /* algunos modelos no tienen serie de precios */ }
    // /list_price/ no está habilitado: para una versión 0 km (list_price: true) el precio de lista es el del
    // año más reciente de la serie (p. ej. "CRONOS L/26 1.3 DRIVE CVT" → 2026: 32.100 miles).
    const anios = Object.keys(usados).map(Number).sort((a, b) => b - a);
    const lista = modelo.list_price && anios.length ? usados[anios[0]] : null;
    if (!lista && !Object.keys(usados).length) return null;
    return { codia, descripcion: modelo.description || null, lista_ars: lista, usados, foto: modelo.photo_url || null, actualizado: new Date().toISOString() };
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
        if (p?.solo_foto) { cache[v.id] = p; log.warn(`[infoauto] ${v.id}: ${this.motivo}`); }
        else if (p) { cache[v.id] = p; ok++; log.info(`[infoauto] ${v.id} → ${p.descripcion} (${p.codia}): lista ${p.lista_ars ? "$ " + (p.lista_ars / 1e6).toFixed(2) + " M" : "—"}, usados ${Object.keys(p.usados).join("/") || "—"}`); }
        else log.warn(`[infoauto] ${v.id}: ${this.motivo || "sin precio"}`);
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
