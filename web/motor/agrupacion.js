/**
 * Agrupar: qué valor de agrupación tiene cada registro y con qué condición se
 * vuelven a encontrar los registros de un grupo.
 *
 * Las selecciones, relaciones, etiquetas y booleanos ya tienen su columna de
 * categorías. Para textos, números y fechas se arma una columna derivada (una
 * vez, y queda guardada): textos sin distinguir mayúsculas ni tildes, números
 * por valor exacto y fechas por período (año, trimestre, mes, semana o día).
 *
 * Cada grupo lleva su `condicion` en el formato público: abrirlo es consultar
 * con esa condición sumada, igual en memoria que contra un servidor.
 */

import { claveDeBusqueda, numeroDe } from "./codificacion.js";
import { diaDe, textoDeFecha } from "./fechas.js";

/** Períodos para agrupar fechas, en el orden en que se ofrecen. */
export const PERIODOS_DE_AGRUPACION = Object.freeze(["anio", "trimestre", "mes", "semana", "dia"]);

const dosCifras = (n) => String(n).padStart(2, "0");

/** Día local (`AAAA-MM-DD`) de una fecha o de un momento. */
function diaLocal(valor, tipo) {
    if (tipo === "fecha") return diaDe(valor);
    const momento = numeroDe(valor, "fechahora");
    return Number.isFinite(momento) ? textoDeFecha(new Date(momento)) : null;
}

/** Semana ISO (lunes a domingo; la semana 1 tiene el primer jueves del año). */
function semanaIso(anio, mes, dia) {
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));
    const diaSemana = fecha.getUTCDay() || 7;
    fecha.setUTCDate(fecha.getUTCDate() + 4 - diaSemana); // el jueves de esa semana
    const anioIso = fecha.getUTCFullYear();
    const numero = Math.ceil(((fecha - Date.UTC(anioIso, 0, 1)) / 86_400_000 + 1) / 7);
    const lunes = new Date(Date.UTC(anio, mes - 1, dia - diaSemana + 1));
    return { anioIso, numero, lunes };
}

const textoUtc = (fecha) => `${fecha.getUTCFullYear()}-${dosCifras(fecha.getUTCMonth() + 1)}-${dosCifras(fecha.getUTCDate())}`;

/**
 * Período de un día: clave que ordena bien como texto, rango y nombre.
 * @param {string} dia `AAAA-MM-DD`
 * @param {string} periodo uno de `PERIODOS_DE_AGRUPACION`
 * @param {{ locale: string, trimestre: string, semana: string }} contexto
 */
export function periodoDeDia(dia, periodo, contexto) {
    const [anio, mes, d] = dia.split("-").map(Number);
    const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
    const rellenar = (plantilla, valores) => plantilla.replace(/\{(\w+)\}/g, (_, k) => String(valores[k] ?? ""));
    switch (periodo) {
        case "anio":
            return { clave: String(anio), desde: `${anio}-01-01`, hasta: `${anio}-12-31`, etiqueta: String(anio) };
        case "trimestre": {
            const numero = Math.ceil(mes / 3);
            const fin = numero * 3;
            return {
                clave: `${anio}-T${numero}`,
                desde: `${anio}-${dosCifras(fin - 2)}-01`,
                hasta: `${anio}-${dosCifras(fin)}-${ultimoDia(anio, fin)}`,
                etiqueta: rellenar(contexto.trimestre, { numero, anio }),
            };
        }
        case "semana": {
            const { anioIso, numero, lunes } = semanaIso(anio, mes, d);
            const domingo = new Date(lunes);
            domingo.setUTCDate(lunes.getUTCDate() + 6);
            return {
                clave: `${anioIso}-S${dosCifras(numero)}`,
                desde: textoUtc(lunes),
                hasta: textoUtc(domingo),
                etiqueta: rellenar(contexto.semana, { numero, anio: anioIso }),
            };
        }
        case "dia":
            return {
                clave: dia,
                desde: dia,
                hasta: dia,
                etiqueta: new Intl.DateTimeFormat(contexto.locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(anio, mes - 1, d)),
            };
        default: {
            const nombre = new Intl.DateTimeFormat(contexto.locale, { month: "long", year: "numeric" }).format(new Date(anio, mes - 1, 1));
            return {
                clave: `${anio}-${dosCifras(mes)}`,
                desde: `${anio}-${dosCifras(mes)}-01`,
                hasta: `${anio}-${dosCifras(mes)}-${ultimoDia(anio, mes)}`,
                etiqueta: nombre.charAt(0).toLocaleUpperCase(contexto.locale) + nombre.slice(1),
            };
        }
    }
}

/**
 * Columna derivada para agrupar un texto, un número o una fecha.
 * @returns {{ codigos: Uint32Array, claves: string[], entradas: { clave: string, etiqueta: string, condicion: object }[] }}
 */
export function codificarAgrupacion(datos, campo, tipo, periodo, contexto) {
    const porClave = new Map();
    const claveDeRegistro = new Array(datos.length);
    datos.forEach((registro, i) => {
        const valor = registro?.[campo];
        let entrada = null;
        if (tipo === "fecha" || tipo === "fechahora") {
            const dia = diaLocal(valor, tipo);
            if (dia) {
                const p = periodoDeDia(dia, periodo, contexto);
                entrada = { clave: p.clave, orden: p.clave, etiqueta: p.etiqueta, condicion: { campo, operador: "en_periodo", valor: { desde: p.desde, hasta: p.hasta } } };
            }
        } else if (tipo === "numero" || tipo === "moneda") {
            const numero = numeroDe(valor, tipo);
            if (Number.isFinite(numero)) entrada = { clave: String(numero), orden: numero, etiqueta: numero, condicion: { campo, operador: "=", valor: numero } };
        } else if (valor !== null && valor !== undefined && valor !== "" && valor !== false) {
            const texto = String(valor);
            const clave = claveDeBusqueda(texto);
            // El nombre del grupo es la primera forma en que aparece; agrupa «Ana» con «ana».
            entrada = { clave, orden: clave, etiqueta: texto, condicion: { campo, operador: "=", valor: texto } };
        }
        if (entrada && !porClave.has(entrada.clave)) porClave.set(entrada.clave, entrada);
        claveDeRegistro[i] = entrada?.clave ?? null;
    });
    const colador = new Intl.Collator(contexto.locale, { numeric: true, sensitivity: "base" });
    const entradas = [...porClave.values()].sort((a, b) =>
        typeof a.orden === "number" ? a.orden - b.orden : tipo === "texto" ? colador.compare(a.orden, b.orden) : a.orden < b.orden ? -1 : a.orden > b.orden ? 1 : 0,
    );
    const codigoDe = new Map(entradas.map((e, codigo) => [e.clave, codigo]));
    const codigos = Uint32Array.from(claveDeRegistro, (clave) => (clave === null ? 0xffff_ffff : codigoDe.get(clave)));
    return { codigos, claves: entradas.map((e) => claveDeBusqueda(String(e.etiqueta))), entradas };
}

/** Condición del grupo de una entrada del diccionario de una categoría propia. */
export function condicionDeCategoria(campo, tipo, entrada) {
    if (!entrada) return tipo === "booleano" ? { campo, operador: "es_falso" } : { campo, operador: "sin_valor" };
    if (tipo === "booleano") return { campo, operador: entrada.original ? "es_verdadero" : "es_falso" };
    return { campo, operador: "en", valor: [entrada.original], etiquetas: [entrada.etiqueta] };
}
