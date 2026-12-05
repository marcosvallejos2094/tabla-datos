/**
 * `MotorDatos`: la tabla sin interfaz. Recibe los registros y la definición de
 * los campos, y responde consultas (condición, orden, tramo y totales) con el
 * núcleo WebAssembly. Sirve en el navegador y en Node.
 *
 * ```js
 * const motor = await MotorDatos.crear({ datos, campos });
 * const { registros, total, totales } = motor.consultar({
 *     condicion: { campo: "sucursal", operador: "en", valor: [3] },
 *     orden: [{ campo: "fecha", descendente: true }],
 *     desde: 0, limite: 80, sumar: ["total"],
 * });
 * ```
 */

import { codificarAgrupacion, condicionDeCategoria } from "./agrupacion.js";
import { codificarCategoria, numeroDe } from "./codificacion.js";
import { compilar } from "./condiciones.js";
import { Nucleo } from "./nucleo.js";
import { NUMERICOS, tipoDe } from "./tipos.js";

const coladores = new Map();

/** Un comparador por idioma: crearlo cuesta varios milisegundos y se reusa. */
export function coladorPara(idioma) {
    let colador = coladores.get(idioma);
    if (!colador) {
        colador = new Intl.Collator(idioma, { numeric: true, sensitivity: "base" });
        coladores.set(idioma, colador);
    }
    return colador;
}

/** En un booleano, vacío es «No» (así filtra `es_falso`): el grupo vacío se suma al de No. */
function unirVacioConNo(grupos, textoNo) {
    const vacio = grupos.find((g) => g.clave === "");
    if (!vacio) return grupos;
    const no = grupos.find((g) => g.clave === "n");
    const resto = grupos.filter((g) => g !== vacio && g !== no);
    const unido = no
        ? { ...no, cantidad: no.cantidad + vacio.cantidad, totales: Object.fromEntries(Object.entries(no.totales).map(([c, v]) => [c, v + vacio.totales[c]])) }
        : { ...vacio, clave: "n", etiqueta: textoNo };
    return [unido, ...resto];
}

const esNumerica = (tipo) => NUMERICOS.has(tipo) || tipo === "fecha" || tipo === "fechahora";

export class MotorDatos {
    #nucleo;
    #datos = [];
    #campos = {};
    #idioma;
    #textos;
    /** @type {Map<string, { columna: number, tipo: string, diccionario?: object[], porClave?: Map<string, number> }>} */
    #columnas = new Map();
    /** Columnas derivadas para agrupar textos, números y fechas: `campo|periodo` → columna y entradas. */
    #derivadas = new Map();

    constructor(nucleo) {
        this.#nucleo = nucleo;
    }

    /**
     * @param {{ datos: object[], campos: Record<string, object>, idioma?: string, textos?: { si: string, no: string } }} opciones
     */
    static async crear({ datos = [], campos = {}, idioma = "es-PY", textos = { si: "Sí", no: "No" } } = {}) {
        const motor = new MotorDatos(await Nucleo.crear());
        motor.#idioma = idioma;
        motor.#textos = textos;
        motor.#campos = campos;
        motor.actualizar(datos);
        return motor;
    }

    get campos() {
        return this.#campos;
    }

    get cantidad() {
        return this.#datos.length;
    }

