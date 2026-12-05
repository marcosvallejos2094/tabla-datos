/**
 * Condiciones: el formato público con que se filtra, y su traducción al
 * programa del núcleo.
 *
 * Formato (el mismo que recibe un proveedor de datos en modo servidor):
 * - `{ y: [...] }`, `{ o: [...] }`: todas / alguna de las condiciones.
 * - `{ no: condicion }`: la contraria.
 * - `{ campo, operador, valor }`: una regla (operadores en `tipos.js`).
 *
 * Las fechas se escriben `AAAA-MM-DD`; `en_periodo` recibe el nombre de un
 * período relativo («mes_pasado») o `{ desde, hasta }`.
 */

import { claveDeBusqueda, claveDeOriginal, numeroDeDia } from "./codificacion.js";
import { diaDe, rangoDePeriodo } from "./fechas.js";
import { NUMERICOS, OPERADORES_VALIDOS, tipoDe } from "./tipos.js";

const MS_POR_DIA = 86_400_000;
const OPERADOR_NUMERICO = { "=": 1, "!=": 2, "<": 3, "<=": 4, ">": 5, ">=": 6, entre: 7 };
const MODO_TEXTO = { contiene: 1, no_contiene: 2, empieza: 3, "=": 4 };

/** Si un objeto es una regla (y no un conector). */
export function esRegla(nodo) {
    return Boolean(nodo) && typeof nodo === "object" && "campo" in nodo;
}

/** Campos que usa una condición, a cualquier profundidad. */
export function camposDe(nodo, campos = new Set()) {
    if (!nodo || typeof nodo !== "object") return campos;
    if (esRegla(nodo)) return campos.add(nodo.campo);
    for (const hijo of [nodo.no, ...(Array.isArray(nodo.y) ? nodo.y : []), ...(Array.isArray(nodo.o) ? nodo.o : [])]) camposDe(hijo, campos);
    return campos;
}

/**
 * Aplana conectores iguales, quita los de un solo hijo y descarta los vacíos:
 * `{ y: [{ y: [a, b] }, c] }` queda `{ y: [a, b, c] }`. Devuelve `null` si no
 * queda ninguna condición (es decir, «todo»).
 */
export function normalizar(nodo) {
    if (!nodo || typeof nodo !== "object") return null;
    if (esRegla(nodo)) return nodo;
    if ("no" in nodo) {
        const hijo = normalizar(nodo.no);
        return hijo ? { no: hijo } : null;
    }
    const conector = "y" in nodo ? "y" : "o" in nodo ? "o" : null;
    if (!conector || !Array.isArray(nodo[conector])) return null;
    const hijos = [];
    for (const crudo of nodo[conector]) {
        const hijo = normalizar(crudo);
        if (!hijo) continue;
        if (!esRegla(hijo) && conector in hijo) hijos.push(...hijo[conector]);
        else hijos.push(hijo);
    }
    if (hijos.length === 0) return null;
    return hijos.length === 1 ? hijos[0] : { [conector]: hijos };
}

/** Extremos en el número que usa el núcleo: día para fechas, milisegundos para fechas y horas. */
function extremosDeDia(dia, tipo) {
    const numero = numeroDeDia(dia);
    if (tipo === "fecha") return { inicio: numero, fin: numero };
    // Los momentos se comparan con el día local de quien filtra.
    const [anio, mes, d] = dia.split("-").map(Number);
    const inicio = new Date(anio, mes - 1, d).getTime();
    return { inicio, fin: inicio + MS_POR_DIA - 1 };
}

