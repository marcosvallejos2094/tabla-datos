/**
 * Texto de cada celda según el tipo del campo y el idioma. Los formateadores de
 * `Intl` se crean una vez por idioma y forma, porque crearlos cuesta.
 */

import { entradaDe, numeroDe } from "../motor/codificacion.js";
import { diaDe } from "../motor/fechas.js";
import { tipoDe } from "../motor/tipos.js";

const formateadores = new Map();

function formateador(clave, crear) {
    let existente = formateadores.get(clave);
    if (!existente) {
        existente = crear();
        formateadores.set(clave, existente);
    }
    return existente;
}

function numero(valor, definicion, locale) {
    if (!Number.isFinite(valor)) return "";
    const { moneda, decimales } = definicion;
    if (moneda) {
        return formateador(`m|${locale}|${moneda}|${decimales}`, () =>
            new Intl.NumberFormat(locale, { style: "currency", currency: moneda, maximumFractionDigits: decimales }),
        ).format(valor);
    }
    return formateador(`n|${locale}|${decimales}`, () =>
        new Intl.NumberFormat(locale, { maximumFractionDigits: decimales ?? 2 }),
    ).format(valor);
}

/** Fecha `AAAA-MM-DD` en el formato del idioma, sin correrse por la zona horaria. */
export function textoDeDia(dia, locale) {
    if (!dia) return "";
    const [anio, mes, d] = dia.split("-").map(Number);
    return formateador(`d|${locale}`, () => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" })).format(new Date(anio, mes - 1, d));
}

/**
 * Lo que se ve de un valor. Las casillas (booleano) y las etiquetas no pasan por
 * acá: se dibujan con ícono y con fichas.
 * @param {unknown} valor
 * @param {object} definicion del campo
 * @param {{ locale: string, si: string, no: string }} contexto
 */
export function textoDeValor(valor, definicion, contexto) {
    const tipo = tipoDe(definicion);
    const { locale } = contexto;
    switch (tipo) {
        case "numero":
        case "moneda":
            return numero(numeroDe(valor, tipo), definicion, locale);
        case "fecha":
            return textoDeDia(diaDe(valor), locale);
        case "fechahora": {
            const momento = numeroDe(valor, tipo);
            if (!Number.isFinite(momento)) return "";
            return formateador(`h|${locale}`, () => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })).format(momento);
        }
        case "etiquetas":
            return etiquetasDe(valor, definicion, contexto).join(", ");
        default: {
            const opciones = definicion.opciones ? new Map(definicion.opciones) : null;
            return entradaDe(valor, tipo, opciones, contexto)?.etiqueta ?? "";
        }
    }
}

/** Nombres de un campo de varias etiquetas. */
export function etiquetasDe(valor, definicion, contexto) {
    if (!Array.isArray(valor)) return [];
    return valor.map((v) => entradaDe(v, "etiquetas", null, contexto)?.etiqueta).filter(Boolean);
}

/** Número con separador de miles del idioma, para contadores y paginado. */
export function textoDeCantidad(cantidad, locale) {
    return formateador(`c|${locale}`, () => new Intl.NumberFormat(locale)).format(cantidad);
}
