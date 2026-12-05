/**
 * Anchos de columna elegidos por el usuario.
 *
 * Mientras nadie toca un borde, la tabla reparte el ancho sola. Al primer
 * arrastre se «congela»: cada columna visible toma el ancho que tenía en
 * pantalla y la tabla pasa a `table-layout: fixed`, así cambiar una no mueve
 * las demás. La última columna (la del botón de columnas) no tiene ancho:
 * absorbe lo que sobra hasta el borde.
 */

import { ANCHO_MINIMO, celdaDeColumna } from "./arrastre_columnas.js";

/** Ancho que toma una columna que se muestra cuando los demás ya están fijos. */
const ANCHO_NUEVA = 140;

export class AnchosDeColumnas {
    /** @type {Map<string, number>} */
    #mapa = new Map();

    get hay() {
        return this.#mapa.size > 0;
    }

    ancho(campo) {
        return this.#mapa.get(campo) ?? ANCHO_NUEVA;
    }

    fijar(campo, ancho) {
        this.#mapa.set(campo, Math.max(ANCHO_MINIMO, Math.round(ancho)));
    }

    limpiar() {
        this.#mapa.clear();
    }

    /** Para el estado guardado: `{ campo: px }`. */
    get comoObjeto() {
        return Object.fromEntries(this.#mapa);
    }

    restaurar(anchos) {
        this.#mapa = new Map(
            Object.entries(anchos ?? {}).filter(([, px]) => Number.isFinite(px)).map(([c, px]) => [c, Math.max(ANCHO_MINIMO, px)]),
        );
    }

    /** Toma el ancho que hoy tiene en pantalla cada columna visible que todavía no tiene uno. */
    congelar(tabla, columnas) {
        for (const campo of columnas) {
            if (this.#mapa.has(campo)) continue;
            const ancho = tabla.querySelector(`th[data-col="${CSS.escape(campo)}"]`)?.getBoundingClientRect().width ?? 0;
            this.fijar(campo, ancho >= ANCHO_MINIMO ? ancho : ANCHO_NUEVA);
        }
    }

    /** Lleva los anchos a la tabla dibujada (sin redibujarla: sirve en pleno arrastre). */
    aplicar(tabla, columnas, seleccionable) {
        const fija = this.hay;
        tabla.classList.toggle("tdat-fija", fija);
        let suma = 0;
        for (const col of tabla.querySelectorAll("col[data-col]")) {
            const ancho = fija ? this.ancho(col.dataset.col) : null;
            col.style.width = ancho ? `${ancho}px` : "";
            suma += ancho ?? 0;
        }
        // Nunca más angosta que su contenedor; si las columnas suman más, hay scroll horizontal.
        const extras = `${seleccionable ? "var(--tdat-ancho-casilla) + " : ""}var(--tdat-ancho-final)`;
        tabla.style.width = fija ? `max(100%, calc(${suma}px + ${extras}))` : "";
        if (fija) for (const campo of columnas) if (!this.#mapa.has(campo)) this.fijar(campo, ANCHO_NUEVA);
    }

    /** Ajusta una columna a su contenido más ancho (encabezado y filas visibles). */
    autoajustar(tabla, campo, desplazamiento, columnas) {
        const col = tabla.querySelector(`col[data-col="${CSS.escape(campo)}"]`);
        if (!col) return;
        const indice = desplazamiento + columnas.indexOf(campo);
        // Con la columna al mínimo, el ancho de desplazamiento de cada celda es su contenido.
        col.style.width = "1px";
        let maximo = 0;
        for (const fila of tabla.rows) {
            const celda = celdaDeColumna(fila, indice);
            if (celda) maximo = Math.max(maximo, celda.scrollWidth);
        }
        this.fijar(campo, maximo + 2);
    }
}
