/**
 * Revisa una condición del editor antes de aplicarla: una regla a medio
 * completar se avisa en la ventana, en vez de traer resultados raros o romper.
 */

import { esRegla } from "../motor/condiciones.js";
import { diaDe } from "../motor/fechas.js";
import { NUMERICOS, SIN_VALOR, tipoDe } from "../motor/tipos.js";
import { rellenar } from "./utilidades.js";

const esFecha = (tipo) => tipo === "fecha" || tipo === "fechahora";
const vacio = (valor) => valor === null || valor === undefined || valor === "";

function errorDeRegla({ campo, operador, valor }, campos, textos) {
    const definicion = campos[campo] ?? {};
    const tipo = tipoDe(definicion);
    const nombre = { campo: definicion.etiqueta ?? campo };
    if (SIN_VALOR.has(operador)) return null;
    if (operador === "en_periodo") {
        if (typeof valor === "string") return null;
        if (!diaDe(valor?.desde) && !diaDe(valor?.hasta)) return rellenar(textos.fechaInvalida, nombre);
        return null;
    }
    if (operador === "en" || operador === "no_en") {
        return Array.isArray(valor) && valor.length > 0 ? null : rellenar(textos.faltaValor, nombre);
    }
    const valores = operador === "entre" ? (Array.isArray(valor) ? valor : [valor]) : [valor];
    if (valores.some(vacio)) return rellenar(textos.faltaValor, nombre);
    if (NUMERICOS.has(tipo) && valores.some((v) => !Number.isFinite(Number(v)))) return rellenar(textos.numeroInvalido, nombre);
    if (esFecha(tipo) && valores.some((v) => !diaDe(v))) return rellenar(textos.fechaInvalida, nombre);
    return null;
}

/**
 * @param {object} condicion
 * @param {Record<string, object>} campos
 * @param {object} textos los del editor (`textos.editor`)
 * @returns {string | null} el primer problema, o `null` si está bien
 */
export function validarCondicion(condicion, campos, textos) {
    if (esRegla(condicion)) return errorDeRegla(condicion, campos, textos);
    if ("no" in condicion) return validarCondicion(condicion.no, campos, textos);
    const hijos = condicion.y ?? condicion.o ?? [];
    for (const hijo of hijos) {
        const error = validarCondicion(hijo, campos, textos);
        if (error) return error;
    }
    return null;
}
