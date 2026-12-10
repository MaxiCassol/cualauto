// Descarga una foto con licencia libre por modelo desde Wikimedia Commons.
//
// Uso:
//   node scripts/fotos-commons.mjs [--forzar] [id1 id2 ...]
//
// - Salta los ids ya presentes en data/fotos.json salvo --forzar.
// - Si se pasan ids, procesa sólo esos.
// - data/fotos-manual.json ({ id: "File:Título exacto.jpg" }) fuerza una elección;
//   un valor null/"" hace que el modelo se omita (sin foto).
// - Si el proxy/antivirus intercepta TLS: NODE_EXTRA_CA_CERTS=<ruta al .pem>.

import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VEHICLES = path.join(ROOT, 'data', 'vehicles.json');
const FOTOS = path.join(ROOT, 'data', 'fotos.json');
const MANUAL = path.join(ROOT, 'data', 'fotos-manual.json');
const IMG_DIR = path.join(ROOT, 'public', 'img', 'autos');
const API = 'https://commons.wikimedia.org/w/api.php';
const UA = 'cualauto-fotos/1.0 (local script)';
const DELAY_MS = 1500;

const args = process.argv.slice(2);
const forzar = args.includes('--forzar');
const soloIds = args.filter((a) => !a.startsWith('--'));

// Nombre de búsqueda cuando "marca modelo" no alcanza.
const ALIAS = {
  'lynkco-06-phev': ['Lynk & Co 06'],
  'renault-kwid-etech': ['Dacia Spring', 'Renault Kwid E-Tech'],
  'vw-polo-track': ['Volkswagen Polo Track', 'Volkswagen Polo'],
  'byd-atto-2-dmi': ['BYD Atto 2', 'BYD Yuan Up'],
  'byd-seal-5-dmi': ['BYD Seal 5', 'BYD Qin L'],
  'byd-dolphin-mini': ['BYD Dolphin Mini', 'BYD Seagull'],
  'byd-yuan-pro': ['BYD Yuan Pro'],
  'changan-eado-plus-phev': ['Changan Eado Plus', 'Changan Eado'],
  'dfsk-glory-500': ['DFSK Glory 500', 'Dongfeng Glory 500'],
  'haval-jolion-hev': ['Haval Jolion'],
  'jac-js6-phev': ['JAC JS6', 'JAC Yiwei'],
  'chevrolet-captiva-phev': ['Chevrolet Captiva PHEV', 'Wuling Starlight S', 'Chevrolet Captiva'],
  'vw-tera': ['Volkswagen Tera'],
  'chevrolet-sonic': ['Chevrolet Sonic 2026', 'Chevrolet Sonic SUV'],
  'nissan-kait': ['Nissan Kait'],
  'byd-song-pro-dmi': ['BYD Song Pro DM-i', 'BYD Song Pro'],
  'byd-seal-u-dmi': ['BYD Seal U', 'BYD Song Plus'],
  'chevrolet-spark-euv': ['Chevrolet Spark EUV', 'Baojun Yep Plus'],
  'baic-eu5-plus': ['BAIC EU5', 'Beijing EU5'],
  'jetour-t1-phev': ['Jetour T1'],
  'haval-h6-hev': ['Haval H6 2024', 'Haval H6'],
  'fiat-600-hybrid': ['Fiat 600 2023', 'Fiat 600e'],
  'mg3-hybrid': ['MG3 2024', 'MG 3 Hybrid'],
  'jmev-easy-3': ['JMEV Easy 3', 'JMEV Yi'],
  'peugeot-3008': ['Peugeot 3008 2024', 'Peugeot 3008 III'],
  'baic-bj30': ['BAIC BJ30 2024', 'Beijing BJ30'],
  'renault-arkana': ['Renault Arkana'],
  'ford-bronco-sport': ['Ford Bronco Sport'],
  'toyota-corolla-nafta': ['Toyota Corolla E210', 'Toyota Corolla sedan 2020'],
  'chery-tiggo-2-pro': ['Chery Tiggo 2 Pro', 'Chery Tiggo 2'],
  'honda-wrv': ['Honda WR-V 2023', 'Honda Elevate'],
  'honda-zrv': ['Honda ZR-V'],
  'citroen-aircross': ['Citroën Aircross 2024', 'Citroën C3 Aircross 2024'],
  'ram-rampage': ['Ram Rampage'],
  'fiat-titano': ['Fiat Titano', 'Peugeot Landtrek'],
  'mitsubishi-l200': ['Mitsubishi Triton 2024', 'Mitsubishi L200 2024'],
  'hyundai-hb20-sedan': ['Hyundai HB20S 2023', 'Hyundai HB20S'],
  'hyundai-hb20': ['Hyundai HB20 2023', 'Hyundai HB20'],
  'chevrolet-onix-plus': ['Chevrolet Onix Plus 2023', 'Chevrolet Onix Plus'],
  'renault-logan': ['Renault Logan 2020 Argentina', 'Renault Logan II'],
  'ford-territory-hev': ['Ford Territory 2024', 'Ford Territory'],
};