    /** Reemplaza los datos (misma definición de campos). */
    actualizar(datos) {
        this.#datos = Array.isArray(datos) ? datos : [];
        this.#columnas.clear();
        this.#derivadas.clear();
        this.#nucleo.iniciar(this.#datos.length);
        const colador = coladorPara(this.#idioma);
        for (const [nombre, definicion] of Object.entries(this.#campos)) {
            const tipo = tipoDe(definicion);
            if (esNumerica(tipo)) {
                const valores = Float64Array.from(this.#datos, (registro) => numeroDe(registro?.[nombre], tipo));
                this.#columnas.set(nombre, { columna: this.#nucleo.agregarNumerica(valores), tipo });
            } else {
                const { codigos, inicios, diccionario, porClave } = codificarCategoria(this.#datos, nombre, definicion, colador, this.#textos);
                const claves = diccionario.map((entrada) => entrada.busqueda);
                const columna = this.#nucleo.agregarCategorica(codigos, inicios, claves);
                this.#columnas.set(nombre, { columna, tipo, diccionario, porClave });
            }
        }
    }

    /**
     * Valores distintos de un campo de categorías, en el orden en que se ven:
     * sirve para ofrecer opciones al filtrar.
     * @returns {{ valor: unknown, etiqueta: string }[]}
     */
    valoresDe(nombre) {
        return (this.#columnas.get(nombre)?.diccionario ?? []).map(({ original, etiqueta }) => ({ valor: original, etiqueta }));
    }

    /**
     * @param {{ condicion?: object | null, orden?: { campo: string, descendente?: boolean }[], desde?: number, limite?: number, sumar?: string[], ahora?: Date }} consulta
     * @returns {{ registros: object[], indices: Uint32Array, total: number, totales: Record<string, number> }}
     */
    consultar({ condicion = null, orden = [], desde = 0, limite = 80, sumar = [], ahora } = {}) {
        const programa = compilar(condicion, this.#columnas, ahora);
        const criterios = orden
            .filter(({ campo }) => this.#columnas.has(campo))
            .map(({ campo, descendente }) => [this.#columnas.get(campo).columna, Boolean(descendente)]);
        const sumables = sumar.filter((campo) => NUMERICOS.has(this.#columnas.get(campo)?.tipo));
        const { total, totales } = this.#nucleo.consultar(
            programa,
            criterios,
            sumables.map((campo) => this.#columnas.get(campo).columna),
        );
        const indices = this.#nucleo.pagina(desde, limite);
        return {
            registros: Array.from(indices, (indice) => this.#datos[indice]),
            indices,
            total,
            totales: Object.fromEntries(sumables.map((campo, i) => [campo, totales[i]])),
        };
    }

    /**
     * Grupos de los registros que cumplen la condición, por los valores de un campo.
     * Las fechas se agrupan por `periodo` (`anio`, `trimestre`, `mes`, `semana`, `dia`).
     * @param {{ condicion?: object | null, campo: string, periodo?: string, sumar?: string[], ahora?: Date }} pedido
     * @returns {{ clave: string, etiqueta: string | number | null, cantidad: number, totales: Record<string, number>, condicion: object }[]}
     */
    agrupar({ condicion = null, campo, periodo = "mes", sumar = [], ahora } = {}) {
        const info = this.#columnas.get(campo);
        if (!info) throw new Error(`tabla-datos: el campo «${campo}» no existe.`);
        const propia = info.diccionario && info.tipo !== "texto";
        let columna;
        let entradas;
        if (propia) {
            columna = info.columna;
            entradas = info.diccionario.map((entrada) => ({ clave: entrada.clave, etiqueta: entrada.etiqueta, condicion: condicionDeCategoria(campo, info.tipo, entrada) }));
        } else {
            const derivada = this.#derivada(campo, info.tipo, periodo);
            ({ columna, entradas } = derivada);
        }
        const sumables = sumar.filter((c) => NUMERICOS.has(this.#columnas.get(c)?.tipo));
        const grupos = this.#nucleo.agrupar(
            compilar(condicion, this.#columnas, ahora),
            columna,
            sumables.map((c) => this.#columnas.get(c).columna),
        );
        const lista = grupos.map(({ codigo, cantidad, totales }) => {
            const entrada = codigo === 0xffff_ffff ? null : entradas[codigo];
            return {
                clave: entrada?.clave ?? "",
                etiqueta: entrada?.etiqueta ?? null,
                cantidad,
                totales: Object.fromEntries(sumables.map((c, i) => [c, totales[i]])),
                condicion: entrada?.condicion ?? condicionDeCategoria(campo, info.tipo, null),
            };
        });
        return info.tipo === "booleano" ? unirVacioConNo(lista, this.#textos.no) : lista;
    }

    #derivada(campo, tipo, periodo) {
        const clave = `${campo}|${tipo === "fecha" || tipo === "fechahora" ? periodo : ""}`;
        let derivada = this.#derivadas.get(clave);
        if (!derivada) {
            const contexto = { locale: this.#idioma, trimestre: this.#textos.trimestre ?? "T{numero} {anio}", semana: this.#textos.semana ?? "S{numero} {anio}" };
            const { codigos, claves, entradas } = codificarAgrupacion(this.#datos, campo, tipo, periodo, contexto);
            derivada = { columna: this.#nucleo.agregarCategorica(codigos, null, claves), entradas };
            this.#derivadas.set(clave, derivada);
        }
        return derivada;
    }

    /** Todos los registros que cumplen la última consulta (para «seleccionar todo»). */
    todosLosDeLaConsulta() {
        return Array.from(this.#nucleo.pagina(0, 0xffff_ffff), (indice) => this.#datos[indice]);
    }
}
