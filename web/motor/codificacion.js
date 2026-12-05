/**
 * Lleva los datos de entrada a lo que entiende el núcleo:
 * - cifras y fechas, a números (`NaN` = sin valor);
 * - el resto, a códigos de un diccionario ordenado alfabéticamente en el idioma,
 *   con la clave de búsqueda de cada entrada (minúsculas, sin tildes).
 *
 * Acepta las formas en que suelen llegar las relaciones desde un servidor:
 * `[id, nombre]` y `{ id, nombre }` (también `etiqueta` o `name`).
 */

import { diaDe } from "./fechas.js";
import { tipoDe } from "./tipos.js";

const MS_POR_DIA = 86_400_000;

/** Texto comparable para buscar: minúsculas y sin tildes («Ñandú» → «nandu»). */
export function claveDeBusqueda(texto) {
    return String(texto).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}

/** Número de día (desde 1970) de un `AAAA-MM-DD`, sin zona horaria. */
export function numeroDeDia(dia) {
    const [anio, mes, numero] = dia.split("-").map(Number);
    return Date.UTC(anio, mes - 1, numero) / MS_POR_DIA;
}

/** Valor numérico de una celda para el núcleo, o `NaN` si no hay. */
export function numeroDe(valor, tipo) {
    if (valor === null || valor === undefined || valor === "" || valor === false) return Number.NaN;
    if (tipo === "fecha") {
        const dia = diaDe(valor);
        return dia === null ? Number.NaN : numeroDeDia(dia);
    }
    if (tipo === "fechahora") {
        const momento = valor instanceof Date ? valor.getTime() : typeof valor === "number" ? valor : Date.parse(String(valor));
        return Number.isFinite(momento) ? momento : Number.NaN;
    }
    // Montos que llegan como texto o como objeto decimal de un servidor.
    const crudo = typeof valor === "object" && "decimal" in valor ? valor.decimal : valor;
    const numero = typeof crudo === "number" ? crudo : Number(crudo);
    return Number.isFinite(numero) ? numero : Number.NaN;
}

/**
 * Lleva un valor de categoría a `{ clave, etiqueta, original }` o `null` si está
 * vacío. `clave` identifica el valor (dos homónimos con distinto id son distintos).
 */
export function entradaDe(valor, tipo, opciones, textos) {
    if (valor === null || valor === undefined) return null;
    if (tipo === "booleano") {
        const si = Boolean(valor);
        return { clave: si ? "s" : "n", etiqueta: si ? textos.si : textos.no, original: si };
    }
    // false es «vacío» en todo lo que no es booleano: así lo entregan muchos servidores.
    if (valor === false || valor === "") return null;
    if (Array.isArray(valor) && valor.length === 2) {
        return { clave: `i:${valor[0]}`, etiqueta: String(valor[1] ?? valor[0]), original: valor[0] };
    }
    if (typeof valor === "object") {
        const etiqueta = valor.nombre ?? valor.etiqueta ?? valor.name ?? valor.id;
        return { clave: `i:${valor.id}`, etiqueta: String(etiqueta), original: valor.id };
    }
    if (tipo === "seleccion" && opciones?.has(valor)) {
        return { clave: `s:${valor}`, etiqueta: opciones.get(valor), original: valor };
    }
    return { clave: `t:${valor}`, etiqueta: String(valor), original: valor };
}

/** Clave con que se busca un valor original (el que usa una condición) en el diccionario. */
export function claveDeOriginal(original, tipo) {
    if (tipo === "booleano") return original ? "s" : "n";
    if (tipo === "relacion" || tipo === "etiquetas") return `i:${original}`;
    if (tipo === "seleccion") return `s:${original}`;
    return `t:${original}`;
}

/**
 * Codifica un campo de categoría. El diccionario queda ordenado como se tiene
 * que ver: No antes que Sí, la selección en el orden de sus opciones y lo demás
 * alfabético en el idioma (con números en orden natural: 2 antes que 10).
 * @returns {{ codigos: Uint32Array, inicios: Uint32Array | null, diccionario: object[], porClave: Map<string, number> }}
 */
export function codificarCategoria(datos, nombre, definicion, colador, textos) {
    const tipo = tipoDe(definicion);
    const opciones = definicion.opciones ? new Map(definicion.opciones) : null;
    const varios = tipo === "etiquetas";
    const entradas = new Map();
    const porRegistro = datos.map((registro) => {
        const crudo = registro?.[nombre];
        const lista = varios ? (Array.isArray(crudo) ? crudo : []) : [crudo];
        const claves = [];
        for (const valor of lista) {
            const entrada = entradaDe(valor, tipo, opciones, textos);
            if (!entrada) continue;
            if (!entradas.has(entrada.clave)) entradas.set(entrada.clave, entrada);
            claves.push(entrada.clave);
        }
        return claves;
    });

    const posicionDeOpcion = new Map([...(opciones?.keys() ?? [])].map((valor, i) => [`s:${valor}`, i]));
    const diccionario = [...entradas.values()].sort((a, b) => {
        if (tipo === "booleano") return a.clave === "n" ? -1 : 1;
        const pa = posicionDeOpcion.get(a.clave) ?? Infinity;
        const pb = posicionDeOpcion.get(b.clave) ?? Infinity;
        if (pa !== pb) return pa - pb;
        return colador.compare(a.etiqueta, b.etiqueta);
    });
    for (const entrada of diccionario) entrada.busqueda = claveDeBusqueda(entrada.etiqueta);
    const porClave = new Map(diccionario.map((entrada, codigo) => [entrada.clave, codigo]));

    const SIN_CODIGO = 0xffff_ffff;
    let codigos;
    let inicios = null;
    if (varios) {
        inicios = new Uint32Array(datos.length + 1);
        const todos = [];
        porRegistro.forEach((claves, i) => {
            for (const clave of claves) todos.push(porClave.get(clave));
            inicios[i + 1] = todos.length;
        });
        codigos = Uint32Array.from(todos);
    } else {
        codigos = Uint32Array.from(porRegistro, (claves) => (claves.length ? porClave.get(claves[0]) : SIN_CODIGO));
    }
    return { codigos, inicios, diccionario, porClave };
}
