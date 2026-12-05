/**
 * Columnas con la mano: arrastrar el borde derecho de un encabezado cambia el
 * ancho (doble clic lo ajusta al contenido) y arrastrar el encabezado mueve la
 * columna. Con teclado, sobre el encabezado: Alt+←/→ mueve, Alt+Mayús+←/→
 * angosta o ensancha.
 *
 * Mientras se arrastra no se redibuja nada: las celdas se desplazan con
 * `transform`, siguiendo al puntero 1:1 desde donde se tomó, y las vecinas se
 * corren para mostrar el lugar de destino. Recién al soltar se reordena.
 */

/** Píxeles que hay que mover antes de que un toque se vuelva arrastre (un clic sigue ordenando). */
const UMBRAL = 6;
export const ANCHO_MINIMO = 48;
const PASO_DE_TECLADO = 16;
const BORDE_DE_AUTODESPLAZAMIENTO = 40;
const ASENTAR_MS = 160;

/**
 * Celda de una fila que ocupa exactamente la columna `indice`, contando los
 * `colspan` (las filas de grupo y de «ver más» juntan varias columnas en una).
 * Devuelve `null` si esa columna está dentro de una celda más ancha.
 */
export function celdaDeColumna(fila, indice) {
    let inicio = 0;
    for (const celda of fila.cells) {
        if (inicio === indice) return celda.colSpan === 1 ? celda : null;
        inicio += celda.colSpan;
        if (inicio > indice) return null;
    }
    return null;
}

