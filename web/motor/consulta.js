/**
 * Lo que el usuario pidió buscar, en grupos. Cada grupo se ve como una faceta
 * en el buscador:
 * - `campo`: valores escritos para un campo («Nombre: chipa o mbejú»).
 * - `filtro`: filtros predefinidos del mismo grupo («Activos o Con stock»).
 * - `regla`: una condición armada en el editor de reglas.
 *
 * Dentro de un grupo las condiciones se suman con O; entre grupos, con Y. Así
 * escribir dos nombres trae cualquiera de los dos, pero un nombre y una
 * categoría trae lo que cumple ambos: lo que la gente espera al buscar.
 */

import { camposDe, esRegla, normalizar } from "./condiciones.js";

export class Consulta {
    /** @type {object[]} */
    #grupos = [];
    #siguienteId = 1;
    /** Niveles de agrupación, en orden: `{ campo, periodo? }`. No filtra: ordena en grupos. */
    #agrupacion = [];
    /** @type {Map<string, { nombre: string, etiqueta: string, condicion: object, grupo?: string | number }>} */
    #filtros;

    /** @param {{ nombre: string, etiqueta: string, condicion: object, grupo?: string | number }[]} filtros predefinidos */
    constructor(filtros = []) {
        this.#filtros = new Map(filtros.map((filtro) => [filtro.nombre, filtro]));
    }

    get grupos() {
        return this.#grupos;
    }

    get agrupacion() {
        return this.#agrupacion;
    }