const LIBRES = /^(cc0|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]?\d|cc by(-sa)? \d|cc-by(-sa)?$|cc by(-sa)?$|attribution|fal\b|free art)/i;
const NO_LIBRE = /\b(nc|nd|fair use|non-commercial|noncommercial|no deriv)/i;

const MALO = /\b(interior|innen\w*|cockpit|dashboard|armaturen\w*|tablero|engine|motorraum|under the hood|badge|emblem|logo|wheels?|rims?|felgen?|seats?|sitz\w*|trunk|kofferraum|steering|lenkrad|display|screen|details?|tail ?lights?|headlights?|scheinwerfer|crash|wreck|accident|police|polic[ií]a|taxi|rally|race|racing|model car|miniature|toys?|diecast|lego|concept|prototype|camouflage|erlkönig)\b/i;
const TRASERA = /\b(rear|heck|back|trasera|arri[eè]re|rückansicht|hinten)\b/i;
const FRONTAL = /front|vorne|frontal|3\/4|three[- ]quarter|avant|\bfl\b|left|right|side/i;
const SALON = /show|salon|expo|motor ?show|auto ?china|iaa|messe|genève|geneva|autoshow|exhibition/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchRetry(url, opts = {}, intentos = 7) {
  let espera = 3000;
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) } });
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get('retry-after'));
        if (ra > 0) espera = Math.max(espera, ra * 1000);
        throw new Error(`HTTP ${res.status}`);
      }
      return res;
    } catch (err) {
      if (i >= intentos) throw err;
      const causa = err.cause?.code || err.cause?.message || '';
      console.warn(`  reintento ${i} (${err.message} ${causa}) en ${espera}ms`);
      await sleep(espera);
      espera *= 2;
    }
  }
}

async function api(params) {
  const q = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  await sleep(DELAY_MS);
  const res = await fetchRetry(`${API}?${q}`);
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  return res.json();
}

const stripHtml = (s = '') =>
  s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function licencia(page) {
  const m = page.imageinfo?.[0]?.extmetadata || {};
  const corto = stripHtml(m.LicenseShortName?.value || '');
  const lic = stripHtml(m.License?.value || '');
  const libre = !NO_LIBRE.test(corto + ' ' + lic) && (LIBRES.test(corto) || LIBRES.test(lic) || /^cc-by/.test(lic) || lic === 'cc0' || /^pd/.test(lic));
  return { libre, corto, url: stripHtml(m.LicenseUrl?.value || '') };
}

function puntuar(page, v, nombre) {
  const ii = page.imageinfo?.[0];
  if (!ii) return -Infinity;
  if (!(ii.width > ii.height)) return -Infinity;
  if (ii.width < 800) return -Infinity;
  if (!/\.(jpe?g|png)$/i.test(page.title)) return -Infinity;
  const titulo = page.title.replace(/^File:/, '');
  const desc = stripHtml(ii.extmetadata?.ImageDescription?.value || '');
  const t = norm(titulo);
  const tokens = norm(nombre).split(' ').filter(Boolean);
  const modeloTokens = norm(nombre).split(' ').slice(1);
  // El modelo tiene que aparecer en el nombre del archivo como secuencia.
  const seq = modeloTokens.join(' ');
  const tCompact = t.replace(/ /g, '');
  if (!(` ${t} `.includes(` ${seq} `) || tCompact.includes(seq.replace(/ /g, '')))) return -Infinity;
  let s = 0;
  if (tokens.every((k) => t.includes(k))) s += 10;
  if (norm(desc).includes(norm(nombre))) s += 3;
  if (MALO.test(titulo)) s -= 40;
  if (TRASERA.test(titulo)) s -= 12;
  if (FRONTAL.test(titulo)) s += 6;
  if (SALON.test(titulo)) s -= 3;
  // Variantes indeseadas del modelo (p. ej. "Corolla Cross" al buscar "Corolla").
  const despues = ` ${t} `.split(` ${seq} `)[1] || '';
  if (/^(cross|mini|plus|pro|track|e tech|trek|max|sport|l |s |ev )/.test(despues)) s -= 8;
  // Las fechas de la foto (no del modelo) se descartan antes de buscar años.
  const sinFechas = titulo
    .replace(/\d{1,2}[-./]\d{1,2}[-./](19|20)\d\d/g, ' ')
    .replace(/(19|20)\d\d[-./]\d{1,2}[-./]\d{1,2}/g, ' ')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (19|20)\d\d/gi, ' ')
    .replace(/\d{1,2}\.? (jan|feb|mär|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-z]*\.? (19|20)\d\d/gi, ' ');
  const anios = [...sinFechas.matchAll(/(?:^|\D)((?:19|20)\d\d)(?!\d)/g)].map((m) => +m[1]).filter((a) => a >= 1980 && a <= 2030);
  if (anios.length) {
    const a = Math.max(...anios);
    if (a >= v.anio_desde) s += 8 + Math.min(a - v.anio_desde, 3);
    else if (a >= v.anio_desde - 2) s += 3;
    else s -= Math.min((v.anio_desde - a) * 2, 20);
  }
  const mp = (ii.width * ii.height) / 1e6;
  s += Math.min(mp, 12) / 4;
  return s;
}

