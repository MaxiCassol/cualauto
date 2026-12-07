// Página para agencias y marcas que quieran aparecer, y el bloque "Dónde verlo" de cada ficha.
import { app, estado, esc, nombre } from "./base.js";

const contactoHtml = (asunto) => {
  const C = estado.params.contacto || {};
  const partes = [];
  if (C.email) partes.push(`<a class="boton" href="mailto:${esc(C.email)}?subject=${encodeURIComponent(asunto)}">Escribinos a ${esc(C.email)}</a>`);
  if (C.whatsapp) partes.push(`<a class="boton secundario" href="https://wa.me/${esc(String(C.whatsapp).replace(/\D/g, ""))}?text=${encodeURIComponent(asunto)}" rel="noopener" target="_blank">WhatsApp</a>`);
  return partes.length ? `<p class="fila">${partes.join("")}</p>` : `<p class="suave">Estamos habilitando el mail de contacto: en unos días lo vas a ver acá.</p>`;
};

export function vistaAnunciar() {
  const marcas = new Set(estado.vehiculos.map(v => v.marca)).size;
  app.innerHTML = `
    <section class="cab-pagina"><h1>Aparecé en cuálauto</h1>
      <p class="lead">Gente que está por comprar auto, ya sabe qué tecnología le sirve y cuánto puede gastar. Si sos concesionaria, agencia de usados, aseguradora o financiera, podés mostrarte justo en ese momento.</p></section>
    <div class="grilla tres anunciar-opc">
      <div class="tarjeta"><h3>Dónde verlo</h3><p>Tu agencia en la ficha de los modelos que vendés, con zona, link y WhatsApp. ${estado.vehiculos.length} fichas de ${marcas} marcas.</p></div>
      <div class="tarjeta"><h3>Espacios destacados</h3><p>Un banner en el resultado del asesor o en el catálogo, para tu zona o para una tecnología (por ejemplo, sólo quien busca eléctricos).</p></div>
      <div class="tarjeta"><h3>Sponsor del proyecto</h3><p>Tu logo en el pie y en la página de método, como empresa que banca una herramienta gratis e independiente.</p></div>
    </div>
    <section class="bloque texto-legal">
      <h2>Las reglas, para que sigamos siendo creíbles</h2>
      <ul>
        <li>Todo lo pago dice <b>"Patrocinado"</b>. Siempre.</li>
        <li>Nadie compra puestos: el ranking y la recomendación salen del mismo cálculo para todos, pague o no.</li>
        <li>No vendemos datos de quienes usan el sitio: no los tenemos, quedan en su navegador.</li>
      </ul>
      <h2>Hablemos</h2>
      ${contactoHtml("Quiero aparecer en cuálauto")}
    </section>`;
}

// Agencias patrocinadas que venden la marca del modelo (params.patrocinios), marcadas como tales.
export function htmlDondeVerlo(v) {
  const lista = (estado.params.patrocinios || []).filter(p => !p.marcas?.length || p.marcas.some(m => m.toLowerCase() === v.marca.toLowerCase()));
  const items = lista.map(p => `<a class="agencia" href="${esc(p.url || (p.whatsapp ? "https://wa.me/" + String(p.whatsapp).replace(/\D/g, "") : "#"))}" rel="noopener sponsored" target="_blank" data-patro="${esc(p.nombre)}">
      <b>${esc(p.nombre)}</b><span class="suave">${esc(p.zona || "")}</span><span class="patro">Patrocinado</span></a>`).join("");
  return `<section class="bloque donde-ver"><h2>Dónde verlo</h2>
    ${items ? `<div class="agencias">${items}</div>` : `<p class="suave">Todavía no hay agencias asociadas para ${esc(nombre(v))}. Cualquier concesionaria oficial de ${esc(v.marca)} lo tiene.</p>`}
    <p class="suave" style="font-size:13px">¿Vendés ${esc(v.marca)}? <a href="#/anunciar">Aparecé acá</a>. Los espacios patrocinados no cambian el ranking.</p></section>`;
}
