/**
 * Menús flotantes del componente: un menú anclado a un botón o encabezado y,
 * opcionalmente, un submenú al costado.
 * Se encarga de abrir, ubicar, cerrar y del teclado; qué va adentro lo decide
 * quien lo usa.
 *
 * Se ubican con `position: fixed` (coordenadas de la ventana) para que no los
 * corte un contenedor del proyecto con `overflow: hidden`. Por eso, al hacer
 * scroll o cambiar el tamaño de la ventana (también cuando un celular abre el
 * teclado), se vuelven a ubicar junto a su ancla en lugar de cerrarse.
 *
 * Si la tabla está dentro de un contenedor transformado (una tarjeta en 3D, un
 * modal que entra con animación…), el navegador ubica los `fixed` respecto de
 * ese contenedor y no de la ventana. En ese caso se ubican en sus coordenadas
 * locales y se ven transformados junto con él.
 */

const MARGEN = 8;

/** Mantiene una caja dentro de la ventana. */
function dentroDeLaVentana(inicio, tamanio, limite) {
    return Math.max(MARGEN, Math.min(inicio, limite - MARGEN - tamanio));
}

/**
 * Ancestro que hace de bloque contenedor de los `position: fixed` (transform,
 * filter, perspective, contain…), o `null` si es la ventana.
 */
function bloqueDeFijos(elemento) {
    for (let nodo = elemento.parentElement; nodo; nodo = nodo.parentElement) {
        const estilo = getComputedStyle(nodo);
        if (
            estilo.transform !== "none" ||
            estilo.perspective !== "none" ||
            estilo.filter !== "none" ||
            (estilo.backdropFilter ?? "none") !== "none" ||
            /paint|layout|strict|content/.test(estilo.contain) ||
            /transform|perspective|filter/.test(estilo.willChange) ||
            /size/.test(estilo.containerType ?? "")
        ) {
            return nodo;
        }
    }
    return null;
}

/** Posición de diseño (sin transformaciones ni scroll) respecto del documento. */
function posicionDeDiseno(elemento) {
    let izquierda = 0;
    let arriba = 0;
    for (let nodo = elemento; nodo; nodo = nodo.offsetParent) {
        izquierda += nodo.offsetLeft;
        arriba += nodo.offsetTop;
        if (nodo.offsetParent) {
            izquierda += nodo.offsetParent.clientLeft;
            arriba += nodo.offsetParent.clientTop;
        }
    }
    return { izquierda, arriba };
}

/** Caja de `elemento` en las coordenadas locales de `bloque` (su caja de relleno). */
function cajaEn(elemento, bloque) {
    const propia = posicionDeDiseno(elemento);
    const delBloque = posicionDeDiseno(bloque);
    let left = propia.izquierda - delBloque.izquierda - bloque.clientLeft;
    let top = propia.arriba - delBloque.arriba - bloque.clientTop;
    // Lo que se desplazó con scroll entre el elemento y el bloque.
    for (let nodo = elemento.parentElement; nodo && nodo !== bloque; nodo = nodo.parentElement) {
        left -= nodo.scrollLeft;
        top -= nodo.scrollTop;
    }
    return { left, top, right: left + elemento.offsetWidth, bottom: top + elemento.offsetHeight };
}

/** Distancia vertical de `elemento` dentro de `contenedor` (un menú), con su scroll. */
function arribaDentroDe(elemento, contenedor) {
    let arriba = 0;
    for (let nodo = elemento; nodo && nodo !== contenedor; nodo = nodo.offsetParent) arriba += nodo.offsetTop;
    for (let nodo = elemento.parentElement; nodo && nodo !== contenedor; nodo = nodo.parentElement) arriba -= nodo.scrollTop;
    return arriba;
}

