// Cómo calculamos: los supuestos, leídos en vivo de params.json.
import { app, estado, esc, textoDolar } from "./base.js";
import { TECNOLOGIAS } from "/shared/recomendador.js";

export function vistaMetodo() {
  const P = estado.params;
  app.innerHTML = `
    <div class="metodo">
      <h1>Cómo calculamos</h1>
      <p class="lead">Todo lo que hace esta web se puede explicar en una página. Si algo te parece mal calibrado, los parámetros están a la vista.</p>

      <h2>El orden importa</h2>
      <p>Seguimos el mismo camino que un comprador informado en 2026: primero la tecnología (nafta, híbrido, enchufable, eléctrico), después el costo real de uso, después el modelo. Y asumimos que la decisión final se toma manejando el auto, no en una pantalla.</p>

      <h2>Qué tecnología te conviene</h2>
      <p>Reglas simples, visibles en cada resultado: cuántos km hacés al año, si podés cargar de noche en tu casa, cuántos viajes largos hacés y dónde patentás. Sin carga en casa, un enchufable pierde casi toda su ventaja; con más de 15.000 km al año, el gasto de energía empieza a pesar más que la diferencia de precio.</p>

      <h2>Costo de uso a 5 años</h2>
      <p>Energía y patente. Opcionalmente seguro, mantenimiento y pérdida de valor. Todo a valores de hoy, sin inflación, porque lo que queremos es comparar tecnologías y modelos entre sí.</p>
      <ul>
        <li><b>Energía.</b> Km al año × consumo × precio. Nafta $ ${P.combustible.nafta_ars_litro}/l, diésel $ ${P.combustible.diesel_ars_litro}/l, kWh según tu tarifa (${P.electricidad.tarifas.map(t => esc(t.nombre) + " $ " + t.ars_kwh).join(", ")}; en la calle $ ${P.electricidad.publica_ars_kwh}). Con paneles solares el kWh baja un ${Math.round(P.electricidad.solar_reduccion * 100)} %.</li>
        <li><b>Enchufables.</b> Los km diarios van en eléctrico hasta agotar la autonomía real declarada en la ficha; el resto, y los viajes largos, a nafta. Por eso un PHEV rinde distinto para quien hace 60 km que para quien hace 150.</li>
        <li><b>Patente.</b> Alícuota anual efectiva sobre el valor del auto cada año, según el relevamiento INECO-UADE 2026 de las 24 jurisdicciones (${[...P.patente.jurisdicciones].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map(j => esc(j.nombre) + " " + (j.alicuota_anual * 100).toFixed(1).replace(".", ",") + " %").join(", ")}). Donde la cobra cada municipio es un promedio. En CABA los híbridos y enchufables pagan 0, 0, 40, 60 y 80 % en sus primeros cinco años de radicación y los eléctricos nada. Un usado ya consumió parte de ese beneficio.</li>
        <li><b>Seguro.</b> ${Object.entries(P.seguro.porcentaje_anual).map(([k, v]) => TECNOLOGIAS[k].corto + " " + (v * 100).toFixed(1) + " %").join(", ")} del valor por año, terceros completo.</li>
        <li><b>Mantenimiento.</b> Cinco niveles según marca y complejidad mecánica, de $ ${(P.mantenimiento.ars_anual_por_nivel["1"] / 1000).toFixed(0)} mil a $ ${(P.mantenimiento.ars_anual_por_nivel["5"] / 1000).toFixed(0)} mil por año a ${P.mantenimiento.km_referencia.toLocaleString("es-AR")} km, escalado por tus km y un 8 % más cada año.</li>
        <li><b>Pérdida de valor.</b> Curvas por nivel de reventa: un Toyota conserva el ${Math.round(P.depreciacion.curvas["5"][4] * 100)} % a los cinco años, una marca recién llegada el ${Math.round(P.depreciacion.curvas["1"][4] * 100)} %. Es la variable más incierta para las marcas nuevas y por eso la mostramos aparte.</li>
      </ul>

      <h2>El ranking</h2>
      <p>Cada modelo recibe una nota de 0 a 10 en siete criterios y se promedian con los pesos que elijas. Los pesos por defecto son ${P.criterios.filter(c => c.peso).map(c => c.nombre.toLowerCase() + " " + c.peso + " %").join(", ")}.</p>
      <ul>
        <li><b>Precio</b>: 10 si el modelo cuesta hasta el 85 % de tu presupuesto; baja hasta 0 al superarlo en 40 %.</li>
        <li><b>Autonomía y eficiencia</b>: costo por km relativo al grupo comparado, más un plus por autonomía total.</li>
        <li><b>Marca y red, diseño y practicidad, equipamiento, mantenimiento, reventa</b>: notas cargadas en el catálogo, por modelo, editables.</li>
        <li><b>Cómo va con vos</b>: la parte que ningún hilo de números resuelve. Comparamos la imagen que buscás (pasar desapercibido o hacerte notar), el tamaño con el que te sentís cómodo y el carácter que elegiste con lo que cada modelo transmite; el momento de vida sugiere plazas mínimas y una distribución de pesos. Un auto para una familia con chicos no es el mismo que para alguien que empieza una etapa nueva y quiere disfrutarlo, ni que para quien lo usa con clientes. Todo esto se pregunta sin pedir explicaciones y se puede apagar poniendo el peso en 0.</li>
      </ul>
      <p>Mostramos la brecha entre el primero y los que siguen a propósito: cuando es menor a un punto, el ranking sirve para decidir a cuáles ir a ver, no para elegir.</p>

      <h2>De dónde salen los datos</h2>
      <p>Los precios se muestran en dólares y en pesos. ${textoDolar()}</p>
      <p>Fichas y notas cargadas a mano a partir de información pública de las marcas y de la prensa especializada; seguridad según Latin NCAP cuando el modelo fue evaluado. Precios de lista ${estado.fuente === "infoauto" ? "de InfoAuto, actualizados a diario" : "de referencia (" + esc(P.version) + "), a reemplazar por InfoAuto"}. Precios de usados: InfoAuto por año o, si no, la curva de depreciación.</p>
      <p class="nota">Nada de esto reemplaza una cotización real. Las bonificaciones, la financiación y la disponibilidad cambian semana a semana y sólo las vas a conocer en la concesionaria.</p>
    </div>`;
}
