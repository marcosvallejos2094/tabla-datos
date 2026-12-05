// Datos inventados para el ejemplo: pedidos de una tienda cualquiera.
// Se generan con una semilla fija, así cada carga muestra lo mismo.

const CLIENTES = ["Ana Benítez", "Bruno Cáceres", "Carla Duarte", "Diego Espínola", "Elena Fariña", "Fabio Giménez", "Gloria Herrera", "Hugo Ibarra", "Inés Jara", "Julián Krause", "Laura Martínez", "Mario Núñez", "Noemí Ortiz", "Óscar Paredes", "Paula Quintana", "Raúl Rojas"];
const CATEGORIAS = [[1, "Bebidas"], [2, "Panificados"], [3, "Lácteos"], [4, "Limpieza"], [5, "Almacén"], [6, "Congelados"]];
const ETIQUETAS = [{ id: 1, nombre: "mayorista" }, { id: 2, nombre: "urgente" }, { id: 3, nombre: "regalo" }, { id: 4, nombre: "reclamo" }];
const ESTADOS = ["borrador", "confirmado", "entregado", "anulado"];

function aleatorio(semilla) {
    let s = semilla;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

export function generarPedidos(cantidad = 5000) {
    const azar = aleatorio(20261205);
    const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
    const hoy = new Date();
    return Array.from({ length: cantidad }, (_, i) => {
        const dias = Math.floor(azar() * 420);
        const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dias);
        const etiquetas = ETIQUETAS.filter(() => azar() < 0.15);
        const estado = dias < 3 ? elegir(ESTADOS.slice(0, 2)) : elegir(ESTADOS.concat("entregado", "entregado"));
        return {
            id: i + 1,
            numero: `P-${String(i + 1).padStart(5, "0")}`,
            cliente: elegir(CLIENTES),
            categoria: elegir(CATEGORIAS),
            fecha: `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`,
            estado,
            cantidad: 1 + Math.floor(azar() * 40),
            total: Math.round(5000 + azar() * 1_500_000) * 10,
            pagado: estado === "entregado" || azar() < 0.3,
            etiquetas,
            nota: azar() < 0.2 ? "Llamar antes de entregar" : "",
        };
    });
}

export const CAMPOS = {
    numero: { etiqueta: "Número", tipo: "texto" },
    fecha: { etiqueta: "Fecha", tipo: "fecha" },
    cliente: { etiqueta: "Cliente", tipo: "texto" },
    categoria: { etiqueta: "Categoría", tipo: "relacion" },
    estado: { etiqueta: "Estado", tipo: "seleccion", opciones: [["borrador", "Borrador"], ["confirmado", "Confirmado"], ["entregado", "Entregado"], ["anulado", "Anulado"]] },
    etiquetas: { etiqueta: "Etiquetas", tipo: "etiquetas", opcional: true },
    cantidad: { etiqueta: "Cantidad", tipo: "numero", decimales: 0, opcional: true },
    pagado: { etiqueta: "Pagado", tipo: "booleano" },
    total: { etiqueta: "Total", tipo: "moneda", decimales: 0, sumar: true },
    nota: { etiqueta: "Nota", tipo: "texto", opcional: true },
};

export const FILTROS = [
    { nombre: "borradores", etiqueta: "Borradores", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["borrador"] } },
    { nombre: "confirmados", etiqueta: "Confirmados", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["confirmado"] } },
    { nombre: "sin_pagar", etiqueta: "Sin pagar", grupo: "pago", condicion: { campo: "pagado", operador: "es_falso" } },
    { nombre: "este_mes", etiqueta: "Este mes", grupo: "fecha", condicion: { campo: "fecha", operador: "en_periodo", valor: "mes_en_curso" } },
    { nombre: "mes_pasado", etiqueta: "Mes pasado", grupo: "fecha", condicion: { campo: "fecha", operador: "en_periodo", valor: "mes_pasado" } },
    { nombre: "grandes", etiqueta: "Más de 10 millones", grupo: "monto", condicion: { campo: "total", operador: ">", valor: 10_000_000 } },
];
