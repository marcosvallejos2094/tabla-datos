/**
 * Fechas: lectura de valores y períodos relativos («mes pasado», «últimos 7
 * días»…). Un período se guarda por nombre y se resuelve contra la fecha del
 * momento: un filtro guardado de «mes pasado» sigue valiendo el mes siguiente.
 *
 * Las fechas viajan como texto `AAAA-MM-DD`, que se ordena y compara como texto
 * sin problemas de zona horaria.
 */

/** Períodos relativos, en el orden en que se ofrecen. */
export const PERIODOS = Object.freeze([
    "hoy",
    "ultimos_7_dias",
    "ultimos_30_dias",
    "mes_en_curso",
    "mes_pasado",
    "anio_en_curso",
    "ultimos_12_meses",
]);

const dosCifras = (numero) => String(numero).padStart(2, "0");

/**
 * `AAAA-MM-DD` de una fecha en hora local.
 * @param {Date} fecha
 */
export function textoDeFecha(fecha) {
    return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

/**
 * Día (`AAAA-MM-DD`) de un valor de fecha o fecha y hora. Acepta texto ISO,
 * `Date` o milisegundos; una fecha y hora se lleva al día local, que es el que
 * ve quien filtra. Devuelve `null` si no se puede leer.
 * @param {unknown} valor
 */
export function diaDe(valor) {
    if (valor === null || valor === undefined || valor === "") return null;
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
    const fecha = valor instanceof Date ? valor : new Date(/** @type {any} */ (valor));
    return Number.isNaN(fecha.getTime()) ? null : textoDeFecha(fecha);
}

/**
 * Rango (ambos extremos incluidos) de un período relativo.
 * @param {string} periodo uno de `PERIODOS`
 * @param {Date} [ahora] referencia, para pruebas y para fijar el momento
 * @returns {{ desde: string, hasta: string } | null}
 */
export function rangoDePeriodo(periodo, ahora = new Date()) {
    const anio = ahora.getFullYear();
    const mes = ahora.getMonth();
    const dia = ahora.getDate();
    const fecha = (a, m, d) => textoDeFecha(new Date(a, m, d));
    const hoy = fecha(anio, mes, dia);
    switch (periodo) {
        case "hoy":
            return { desde: hoy, hasta: hoy };
        case "ultimos_7_dias":
            return { desde: fecha(anio, mes, dia - 6), hasta: hoy };
        case "ultimos_30_dias":
            return { desde: fecha(anio, mes, dia - 29), hasta: hoy };
        case "mes_en_curso":
            return { desde: fecha(anio, mes, 1), hasta: hoy };
        case "mes_pasado":
            // Día 0 del mes actual = último día del mes anterior.
            return { desde: fecha(anio, mes - 1, 1), hasta: fecha(anio, mes, 0) };
        case "anio_en_curso":
            return { desde: fecha(anio, 0, 1), hasta: hoy };
        case "ultimos_12_meses":
            return { desde: fecha(anio, mes - 11, 1), hasta: hoy };
        default:
            return null;
    }
}