export class MenusFlotantes {
    #anfitrion;
    /** Menú abierto: `{ elemento, ancla }` más lo que guarde quien lo abrió. */
    #menu = null;
    /** Submenú abierto: `{ elemento, item }`. */
    #submenu = null;
    #reubicacionPendiente = false;
    #alMoverseLaPagina = (evento) => {
        // El scroll dentro del propio menú (una lista larga) no mueve nada.
        if (evento.type === "scroll" && this.#menu?.elemento.contains(evento.target)) return;
        if (this.#reubicacionPendiente) return;
        this.#reubicacionPendiente = true;
        requestAnimationFrame(() => {
            this.#reubicacionPendiente = false;
            this.#ubicar();
        });
    };

    /** @param {HTMLElement} anfitrion elemento con `.tdat-menu` y `.tdat-submenu` */
    constructor(anfitrion) {
        this.#anfitrion = anfitrion;
    }

    /** El menú abierto, o `null`. Se le pueden agregar datos (destino, campo…). */
    get abierto() {
        return this.#menu;
    }

    /** Si el nodo está dentro de algún menú o de su ancla. */
    contiene(nodo) {
        return [this.#menu?.elemento, this.#menu?.ancla, this.#submenu?.elemento].some((zona) => zona?.contains(nodo));
    }

    /** Abre `html` debajo del ancla (alineado a su derecha si se pide). */
    abrir(ancla, html, alinearDerecha = false) {
        this.cerrar();
        const elemento = this.#anfitrion.querySelector(".tdat-menu:not(.tdat-submenu)");
        elemento.innerHTML = html;
        elemento.hidden = false;
        ancla.setAttribute("aria-expanded", "true");
        this.#menu = { elemento, ancla, alinearDerecha };
        this.#ubicarMenu();
        window.addEventListener("scroll", this.#alMoverseLaPagina, true);
        window.addEventListener("resize", this.#alMoverseLaPagina);
        elemento.querySelector(".tdat-opcion")?.focus({ focusVisible: false, preventScroll: true });
        return this.#menu;
    }

    /** Abre el menú del ancla, o lo cierra si ya estaba abierto con esa ancla. */
    alternar(ancla, armarHtml, alinearDerecha = false) {
        if (this.#menu?.ancla === ancla) {
            this.cerrar();
            return null;
        }
        return this.abrir(ancla, armarHtml(), alinearDerecha);
    }

    cerrar() {
        this.cerrarSubmenu();
        if (!this.#menu) return;
        window.removeEventListener("scroll", this.#alMoverseLaPagina, true);
        window.removeEventListener("resize", this.#alMoverseLaPagina);
        const { elemento, ancla } = this.#menu;
        elemento.hidden = true;
        elemento.innerHTML = "";
        if (ancla.dataset.accion) {
            ancla.setAttribute("aria-expanded", "false");
        } else if (ancla.isConnected) {
            // Un encabezado de grupo vuelve a decir si está abierto o es hoja.
            ancla.setAttribute("aria-expanded", String(ancla.dataset.hoja !== "true"));
        }
        this.#menu = null;
    }

    /** Abre, al costado del menú, el submenú de `item` con `html`. */
    abrirSubmenu(item, html) {
        if (this.#submenu?.item === item) return;
        this.cerrarSubmenu();
        const elemento = this.#anfitrion.querySelector(".tdat-submenu");
        elemento.innerHTML = html;
        elemento.hidden = false;
        item.setAttribute("aria-expanded", "true");
        this.#submenu = { elemento, item };
        this.#ubicarSubmenu();
    }

    /** Debajo del ancla (o arriba, si abajo no entra), siempre dentro de la ventana. */
    #ubicarMenu() {
        const { elemento, ancla, alinearDerecha } = this.#menu;
        // Dentro de un contenedor transformado, todo se mide en sus coordenadas.
        const bloque = bloqueDeFijos(elemento);
        const rect = bloque ? cajaEn(ancla, bloque) : ancla.getBoundingClientRect();
        const limiteAncho = bloque ? bloque.clientWidth : window.innerWidth;
        const limiteAlto = bloque ? bloque.clientHeight : window.innerHeight;
        const ancho = elemento.offsetWidth;
        const alto = elemento.offsetHeight;
        const izquierda = alinearDerecha ? rect.right - ancho : rect.left;
        const abajo = rect.bottom + 4;
        const arriba = abajo + alto > limiteAlto - MARGEN && rect.top - alto - 4 >= MARGEN
            ? rect.top - alto - 4
            : abajo;
        elemento.style.left = `${dentroDeLaVentana(izquierda, ancho, limiteAncho)}px`;
        elemento.style.top = `${dentroDeLaVentana(arriba, alto, limiteAlto)}px`;
    }

    /** Al costado del menú (derecha, o izquierda si no entra), a la altura del ítem. */
    #ubicarSubmenu() {
        const { elemento, item } = this.#submenu;
        const menuAbierto = this.#menu.elemento;
        const bloque = bloqueDeFijos(elemento);
        let menu;
        let filaArriba;
        if (bloque) {
            // El menú ya está en coordenadas locales: se parte de su left/top.
            const left = parseFloat(menuAbierto.style.left) || 0;
            const top = parseFloat(menuAbierto.style.top) || 0;
            menu = { left, right: left + menuAbierto.offsetWidth };
            filaArriba = top + arribaDentroDe(item, menuAbierto);
        } else {
            menu = menuAbierto.getBoundingClientRect();
            filaArriba = item.getBoundingClientRect().top;
        }
        const limiteAncho = bloque ? bloque.clientWidth : window.innerWidth;
        const limiteAlto = bloque ? bloque.clientHeight : window.innerHeight;
        const ancho = elemento.offsetWidth;
        let izquierda = menu.right + 4;
        if (izquierda + ancho > limiteAncho - MARGEN) {
            izquierda = menu.left - ancho - 4;
        }
        elemento.style.left = `${Math.max(MARGEN, izquierda)}px`;
        elemento.style.top = `${dentroDeLaVentana(filaArriba - 4, elemento.offsetHeight, limiteAlto)}px`;
    }

    #ubicar() {
        if (!this.#menu) return;
        // Si el ancla desapareció (la tabla se volvió a dibujar), no hay a qué seguir.
        if (!this.#menu.ancla.isConnected) {
            this.cerrar();
            return;
        }
        this.#ubicarMenu();
        if (this.#submenu) this.#ubicarSubmenu();
    }

    cerrarSubmenu() {
        if (!this.#submenu) return;
        const { elemento, item } = this.#submenu;
        elemento.hidden = true;
        elemento.innerHTML = "";
        item.setAttribute("aria-expanded", "false");
        this.#submenu = null;
    }

    /** Clic en un ítem con submenú: lo abre (y enfoca su primera opción) o lo cierra. */
    alternarSubmenu(item, armarHtml) {
        if (this.#submenu?.item === item) {
            this.cerrarSubmenu();
            return;
        }
        this.abrirSubmenu(item, armarHtml());
        this.#submenu.elemento.querySelector(".tdat-opcion")?.focus({ preventScroll: true });
    }

    /** Con el mouse, el submenú sigue al ítem que se señala. */
    seguirMouse(evento, armarSubmenu) {
        if (!this.#menu) return;
        const opcion = evento.target.closest?.(".tdat-opcion");
        if (!opcion || !this.#menu.elemento.contains(opcion)) return;
        if (opcion.dataset.submenu !== undefined) {
            this.abrirSubmenu(opcion, armarSubmenu(opcion));
        } else {
            this.cerrarSubmenu();
        }
    }

    /**
     * Teclado: → abre el submenú; ← o Escape en el submenú vuelven al ítem;
     * Escape en el menú lo cierra y devuelve el foco al ancla.
     * @returns {boolean} si la tecla se usó
     */
    alPresionarTecla(evento, armarSubmenu) {
        const item = evento.target.closest?.(".tdat-con-submenu");
        if (item && evento.key === "ArrowRight") {
            evento.preventDefault();
            this.abrirSubmenu(item, armarSubmenu(item));
            this.#submenu.elemento.querySelector(".tdat-opcion")?.focus({ preventScroll: true });
            return true;
        }
        if (this.#submenu?.elemento.contains(evento.target) && ["ArrowLeft", "Escape"].includes(evento.key)) {
            evento.preventDefault();
            const { item: origen } = this.#submenu;
            this.cerrarSubmenu();
            origen.focus({ preventScroll: true });
            return true;
        }
        if (evento.key === "Escape" && this.#menu) {
            const { ancla } = this.#menu;
            this.cerrar();
            ancla.focus?.({ preventScroll: true });
            return true;
        }
        return false;
    }
}
