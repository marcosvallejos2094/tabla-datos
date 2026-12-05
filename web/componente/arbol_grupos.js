/**
 * Árbol de grupos: qué grupos están abiertos y cómo se arma la lista de filas
 * que se dibuja (grupos, registros de los grupos abiertos y «ver más»).
 *
 * Cada grupo se identifica por su ruta (`/categoria:i:3/fecha:2026-12`), así
 * siguen abiertos al cambiar el filtro o el orden mientras existan.
 */

import { normalizar } from "../motor/condiciones.js";

/** Grupos por nivel y registros por grupo abierto que se muestran antes de «ver más». */
const TANDA_DE_GRUPOS = 100;
const TANDA_DE_REGISTROS = 80;

const unir = (condiciones) => normalizar({ y: condiciones });

export class ArbolDeGrupos {
    /** ruta → cuántos registros mostrar (en el último nivel) */
    #abiertos = new Map();
    /** ruta del padre → cuántos grupos mostrar */
    #topes = new Map();

    limpiar() {
        this.#abiertos.clear();
        this.#topes.clear();
    }

    alternar(ruta) {
        if (this.#abiertos.has(ruta)) {
            // Al cerrar se olvidan también los grupos de adentro.
            for (const clave of [...this.#abiertos.keys()]) if (clave === ruta || clave.startsWith(`${ruta}/`)) this.#abiertos.delete(clave);
        } else {
            this.#abiertos.set(ruta, TANDA_DE_REGISTROS);
        }
    }

    abierto(ruta) {
        return this.#abiertos.has(ruta);
    }

    /** Más registros de un grupo abierto (`registros`) o más grupos de un nivel. */
    verMas(ruta, tipo) {
        if (tipo === "grupos") this.#topes.set(ruta, (this.#topes.get(ruta) ?? TANDA_DE_GRUPOS) + TANDA_DE_GRUPOS);
        else this.#abiertos.set(ruta, (this.#abiertos.get(ruta) ?? TANDA_DE_REGISTROS) + TANDA_DE_REGISTROS);
    }

    /**
     * @param {{ origen: object, condicion: object | null, niveles: { campo: string, periodo?: string }[], orden: object[], sumar: string[] }} pedido
     * @returns {Promise<{ filas: object[], registros: object[], cantidadDeGrupos: number }>}
     */
    async cargar({ origen, condicion, niveles, orden, sumar }) {
        const filas = [];
        const registros = [];
        let cantidadDeGrupos = 0;
        const recorrer = async (nivel, condiciones, rutaPadre) => {
            const { campo, periodo } = niveles[nivel];
            let grupos = await origen.agrupar({ condicion: unir(condiciones), campo, periodo, sumar });
            // De mayor a menor si se ordenó así por el mismo campo; el vacío sigue al final.
            if (orden.find((o) => o.campo === campo)?.descendente) {
                const vacios = grupos.filter((g) => g.clave === "");
                grupos = [...grupos.filter((g) => g.clave !== "").reverse(), ...vacios];
            }
            if (nivel === 0) cantidadDeGrupos = grupos.length;
            const tope = this.#topes.get(rutaPadre) ?? TANDA_DE_GRUPOS;
            for (const grupo of grupos.slice(0, tope)) {
                const ruta = `${rutaPadre}/${campo}${periodo ? `.${periodo}` : ""}:${grupo.clave}`;
                const abierto = this.#abiertos.has(ruta);
                filas.push({ tipo: "grupo", nivel, ruta, campo, grupo, abierto });
                if (!abierto) continue;
                const propias = [...condiciones, grupo.condicion];
                if (nivel + 1 < niveles.length) {
                    await recorrer(nivel + 1, propias, ruta);
                    continue;
                }
                const limite = this.#abiertos.get(ruta);
                const r = await origen.consultar({ condicion: unir(propias), orden, desde: 0, limite, sumar: [] });
                for (const registro of r.registros) {
                    filas.push({ tipo: "registro", nivel: nivel + 1, indice: registros.length });
                    registros.push(registro);
                }
                if (r.total > r.registros.length) filas.push({ tipo: "mas", que: "registros", nivel: nivel + 1, ruta, faltan: r.total - r.registros.length });
            }
            if (grupos.length > tope) filas.push({ tipo: "mas", que: "grupos", nivel, ruta: rutaPadre, faltan: grupos.length - tope });
        };
        await recorrer(0, condicion ? [condicion] : [], "");
        return { filas, registros, cantidadDeGrupos };
    }
}
