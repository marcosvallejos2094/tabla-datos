/**
 * De dónde salen los registros: el motor local (todo en memoria, núcleo
 * WebAssembly) o un proveedor del proyecto que trae cada página del servidor.
 * Las dos formas responden igual, así el elemento no distingue entre ellas.
 *
 * Un proveedor es una función asíncrona:
 * `({ condicion, orden, desde, limite, sumar }) => ({ registros, total, totales? })`.
 * La condición llega en el formato público (ver `motor/condiciones.js`), lista
 * para traducirla a la consulta del servidor.
 */

import { MotorDatos } from "../motor/motor.js";
import { tipoDe } from "../motor/tipos.js";
import { filtrarOpciones } from "./buscador.js";

/** Máximo de registros que pide «seleccionar los N» a un servidor. */
export const TOPE_DE_SELECCION = 10_000;

export class OrigenLocal {
    #motor;

    static async crear({ datos, campos, idioma, textos }) {
        const origen = new OrigenLocal();
        origen.#motor = await MotorDatos.crear({ datos, campos, idioma, textos });
        return origen;
    }

    get motor() {
        return this.#motor;
    }

    get agrupa() {
        return true;
    }

    async consultar(consulta) {
        return this.#motor.consultar(consulta);
    }

    async opciones(campo, texto, limite) {
        return filtrarOpciones(this.#motor.valoresDe(campo), texto, limite);
    }

    async agrupar(pedido) {
        return this.#motor.agrupar(pedido);
    }

    /** Todos los registros que cumplen la condición (para «seleccionar los N»). */
    async todos(condicion) {
        return this.#motor.consultar({ condicion, desde: 0, limite: 0xffff_ffff }).registros;
    }
}

export class OrigenRemoto {
    #proveedor;
    #buscarOpciones;
    #agrupador;
    #campos;

    /**
     * @param {{ proveedor: Function, buscarOpciones?: Function, agrupador?: Function, campos: Record<string, object> }} opciones
     */
    constructor({ proveedor, buscarOpciones, agrupador, campos }) {
        this.#proveedor = proveedor;
        this.#buscarOpciones = buscarOpciones;
        this.#agrupador = agrupador;
        this.#campos = campos;
    }

    /** Sin `agrupador`, la tabla no ofrece agrupar. */
    get agrupa() {
        return typeof this.#agrupador === "function";
    }

    /**
     * El agrupador del proyecto devuelve `[{ valor, etiqueta, cantidad, totales?, condicion? }]`.
     * Sin `condicion`, se arma una con el valor (vacío si es `null`).
     */
    async agrupar({ condicion, campo, periodo, sumar }) {
        const grupos = (await this.#agrupador({ condicion, campo, periodo, sumar })) ?? [];
        const booleano = tipoDe(this.#campos[campo]) === "booleano";
        return grupos.map((g) => ({
            clave: g.valor === null || g.valor === undefined ? "" : JSON.stringify(g.valor),
            etiqueta: g.etiqueta ?? null,
            cantidad: Number(g.cantidad) || 0,
            totales: g.totales ?? {},
            condicion:
                g.condicion ??
                (booleano
                    ? { campo, operador: g.valor ? "es_verdadero" : "es_falso" }
                    : g.valor === null || g.valor === undefined
                      ? { campo, operador: "sin_valor" }
                      : { campo, operador: "en", valor: [g.valor], etiquetas: [g.etiqueta] }),
        }));
    }

    async consultar(consulta) {
        const respuesta = (await this.#proveedor(consulta)) ?? {};
        return {
            registros: Array.isArray(respuesta.registros) ? respuesta.registros : [],
            total: Number.isFinite(respuesta.total) ? respuesta.total : (respuesta.registros?.length ?? 0),
            totales: respuesta.totales ?? {},
        };
    }

    async opciones(campo, texto, limite) {
        return this.#buscarOpciones ? ((await this.#buscarOpciones(campo, texto, limite)) ?? []) : [];
    }

    /** En modo servidor, «seleccionar los N» trae a lo sumo `TOPE_DE_SELECCION` registros. */
    async todos(condicion) {
        const { total } = await this.consultar({ condicion, orden: [], desde: 0, limite: 1, sumar: [] });
        const limite = Math.min(total, TOPE_DE_SELECCION);
        return (await this.consultar({ condicion, orden: [], desde: 0, limite, sumar: [] })).registros;
    }
}

/**
 * Opciones para elegir valores de un campo. Booleanos y selecciones las tienen
 * en su definición: no hace falta preguntar a nadie.
 */
export async function opcionesDeCampo(origen, definicion, campo, texto, limite, contexto) {
    const tipo = tipoDe(definicion);
    if (tipo === "booleano") {
        return filtrarOpciones([{ valor: true, etiqueta: contexto.si }, { valor: false, etiqueta: contexto.no }], texto, limite);
    }
    if (tipo === "seleccion" && Array.isArray(definicion.opciones)) {
        const lista = definicion.opciones.map(([valor, etiqueta]) => ({ valor, etiqueta: String(etiqueta) }));
        return filtrarOpciones(lista, texto, limite);
    }
    if (typeof definicion.buscarOpciones === "function") return (await definicion.buscarOpciones(texto, limite)) ?? [];
    return origen ? origen.opciones(campo, texto, limite) : [];
}
