/**
 * Tipos de campo y operadores que admite cada uno.
 *
 * Un campo se declara con `{ etiqueta, tipo }` y, según el tipo, `opciones`
 * (selección), `decimales`, `moneda` o `buscarOpciones` (relación). El primer
 * operador de cada lista es el que se propone al crear una regla nueva.
 */

export const TIPOS = Object.freeze([
    "texto",
    "numero",
    "moneda",
    "fecha",
    "fechahora",
    "booleano",
    "seleccion",
    "relacion",
    "etiquetas",
]);

/** Operadores por tipo, en el orden en que se ofrecen. */
export const OPERADORES = Object.freeze({
    texto: ["contiene", "no_contiene", "=", "!=", "empieza", "con_valor", "sin_valor"],
    numero: ["=", "!=", "<", ">", "entre", "con_valor", "sin_valor"],
    moneda: ["=", "!=", "<", ">", "entre", "con_valor", "sin_valor"],
    fecha: ["en_periodo", "=", "<", ">", "entre", "con_valor", "sin_valor"],
    fechahora: ["en_periodo", "=", "<", ">", "entre", "con_valor", "sin_valor"],
    booleano: ["es_verdadero", "es_falso"],
    seleccion: ["en", "no_en", "con_valor", "sin_valor"],
    relacion: ["en", "no_en", "contiene", "no_contiene", "con_valor", "sin_valor"],
    etiquetas: ["en", "no_en", "con_valor", "sin_valor"],
});

/** Todos los operadores que entiende el motor (la lista anterior más los de comparación). */
export const OPERADORES_VALIDOS = new Set([...Object.values(OPERADORES).flat(), "<=", ">="]);

/** Operadores que no llevan valor: la regla se entiende sola. */
export const SIN_VALOR = new Set(["con_valor", "sin_valor", "es_verdadero", "es_falso"]);

/** Tipos cuyos valores son cifras: se alinean a la derecha y se suman. */
export const NUMERICOS = new Set(["numero", "moneda"]);

/**
 * Tipo de un campo, con `texto` si no se declaró o es desconocido: así una
 * columna mal declarada se ve como texto en vez de romper la tabla.
 * @param {{ tipo?: string } | undefined} definicion
 * @returns {string}
 */
export function tipoDe(definicion) {
    return TIPOS.includes(definicion?.tipo) ? definicion.tipo : "texto";
}

/**
 * Operador con el que el buscador filtra lo que se escribe en un campo:
 * en textos y relaciones, «contiene»; en el resto, igualdad.
 * @param {string} tipo
 */
export function operadorDeBusqueda(tipo) {
    return tipo === "texto" || tipo === "relacion" ? "contiene" : "=";
}

/**
 * Valor inicial de una regla nueva según el operador: lo justo para que la
 * regla sea válida y el usuario solo tenga que completarla.
 * @param {string} tipo
 * @param {string} operador
 */
export function valorInicial(tipo, operador) {
    if (SIN_VALOR.has(operador)) return null;
    if (operador === "en_periodo") return "mes_en_curso";
    if (operador === "en" || operador === "no_en") return [];
    if (operador === "entre") return NUMERICOS.has(tipo) ? [0, 0] : ["", ""];
    if (NUMERICOS.has(tipo)) return 0;
    return "";
}