async function buscar(nombre) {
  const out = [];
  for (const q of [`"${nombre}" filetype:bitmap`, `intitle:"${nombre}" filetype:bitmap`]) {
    const data = await api({
      action: 'query', generator: 'search', gsrnamespace: '6', gsrsearch: q, gsrlimit: '50',
      prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '800',
    });
    for (const p of data.query?.pages || []) if (!out.some((o) => o.title === p.title)) out.push(p);
  }
  return out;
}

async function porTitulo(titulo) {
  const data = await api({ action: 'query', titles: titulo, prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '800' });
  const p = data.query?.pages?.[0];
  if (!p || p.missing || !p.imageinfo) throw new Error(`No existe en Commons: ${titulo}`);
  return p;
}

async function descargar(page, id) {
  const ii = page.imageinfo[0];
  const url = ii.thumburl || ii.url;
  const ext = /\.png($|\?)/i.test(url) ? 'png' : 'jpg';
  const rel = `img/autos/${id}.${ext}`;
  await sleep(DELAY_MS);
  const res = await fetchRetry(url);
  if (!res.ok) throw new Error(`Descarga HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  for (const e of ['jpg', 'png']) {
    const f = path.join(IMG_DIR, `${id}.${e}`);
    if (e !== ext && existsSync(f)) await unlink(f);
  }
  await writeFile(path.join(ROOT, 'public', rel), buf);
  return { rel, bytes: buf.length };
}

function credito(page, rel) {
  const ii = page.imageinfo[0];
  const m = ii.extmetadata || {};
  const lic = licencia(page);
  return {
    archivo: rel,
    autor: stripHtml(m.Artist?.value || '') || 'Desconocido',
    licencia: lic.corto,
    licencia_url: lic.url,
    fuente: ii.descriptionurl,
    titulo: page.title,
  };
}

async function main() {
  const { vehiculos } = JSON.parse(await readFile(VEHICLES, 'utf8'));
  const fotos = existsSync(FOTOS) ? JSON.parse(await readFile(FOTOS, 'utf8')) : {};
  const manual = existsSync(MANUAL) ? JSON.parse(await readFile(MANUAL, 'utf8')) : {};
  await mkdir(IMG_DIR, { recursive: true });

  const guardar = () => writeFile(FOTOS, JSON.stringify(Object.fromEntries(Object.entries(fotos).sort()), null, 2) + '\n');
  const sinFoto = [];

  for (const v of vehiculos) {
    if (soloIds.length && !soloIds.includes(v.id)) continue;
    const esManual = Object.prototype.hasOwnProperty.call(manual, v.id);
    if (fotos[v.id] && !forzar && !(esManual && manual[v.id] && fotos[v.id].titulo !== manual[v.id])) continue;
    console.log(`- ${v.id}`);
    try {
      let elegido = null;
      if (esManual) {
        if (!manual[v.id]) {
          delete fotos[v.id];
          console.log('  omitido (manual)');
          sinFoto.push(v.id);
          await guardar();
          continue;
        }
        elegido = await porTitulo(manual[v.id]);
        if (!licencia(elegido).libre) throw new Error(`Licencia no libre: ${licencia(elegido).corto}`);
      } else {
        const nombres = ALIAS[v.id] || [`${v.marca} ${v.modelo}`];
        for (const nombre of nombres) {
          const cands = (await buscar(nombre))
            .filter((p) => licencia(p).libre)
            .map((p) => ({ p, s: puntuar(p, v, nombre) }))
            .filter((c) => Number.isFinite(c.s))
            .sort((a, b) => b.s - a.s);
          if (cands.length) {
            elegido = cands[0].p;
            console.log(`  ${cands.slice(0, 3).map((c) => `${c.s.toFixed(1)} ${c.p.title}`).join('\n  ')}`);
            break;
          }
        }
      }
      if (!elegido) {
        console.log('  sin candidato');
        delete fotos[v.id];
        sinFoto.push(v.id);
        continue;
      }
      const { rel, bytes } = await descargar(elegido, v.id);
      fotos[v.id] = credito(elegido, rel);
      console.log(`  -> ${elegido.title} [${fotos[v.id].licencia}] ${(bytes / 1024).toFixed(0)} KB`);
      await guardar();
    } catch (err) {
      console.error(`  ERROR ${v.id}: ${err.message} ${err.cause?.code || ''}`);
      sinFoto.push(v.id);
    }
  }
  await guardar();
  console.log(`\nFotos: ${Object.keys(fotos).length}/${vehiculos.length}`);
  if (sinFoto.length) console.log(`Sin foto en esta corrida: ${sinFoto.join(', ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