const movimientoReducido = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export class ArrastreDeColumnas {
    #tabla;
    #desplazable;
    #ctx;
    #gesto = null;
    /** Momento en que terminó un arrastre: el clic que lo sigue no debe ordenar. */
    #finDeArrastre = -Infinity;
    #alMover = (evento) => this.#mover(evento);
    #alSoltar = (evento) => this.#soltar(evento);
    #alTeclaDuranteGesto = (evento) => {
        if (evento.key === "Escape" && this.#gesto) {
            evento.preventDefault();
            this.#soltar(evento, true);
        }
    };

    /**
     * @param {HTMLTableElement} tabla
     * @param {HTMLElement} desplazable contenedor con scroll horizontal
     * @param {{ columnas: () => string[], desplazamiento: () => number, ancho: (campo: string) => number,
     *   congelar: () => void, fijarAncho: (campo: string, ancho: number, terminado: boolean) => void,
     *   autoajustar: (campo: string) => void, mover: (campo: string, destino: number) => void }} ctx
     */
    constructor(tabla, desplazable, ctx) {
        this.#tabla = tabla;
        this.#desplazable = desplazable;
        this.#ctx = ctx;
        tabla.addEventListener("pointerdown", (evento) => this.#presionar(evento));
        tabla.addEventListener(
            "click",
            (evento) => {
                if (performance.now() - this.#finDeArrastre < 400) {
                    evento.stopPropagation();
                    evento.preventDefault();
                    this.#finDeArrastre = -Infinity;
                }
            },
            true,
        );
        tabla.addEventListener("dblclick", (evento) => {
            const asa = evento.target.closest("[data-asa]");
            if (asa) ctx.autoajustar(asa.dataset.asa);
        });
        tabla.addEventListener("keydown", (evento) => this.#teclado(evento));
    }

    #presionar(evento) {
        if (evento.button !== 0 || this.#gesto) return;
        const asa = evento.target.closest("[data-asa]");
        if (asa) {
            evento.preventDefault(); // sin selección de texto
            this.#ctx.congelar();
            const campo = asa.dataset.asa;
            this.#gesto = { tipo: "ancho", campo, x0: evento.clientX, ancho0: this.#ctx.ancho(campo), ancho: this.#ctx.ancho(campo) };
            asa.setPointerCapture(evento.pointerId);
            document.documentElement.style.cursor = "col-resize";
        } else {
            const th = evento.target.closest("th[data-col]");
            if (!th) return;
            // Todavía no es arrastre: si no se mueve, el clic ordena como siempre.
            this.#gesto = { tipo: "quizas", th, campo: th.dataset.col, x0: evento.clientX, y0: evento.clientY, puntero: evento.pointerId };
        }
        document.addEventListener("pointermove", this.#alMover);
        document.addEventListener("pointerup", this.#alSoltar);
        document.addEventListener("pointercancel", this.#alSoltar);
        document.addEventListener("keydown", this.#alTeclaDuranteGesto, true);
    }

    #mover(evento) {
        const gesto = this.#gesto;
        if (!gesto) return;
        if (gesto.tipo === "ancho") {
            gesto.ancho = Math.max(ANCHO_MINIMO, Math.round(gesto.ancho0 + evento.clientX - gesto.x0));
            this.#ctx.fijarAncho(gesto.campo, gesto.ancho, false);
            return;
        }
        if (gesto.tipo === "quizas") {
            const dx = Math.abs(evento.clientX - gesto.x0);
            if (dx < UMBRAL || dx < Math.abs(evento.clientY - gesto.y0)) return;
            if (!this.#empezarMovimiento(evento)) return;
        }
        this.#seguirMovimiento(evento);
    }

    #empezarMovimiento(evento) {
        const { th, campo } = this.#gesto;
        const columnas = this.#ctx.columnas();
        const desplazamiento = this.#ctx.desplazamiento();
        const filas = [...this.#tabla.rows];
        // Celdas de cada columna en todas las filas; las que abarcan varias columnas (vacío, grupos) no se mueven.
        const celdas = columnas.map((_, k) => filas.map((fila) => celdaDeColumna(fila, desplazamiento + k)).filter(Boolean));
        const encabezados = columnas.map((c) => this.#tabla.querySelector(`th[data-col="${CSS.escape(c)}"]`));
        const origen = columnas.indexOf(campo);
        // La tabla se redibujó entre el toque y el arrastre (llegó una respuesta): no hay qué mover.
        if (!th.isConnected || origen === -1 || encabezados.some((e) => !e)) {
            this.#soltar(evento, true);
            return false;
        }
        const cajas = encabezados.map((e) => e.getBoundingClientRect());
        th.setPointerCapture(evento.pointerId);
        this.#tabla.classList.add("tdat-moviendo");
        for (const celda of celdas[origen]) celda.classList.add("tdat-movida");
        Object.assign(this.#gesto, {
            tipo: "mover",
            origen,
            destino: origen,
            celdas,
            izquierdas: cajas.map((c) => c.left),
            anchos: cajas.map((c) => c.width),
            scroll0: this.#desplazable.scrollLeft,
        });
        document.documentElement.style.cursor = "grabbing";
        return true;
    }

    #seguirMovimiento(evento) {
        const g = this.#gesto;
        const ultimo = g.anchos.length - 1;
        // Mueve la vista si el puntero llega al borde, para alcanzar columnas fuera de pantalla.
        const marco = this.#desplazable.getBoundingClientRect();
        if (evento.clientX > marco.right - BORDE_DE_AUTODESPLAZAMIENTO) this.#desplazable.scrollLeft += 12;
        else if (evento.clientX < marco.left + BORDE_DE_AUTODESPLAZAMIENTO) this.#desplazable.scrollLeft -= 12;
        const minimo = g.izquierdas[0] - g.izquierdas[g.origen];
        const maximo = g.izquierdas[ultimo] + g.anchos[ultimo] - (g.izquierdas[g.origen] + g.anchos[g.origen]);
        const dx = Math.min(maximo, Math.max(minimo, evento.clientX - g.x0 + this.#desplazable.scrollLeft - g.scroll0));
        for (const celda of g.celdas[g.origen]) celda.style.transform = `translateX(${dx}px)`;
        const centro = g.izquierdas[g.origen] + g.anchos[g.origen] / 2 + dx;
        const destino = g.izquierdas.filter((izq, k) => k !== g.origen && izq + g.anchos[k] / 2 < centro).length;
        if (destino === g.destino) return;
        g.destino = destino;
        // Las vecinas se corren el ancho de la columna tomada para dejarle lugar.
        g.celdas.forEach((celdas, k) => {
            if (k === g.origen) return;
            const corrimiento = k > g.origen && k <= destino ? -g.anchos[g.origen] : k < g.origen && k >= destino ? g.anchos[g.origen] : 0;
            for (const celda of celdas) celda.style.transform = corrimiento ? `translateX(${corrimiento}px)` : "";
        });
    }

    #soltar(evento, cancelar = false) {
        const g = this.#gesto;
        this.#gesto = null;
        document.removeEventListener("pointermove", this.#alMover);
        document.removeEventListener("pointerup", this.#alSoltar);
        document.removeEventListener("pointercancel", this.#alSoltar);
        document.removeEventListener("keydown", this.#alTeclaDuranteGesto, true);
        document.documentElement.style.cursor = "";
        if (!g || g.tipo === "quizas") return;
        this.#finDeArrastre = performance.now();
        if (g.tipo === "ancho") {
            this.#ctx.fijarAncho(g.campo, cancelar ? g.ancho0 : g.ancho, true);
            return;
        }
        const destino = cancelar || evento.type === "pointercancel" ? g.origen : g.destino;
        // La columna se asienta en su lugar nuevo y recién ahí se reordena de verdad.
        const final =
            destino > g.origen
                ? g.anchos.slice(g.origen + 1, destino + 1).reduce((a, b) => a + b, 0)
                : -g.anchos.slice(destino, g.origen).reduce((a, b) => a + b, 0);
        const limpiar = () => {
            this.#tabla.classList.remove("tdat-moviendo");
            for (const celdas of g.celdas) {
                for (const celda of celdas) {
                    celda.style.transform = "";
                    celda.classList.remove("tdat-movida", "tdat-asentando");
                }
            }
            if (destino !== g.origen) this.#ctx.mover(g.campo, destino);
        };
        if (movimientoReducido()) return limpiar();
        if (destino === g.origen) {
            g.celdas.forEach((celdas) => celdas.forEach((c) => (c.style.transform = "")));
        }
        for (const celda of g.celdas[g.origen]) {
            celda.classList.add("tdat-asentando");
            celda.style.transform = destino === g.origen ? "" : `translateX(${final}px)`;
        }
        setTimeout(limpiar, ASENTAR_MS);
    }

    #teclado(evento) {
        if (!evento.altKey || (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight")) return;
        const th = evento.target.closest("th[data-col]");
        if (!th) return;
        evento.preventDefault();
        const campo = th.dataset.col;
        const paso = evento.key === "ArrowRight" ? 1 : -1;
        if (evento.shiftKey) {
            this.#ctx.congelar();
            this.#ctx.fijarAncho(campo, Math.max(ANCHO_MINIMO, this.#ctx.ancho(campo) + paso * PASO_DE_TECLADO), true);
            return;
        }
        const columnas = this.#ctx.columnas();
        const destino = columnas.indexOf(campo) + paso;
        if (destino < 0 || destino >= columnas.length) return;
        this.#ctx.mover(campo, destino);
        // Se redibujó: el foco vuelve al encabezado de la misma columna.
        this.#tabla.querySelector(`th[data-col="${CSS.escape(campo)}"] :is(button, [tabindex])`)?.focus();
    }
}
