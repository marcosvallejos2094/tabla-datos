// Pedidos inventados para el ejemplo (el mismo archivo en todos los frameworks).

const clientes = ["Ana Benítez", "Bruno Cáceres", "Carla Duarte", "Diego Espínola", "Fabio Giménez", "Laura Martínez", "Mario Núñez", "Óscar Paredes"];
const categorias = ["Almacén", "Bebidas", "Congelados", "Lácteos", "Limpieza"];
const estados = ["borrador", "confirmado", "entregado", "anulado"];

/** @type {Record<string, import("tabla-datos").DefinicionCampo>} */
export const campos = {
  numero: { etiqueta: "Número", tipo: "texto" },
  fecha: { etiqueta: "Fecha", tipo: "fecha" },
  cliente: { etiqueta: "Cliente", tipo: "texto" },
  categoria: { etiqueta: "Categoría", tipo: "relacion" },
  estado: {
    etiqueta: "Estado",
    tipo: "seleccion",
    opciones: [["borrador", "Borrador"], ["confirmado", "Confirmado"], ["entregado", "Entregado"], ["anulado", "Anulado"]],
  },
  pagado: { etiqueta: "Pagado", tipo: "booleano" },
  total: { etiqueta: "Total", tipo: "moneda", decimales: 0, sumar: true },
};

/** @type {import("tabla-datos").FiltroPredefinido[]} */
export const filtros = [
  { nombre: "confirmados", etiqueta: "Confirmados", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["confirmado"] } },
  { nombre: "entregados", etiqueta: "Entregados", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["entregado"] } },
  { nombre: "sin_pagar", etiqueta: "Sin pagar", condicion: { campo: "pagado", operador: "es_falso" } },
];

// Siempre los mismos 500 pedidos: un generador con semilla fija.
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
const elegir = (lista) => lista[Math.floor(azar() * lista.length)];

export const datos = Array.from({ length: 500 }, (_, i) => {
  const dia = new Date(Date.UTC(2026, 0, 1) + Math.floor(azar() * 330) * 86_400_000).toISOString().slice(0, 10);
  const categoria = Math.floor(azar() * categorias.length);
  return {
    id: i + 1,
    numero: `P-${String(i + 1).padStart(4, "0")}`,
    fecha: dia,
    cliente: elegir(clientes),
    categoria: [categoria + 1, categorias[categoria]],
    estado: elegir(estados),
    pagado: azar() > 0.4,
    total: Math.round(azar() * 1_500_000) * 10,
  };
});
