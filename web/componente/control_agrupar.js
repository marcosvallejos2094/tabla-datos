/**
 * «Agrupar» dentro del elemento: el menú, la faceta, los clics y el teclado
 * sobre las filas de grupo, y la consulta agrupada (totales generales más el
 * árbol de grupos abiertos).
 */

import { ArbolDeGrupos } from "./arbol_grupos.js";
import { htmlMenuAgrupar } from "./plantillas_grupos.js";

export class ControlDeAgrupar {
    #ctx;
    #arbol = new ArbolDeGrupos();
    /** Campos que el menú ofrece (las fechas, con sus períodos). */
    #ofrecidas = [];

    /**
     * @param {{ anfitrion: HTMLElement, consulta: () => import("../motor/consulta.js").Consulta, campos: () => object,
     *   textos: () => object, menus: import("./menus.js").MenusFlotantes, recargar: () => Promise<void>, alCambiarConsulta: () => void }} ctx
     */
    constructor(ctx) {
        this.#ctx = ctx;
    }

    reiniciar(ofrecidas) {
        this.#ofrecidas = ofrecidas;
        this.#arbol.limpiar();
    }

    #html() {
        return htmlMenuAgrupar(this.#ofrecidas, this.#ctx.consulta().agrupacion, this.#ctx.campos(), this.#ctx.textos());
    }

    /** Otra agrupación: los grupos abiertos ya no corresponden. */
    #cambiar(cambio) {
        cambio(this.#ctx.consulta());
        this.#arbol.limpiar();
        this.#ctx.alCambiarConsulta();
    }

    /** Quita la agrupación si hay (Retroceso con la caja vacía). */
    quitarSiHay() {
        if (!this.#ctx.consulta().agrupacion.length) return false;
        this.#cambiar((c) => c.quitarAgrupacion());
        return true;
    }

    /** Sin agrupación, una página; agrupada, los totales generales y el árbol. */
    async consultar(origen, consulta) {
        const niveles = this.#ctx.consulta().agrupacion;
        if (!niveles.length) return origen.consultar(consulta);
        const general = await origen.consultar({ ...consulta, desde: 0, limite: 0 });
        const arbol = await this.#arbol.cargar({ origen, condicion: consulta.condicion, niveles, orden: consulta.orden, sumar: consulta.sumar });
        return { total: general.total, totales: general.totales, ...arbol };
    }

    /** @returns {boolean} si el clic era suyo */
    alHacerClic(objetivo) {
        const { anfitrion, menus } = this.#ctx;
        const boton = anfitrion.querySelector('[data-accion="agrupar"]');
        if (objetivo.closest('[data-accion="agrupar"]')) {
            menus.alternar(boton, () => this.#html());
            return true;
        }
        if (objetivo.closest('[data-accion="quitar-agrupacion"]')) {
            this.#cambiar((c) => c.quitarAgrupacion());
            menus.cerrar();
            return true;
        }
        if (objetivo.closest('[data-quitar="agrupar"]')) {
            this.#cambiar((c) => c.quitarAgrupacion());
            return true;
        }
        if (objetivo.closest('.tdat-faceta[data-grupo="agrupar"]')) {
            menus.abrir(boton, this.#html());
            return true;
        }
        const opcion = objetivo.closest("[data-agrupar]");
        if (opcion) {
            const { agrupar: campo, periodo } = opcion.dataset;
            this.#cambiar((c) => c.alternarAgrupacion(campo, periodo));
            // El menú sigue abierto para sumar otro nivel; el foco vuelve a la misma opción.
            const menu = menus.abierto;
            if (menu) {
                menu.elemento.innerHTML = this.#html();
                const selector = `[data-agrupar="${CSS.escape(campo)}"]${periodo ? `[data-periodo="${periodo}"]` : ":not([data-periodo])"}`;
                menu.elemento.querySelector(selector)?.focus({ preventScroll: true });
            }
            return true;
        }
        const grupo = objetivo.closest("tr.tdat-grupo");
        if (grupo) {
            this.#arbol.alternar(grupo.dataset.ruta);
            this.#ctx.recargar();
            return true;
        }
        const mas = objetivo.closest("[data-mas]");
        if (mas) {
            this.#arbol.verMas(mas.dataset.mas, mas.dataset.que);
            this.#ctx.recargar();
            return true;
        }
        return false;
    }

    /** «Otro campo…»: suma ese campo como nivel (las fechas, por mes). */
    alCambiar(evento) {
        const selector = evento.target.closest?.("[data-agrupar-otro]");
        if (!selector?.value) return;
        const campo = selector.value;
        const tipo = this.#ctx.campos()[campo]?.tipo;
        const periodo = tipo === "fecha" || tipo === "fechahora" ? "mes" : undefined;
        const yaEsta = this.#ctx.consulta().agrupacion.some((a) => a.campo === campo && a.periodo === periodo);
        this.#ctx.menus.cerrar();
        if (!yaEsta) this.#cambiar((c) => c.alternarAgrupacion(campo, periodo));
    }

    /** Enter o espacio sobre una fila de grupo la abre o la cierra. */
    alPresionarTecla(evento) {
        const grupo = evento.target.closest?.("tr.tdat-grupo");
        if (!grupo || (evento.key !== "Enter" && evento.key !== " ")) return false;
        evento.preventDefault();
        const { ruta } = grupo.dataset;
        this.#arbol.alternar(ruta);
        this.#ctx.recargar().then(() => this.#ctx.anfitrion.querySelector(`tr.tdat-grupo[data-ruta="${CSS.escape(ruta)}"]`)?.focus());
        return true;
    }
}
