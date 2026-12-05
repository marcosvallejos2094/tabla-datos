/**
 * Puente con el núcleo WebAssembly: copia los datos a su memoria, llama y lee
 * la respuesta. Una instancia por tabla: cada una guarda sus columnas y su
 * última consulta, y libera todo al descartarse.
 */

import { obtenerModulo } from "../nucleo_wasm.js";

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

/** Textos seguidos, cada uno terminado en `\0`, como los espera el núcleo. */
function bytesDeTextos(textos) {
    return codificador.encode(textos.map((texto) => `${texto.replaceAll("\0", "")}\0`).join(""));
}

export class Nucleo {
    #wasm;

    /** @param {WebAssembly.Instance} instancia */
    constructor(instancia) {
        this.#wasm = instancia.exports;
    }

    static async crear() {
        const modulo = await obtenerModulo();
        return new Nucleo(await WebAssembly.instantiate(modulo, {}));
    }

    /**
     * Copia arreglos a la memoria del núcleo, ejecuta y libera aunque falle.
     * @param {ArrayBufferView[]} arreglos
     * @param {(...punteros: number[]) => number} accion recibe un puntero por arreglo
     */
    #conMemoria(arreglos, accion) {
        const reservas = arreglos.map((arreglo) => {
            const puntero = this.#wasm.reservar(arreglo.byteLength);
            // Sin memoria el núcleo devuelve 0: escribir ahí pisaría su propia memoria.
            if (puntero === 0) throw new Error("tabla-datos: el núcleo se quedó sin memoria.");
            new Uint8Array(this.#wasm.memory.buffer, puntero, arreglo.byteLength).set(
                new Uint8Array(arreglo.buffer, arreglo.byteOffset, arreglo.byteLength),
            );
            return { puntero, largo: arreglo.byteLength };
        });
        try {
            const estado = accion(...reservas.map((r) => r.puntero));
            const salida = this.#salida();
            if (estado !== 0) throw new Error(`tabla-datos: ${decodificador.decode(salida)}`);
            return salida;
        } finally {
            for (const { puntero, largo } of reservas) this.#wasm.liberar(puntero, largo);
        }
    }

    /** Copia del búfer de salida (la memoria del núcleo puede moverse después). */
    #salida() {
        const puntero = this.#wasm.salida_ptr();
        const largo = this.#wasm.salida_len();
        return new Uint8Array(this.#wasm.memory.buffer, puntero, largo).slice();
    }

    /** @param {number} registros */
    iniciar(registros) {
        this.#wasm.iniciar(registros);
    }

    /** @param {Float64Array} valores @returns {number} índice de la columna */
    agregarNumerica(valores) {
        const salida = this.#conMemoria([valores], (p) => this.#wasm.agregar_numerica(p, valores.length));
        return new DataView(salida.buffer).getUint32(0, true);
    }

    /**
     * @param {Uint32Array} codigos
     * @param {Uint32Array | null} inicios
     * @param {string[]} claves clave de búsqueda de cada entrada del diccionario
     */
    agregarCategorica(codigos, inicios, claves) {
        const bytes = bytesDeTextos(claves);
        const salida = this.#conMemoria([codigos, inicios ?? new Uint32Array(0), bytes], (c, i, b) =>
            this.#wasm.agregar_categorica(c, codigos.length, i, inicios ? 1 : 0, b, bytes.length),
        );
        return new DataView(salida.buffer).getUint32(0, true);
    }

    /**
     * @param {{ programa: number[], textos: string[] }} condicion
     * @param {[number, boolean][]} orden columna y si es descendente
     * @param {number[]} sumar columnas numéricas a totalizar
     * @returns {{ total: number, totales: number[] }}
     */
    consultar(condicion, orden, sumar) {
        const programa = Float64Array.from(condicion.programa);
        const textos = bytesDeTextos(condicion.textos);
        const pares = Int32Array.from(orden.flatMap(([columna, descendente]) => [columna, descendente ? 1 : 0]));
        const sumables = Uint32Array.from(sumar);
        const salida = this.#conMemoria([programa, textos, pares, sumables], (p, t, o, s) =>
            this.#wasm.consultar(p, programa.length, t, textos.length, o, orden.length, s, sumables.length),
        );
        const vista = new DataView(salida.buffer);
        const totales = sumar.map((_, i) => vista.getFloat64(4 + i * 8, true));
        return { total: vista.getUint32(0, true), totales };
    }

    /**
     * Agrupa por una columna de categorías lo que cumple la condición.
     * @returns {{ codigo: number, cantidad: number, totales: number[] }[]} `codigo` 0xffffffff = vacío
     */
    agrupar(condicion, columna, sumar) {
        const programa = Float64Array.from(condicion.programa);
        const textos = bytesDeTextos(condicion.textos);
        const sumables = Uint32Array.from(sumar);
        const salida = this.#conMemoria([programa, textos, sumables], (p, t, s) =>
            this.#wasm.agrupar(p, programa.length, t, textos.length, columna, s, sumables.length),
        );
        const valores = new Float64Array(salida.buffer, 0, salida.byteLength / 8);
        const paso = 2 + sumar.length;
        return Array.from({ length: valores[0] }, (_, i) => {
            const inicio = 1 + i * paso;
            return { codigo: valores[inicio], cantidad: valores[inicio + 1], totales: Array.from(valores.subarray(inicio + 2, inicio + paso)) };
        });
    }

    /** Posiciones de los registros de un tramo de la última consulta. */
    pagina(desde, limite) {
        const salida = this.#conMemoria([], () => this.#wasm.pagina(desde, limite));
        return new Uint32Array(salida.buffer, 0, salida.byteLength / 4);
    }
}