    /** Suma o quita un nivel de agrupación (el mismo campo con otro período es otro nivel). */
    alternarAgrupacion(campo, periodo) {
        const igual = (a) => a.campo === campo && (a.periodo ?? null) === (periodo ?? null);
        if (this.#agrupacion.some(igual)) this.#agrupacion = this.#agrupacion.filter((a) => !igual(a));
        else this.#agrupacion = [...this.#agrupacion, periodo ? { campo, periodo } : { campo }];
    }

    /** @param {(campo: string) => boolean} [campoValido] los niveles con campos desconocidos se descartan */
    fijarAgrupacion(niveles, campoValido = () => true) {
        this.#agrupacion = Array.isArray(niveles)
            ? niveles
                  .filter((n) => typeof n?.campo === "string" && campoValido(n.campo))
                  .map((n) => (typeof n.periodo === "string" ? { campo: n.campo, periodo: n.periodo } : { campo: n.campo }))
            : [];
    }

    quitarAgrupacion() {
        this.#agrupacion = [];
    }

    get filtros() {
        return [...this.#filtros.values()];
    }

    /** Si un filtro predefinido está aplicado. */
    filtroActivo(nombre) {
        return this.#grupos.some((g) => g.tipo === "filtro" && g.nombres.includes(nombre));
    }

    /**
     * Suma un valor buscado en un campo; el mismo valor dos veces no se repite.
     * @param {string} campo
     * @param {{ operador: string, valor: unknown, etiqueta: string }} item
     */
    agregarValor(campo, { operador, valor, etiqueta }) {
        let grupo = this.#grupos.find((g) => g.tipo === "campo" && g.campo === campo);
        if (!grupo) {
            grupo = { id: this.#siguienteId++, tipo: "campo", campo, valores: [] };
            this.#grupos.push(grupo);
        }
        const igual = (v) => v.operador === operador && JSON.stringify(v.valor) === JSON.stringify(valor);
        if (!grupo.valores.some(igual)) grupo.valores.push({ operador, valor, etiqueta });
    }

    /** Aplica o quita un filtro predefinido (se agrupa con los de su mismo `grupo`). */
    alternarFiltro(nombre) {
        const filtro = this.#filtros.get(nombre);
        if (!filtro) return;
        const clave = filtro.grupo ?? filtro.nombre;
        const activo = this.#grupos.find((g) => g.tipo === "filtro" && g.nombres.includes(nombre));
        if (activo) {
            activo.nombres = activo.nombres.filter((n) => n !== nombre);
            if (activo.nombres.length === 0) this.quitar(activo.id);
            return;
        }
        const grupo = this.#grupos.find((g) => g.tipo === "filtro" && g.clave === clave);
        if (grupo) grupo.nombres.push(nombre);
        else this.#grupos.push({ id: this.#siguienteId++, tipo: "filtro", clave, nombres: [nombre] });
    }

    /**
     * Suma una condición del editor. Si es «todas estas reglas», cada regla queda
     * como faceta aparte: se pueden quitar de a una sin rehacer las demás.
     * Con `reemplazar`, ocupa el lugar de ese grupo (al editar una faceta).
     * @param {object} condicion
     * @param {(condicion: object) => string} describir texto de cada faceta
     * @param {number} [reemplazar] id del grupo que se edita
     */
    agregarCondicion(condicion, describir, reemplazar) {
        const normalizada = normalizar(condicion);
        const partes = !normalizada ? [] : !esRegla(normalizada) && "y" in normalizada ? normalizada.y : [normalizada];
        const nuevos = partes.map((parte) => ({ id: this.#siguienteId++, tipo: "regla", condicion: parte, descripcion: describir(parte) }));
        const posicion = this.#grupos.findIndex((g) => g.id === reemplazar);
        if (posicion >= 0) this.#grupos.splice(posicion, 1, ...nuevos);
        else this.#grupos.push(...nuevos);
    }

    quitar(id) {
        this.#grupos = this.#grupos.filter((g) => g.id !== id);
    }

    quitarUltimo() {
        this.#grupos.pop();
    }

    limpiar() {
        this.#grupos = [];
    }

    /** Condición de un grupo (sus partes unidas con O). */
    condicionDeGrupo(grupo) {
        const partes =
            grupo.tipo === "campo"
                ? grupo.valores.map(({ operador, valor, etiqueta }) =>
                      // Las etiquetas viajan con la regla solo para mostrarla (el editor no sabe el nombre de un id).
                      Array.isArray(valor) ? { campo: grupo.campo, operador, valor, etiquetas: [etiqueta] } : { campo: grupo.campo, operador, valor },
                  )
                : grupo.tipo === "filtro"
                  ? grupo.nombres.map((nombre) => this.#filtros.get(nombre)?.condicion).filter(Boolean)
                  : [grupo.condicion];
        return normalizar({ o: partes });
    }

    /** Condición completa: los grupos unidos con Y; `null` si no se pide nada. */
    condicion() {
        return normalizar({ y: this.#grupos.map((grupo) => this.condicionDeGrupo(grupo)) });
    }

    /** Estado para guardar y restaurar (en la URL, en una base…). */
    get estado() {
        return structuredClone(this.#grupos);
    }

    /**
     * Restaura grupos guardados. El estado puede venir de una URL o de una
     * versión anterior: se arma de nuevo cada grupo con solo lo conocido, los
     * `id` se renumeran (van a atributos HTML) y se descarta lo que nombre un
     * campo o un filtro que ya no existe.
     * @param {unknown} grupos
     * @param {(campo: string) => boolean} [campoValido]
     */
    restaurar(grupos, campoValido = () => true) {
        const limpios = [];
        for (const grupo of Array.isArray(grupos) ? grupos : []) {
            const limpio = this.#grupoLimpio(grupo, campoValido);
            if (limpio) limpios.push({ id: limpios.length + 1, ...limpio });
        }
        this.#grupos = limpios;
        this.#siguienteId = limpios.length + 1;
    }

    #grupoLimpio(grupo, campoValido) {
        if (!grupo || typeof grupo !== "object") return null;
        if (grupo.tipo === "campo") {
            if (typeof grupo.campo !== "string" || !campoValido(grupo.campo) || !Array.isArray(grupo.valores)) return null;
            const valores = grupo.valores
                .filter((v) => v && typeof v.operador === "string")
                .map((v) => ({ operador: v.operador, valor: structuredClone(v.valor), etiqueta: String(v.etiqueta ?? "") }));
            return valores.length ? { tipo: "campo", campo: grupo.campo, valores } : null;
        }
        if (grupo.tipo === "filtro") {
            const nombres = Array.isArray(grupo.nombres) ? grupo.nombres.filter((n) => this.#filtros.has(n)) : [];
            if (!nombres.length) return null;
            const primero = this.#filtros.get(nombres[0]);
            return { tipo: "filtro", clave: primero.grupo ?? primero.nombre, nombres };
        }
        if (grupo.tipo === "regla") {
            const condicion = normalizar(structuredClone(grupo.condicion));
            if (!condicion || ![...camposDe(condicion)].every((c) => typeof c === "string" && campoValido(c))) return null;
            return { tipo: "regla", condicion, descripcion: String(grupo.descripcion ?? "") };
        }
        return null;
    }
}