/** Regla sobre una fecha llevada a comparación numérica. */
function reglaDeFecha(columna, tipo, operador, valor, ahora) {
    if (operador === "en_periodo" || operador === "entre") {
        const rango = typeof valor === "string" ? rangoDePeriodo(valor, ahora) : Array.isArray(valor) ? { desde: valor[0], hasta: valor[1] } : valor;
        const desde = diaDe(rango?.desde);
        const hasta = diaDe(rango?.hasta);
        if (!desde && !hasta) return [4];
        if (!hasta) return [10, columna, 6, extremosDeDia(desde, tipo).inicio, 0];
        if (!desde) return [10, columna, 4, extremosDeDia(hasta, tipo).fin, 0];
        return [10, columna, 7, extremosDeDia(desde, tipo).inicio, extremosDeDia(hasta, tipo).fin];
    }
    const dia = diaDe(valor);
    if (!dia) throw new Error(`tabla-datos: «${valor}» no es una fecha.`);
    const { inicio, fin } = extremosDeDia(dia, tipo);
    switch (operador) {
        case "=":
            return [10, columna, 7, inicio, fin];
        case "!=":
            return [3, [10, columna, 7, inicio, fin]].flat();
        case "<":
            return [10, columna, 3, inicio, 0];
        case "<=":
            return [10, columna, 4, fin, 0];
        case ">":
            return [10, columna, 5, fin, 0];
        default:
            return [10, columna, 6, inicio, 0];
    }
}

function reglaNumerica(columna, operador, valor) {
    const [a, b] = Array.isArray(valor) ? valor.map(Number) : [Number(valor), 0];
    if (!Number.isFinite(a) || (operador === "entre" && !Number.isFinite(b))) {
        throw new Error(`tabla-datos: «${valor}» no es un número.`);
    }
    return [10, columna, OPERADOR_NUMERICO[operador], a, b];
}

/** Regla sobre una categoría: por códigos del diccionario o por texto. */
function reglaDeCategoria(columna, tipo, operador, valor, campo, textos) {
    if (operador === "es_verdadero" || operador === "es_falso") {
        const codigo = campo.porClave.get("s");
        return [20, columna, operador === "es_verdadero" ? 1 : 2, codigo === undefined ? 0 : 1, ...(codigo === undefined ? [] : [codigo])];
    }
    const porTexto = operador in MODO_TEXTO && (tipo === "texto" || operador !== "=");
    if (porTexto) {
        textos.push(claveDeBusqueda(valor ?? ""));
        return [22, columna, MODO_TEXTO[operador], textos.length - 1];
    }
    // «=» y «!=» sobre selección, relación o booleano son «alguno de» / «ninguno de» con un valor.
    const valores = Array.isArray(valor) ? valor : [valor];
    const codigos = valores
        .map((original) => campo.porClave.get(claveDeOriginal(original, tipo)))
        .filter((codigo) => codigo !== undefined);
    const negar = operador === "no_en" || operador === "!=";
    return [20, columna, negar ? 2 : 1, codigos.length, ...codigos];
}

/**
 * Traduce una condición al programa del núcleo.
 * @param {object | null} condicion
 * @param {Map<string, { columna: number, tipo: string, porClave?: Map<string, number> }>} columnas
 * @param {Date} [ahora] referencia para los períodos relativos
 * @returns {{ programa: number[], textos: string[] }}
 */
export function compilar(condicion, columnas, ahora = new Date()) {
    const textos = [];
    const traducir = (nodo) => {
        if (esRegla(nodo)) return traducirRegla(nodo);
        if ("no" in nodo) return [3, ...traducir(nodo.no)];
        const conector = "y" in nodo ? "y" : "o";
        return [conector === "y" ? 1 : 2, nodo[conector].length, ...nodo[conector].flatMap(traducir)];
    };
    const traducirRegla = ({ campo: nombre, operador, valor }) => {
        const campo = columnas.get(nombre);
        if (!campo) throw new Error(`tabla-datos: el campo «${nombre}» no existe.`);
        if (!OPERADORES_VALIDOS.has(operador)) throw new Error(`tabla-datos: operador desconocido «${operador}».`);
        const { columna, tipo } = campo;
        if (operador === "con_valor" || operador === "sin_valor") return [21, columna, operador === "con_valor" ? 1 : 0];
        if (tipo === "fecha" || tipo === "fechahora") return reglaDeFecha(columna, tipo, operador, valor, ahora);
        if (NUMERICOS.has(tipo)) return reglaNumerica(columna, operador, valor);
        return reglaDeCategoria(columna, tipoDe({ tipo }), operador, valor, campo, textos);
    };
    const normalizada = normalizar(condicion);
    return { programa: normalizada ? traducir(normalizada) : [], textos };
}
