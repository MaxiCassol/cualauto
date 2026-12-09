// Perfiles típicos de uso para los rankings. Los usa la página Ranking (en el navegador) y el build,
// que genera una página estática por perfil para que Google la pueda indexar.
// Para el build hace falta un perfil base igual al PERFIL_DEFAULT de la app.
export const PERFIL_BASE_RANKING = { presupuesto_usd: 30000, km_dia: 90, dias_semana: 5, viajes_largos_km_anio: 2000, plazas: 5, uso: "indistinto",
  uso_secundario: "indistinto", carga_casa: true, solar: false, tarifa_id: "categoria_alta", jurisdiccion: "caba",
  condicion: "0km", anios_uso: 2, tecnologias: [], imagen: 2, tamano: 0, momento: "", caracter: [] };

export const PERFILES = [
  { id: "capital", nombre: "Viajo a Capital todos los días", desc: "Entre 80 y 100 km diarios, carga en casa y patente en CABA. El caso donde más pesa el costo de uso.",
    perfil: { km_dia: 90, dias_semana: 5, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 30000, plazas: 4, momento: "pareja" } },
  { id: "familia", nombre: "Familia con chicos", desc: "Cinco a bordo, baúl que aguante el finde y seguridad primero. Uso mixto, presupuesto medio.",
    perfil: { km_dia: 45, dias_semana: 6, viajes_largos_km_anio: 4000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 35000, plazas: 5, uso: "familia", momento: "familia", caracter: ["familiar"] } },
  { id: "primer-auto", nombre: "Mi primer auto, para la ciudad", desc: "Poca plata, pocos km, que sea fácil de estacionar y barato de mantener.",
    perfil: { km_dia: 25, dias_semana: 5, viajes_largos_km_anio: 1000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 18000, plazas: 2, uso: "ciudad", tamano: 1, imagen: 1 },
    pesos: { precio: 30, mantenimiento: 20, respaldo: 20, afinidad: 10, practicidad: 5, equipamiento: 5, eficiencia: 10 } },
  { id: "trabajo", nombre: "Trabajo con carga", desc: "Pickups y utilitarios para llevar mercadería o herramientas: capacidad de carga, kilómetros y que no se rompa.",
    perfil: { km_dia: 120, dias_semana: 6, viajes_largos_km_anio: 6000, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 35000, plazas: 2, uso: "trabajo", momento: "empresa" },
    segmentos: ["pickup", "utilitario"] },
  { id: "apps", nombre: "Para manejar en apps (Uber, Cabify, DiDi)", desc: "Lo que eligen los choferes: sedanes baratos, de 4 puertas, con baúl para valijas y repuestos en cualquier lado. Muchos km por día en ciudad, así que también pesa el costo por km.",
    perfil: { km_dia: 180, dias_semana: 6, viajes_largos_km_anio: 0, carga_casa: false, jurisdiccion: "pba", presupuesto_usd: 21000, plazas: 5, uso: "ciudad" },
    pesos: { precio: 30, mantenimiento: 20, eficiencia: 20, respaldo: 15, practicidad: 15, tecnologia: 0, equipamiento: 0, afinidad: 0, reventa: 0 },
    segmentos: ["sedán chico"],
    // Afuera: baúles donde no entra una valija grande (Kwid, Mobi) y eléctricos que no aguantan 180 km sin cargar en casa.
    excluir: (v) => (v.baul_l || 0) < 300 || (v.tecnologia === "bev" && (v.consumo?.autonomia_total_km || 0) < 350),
    nota: "Las apps piden 4 puertas, aire y, según la ciudad, no más de 10 a 15 años de antigüedad. Muchos choferes le agregan GNC para bajar el costo por km." },
  { id: "ruta", nombre: "Ruta y vacaciones", desc: "Mucha autopista, viajes largos varias veces al año y confort a 130. La autonomía manda.",
    perfil: { km_dia: 50, dias_semana: 5, viajes_largos_km_anio: 12000, carga_casa: true, jurisdiccion: "cordoba", presupuesto_usd: 36000, plazas: 4, uso: "ruta", caracter: ["aventurero"] } },
  { id: "electrico", nombre: "Eléctrico para la ciudad", desc: "Tenés dónde cargar de noche, hacés ciudad y querés olvidarte de la estación de servicio.",
    perfil: { km_dia: 40, dias_semana: 6, viajes_largos_km_anio: 1500, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 32000, plazas: 4, uso: "ciudad", tecnologias: ["bev"] } },
  { id: "notar", nombre: "Que se note", desc: "Etapa nueva, presupuesto medio-alto y ganas de disfrutarlo: diseño, potencia y tecnología.",
    perfil: { km_dia: 35, dias_semana: 5, viajes_largos_km_anio: 3000, carga_casa: true, jurisdiccion: "caba", presupuesto_usd: 38000, plazas: 2, momento: "solo", imagen: 3, caracter: ["deportivo", "tecnologico"] } },
  { id: "seguro", nombre: "Lo seguro: reventa y respaldo", desc: "Preferís marca conocida, taller en cada pueblo y que valga plata dentro de cinco años.",
    perfil: { km_dia: 50, dias_semana: 5, viajes_largos_km_anio: 3000, carga_casa: false, jurisdiccion: "santafe", presupuesto_usd: 34000, plazas: 5 },
    pesos: { respaldo: 30, reventa: 25, precio: 15, eficiencia: 10, practicidad: 10, equipamiento: 5, mantenimiento: 5, afinidad: 0 } }
];
