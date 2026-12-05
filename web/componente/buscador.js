/**
 * Sugerencias del buscador: al escribir, una línea por campo buscable
 * («Buscar Nombre: chi»). Los campos con valores conocidos (selección,
 * relación, etiquetas, booleano) se despliegan con → para elegir uno.
 *
 * El foco queda siempre en la caja de texto: la sugerencia activa se marca con
 * `aria-activedescendant`, como en un combobox accesible.
 */

import { claveDeBusqueda } from "../motor/codificacion.js";
import { NUMERICOS, operadorDeBusqueda, tipoDe } from "../motor/tipos.js";
import { escapar, ICONOS, rellenar } from "./utilidades.js";

/** Cuántos valores se muestran al desplegar un campo antes de «Ver más…». */
const VALORES_POR_TANDA = 8;
const DESPLEGABLES = new Set(["seleccion", "relacion", "etiquetas", "booleano"]);

/** Fecha escrita a mano («25/12/2026» o «2026-12-25») como `AAAA-MM-DD`, o `null`. */
export function diaEscrito(texto) {
    const t = String(texto).trim();
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
    const [anio, mes, dia] = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3], local[2], local[1]] : [];
    if (!anio) return null;
    const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));
    if (fecha.getMonth() !== Number(mes) - 1 || fecha.getDate() !== Number(dia)) return null;
    return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Número escrito a mano: acepta «1.500,5» y «1500.5». */
export function numeroEscrito(texto) {
    const limpio = String(texto).trim().replace(/\s/g, "");
    const normal = limpio.includes(",") ? limpio.replaceAll(".", "").replace(",", ".") : limpio;
    return normal === "" ? NaN : Number(normal);
}

export class Buscador {
    #entrada;
    #lista;
    #contexto;
    /** @type {object[]} sugerencias visibles, en orden */
    #items = [];
    #activa = 0;
    /** campo desplegado → límite de valores a mostrar */
    #desplegados = new Map();
    #pedido = 0;

    /**
     * @param {HTMLInputElement} entrada
     * @param {HTMLElement} lista
     * @param {{ campos: () => Record<string, object>, textos: () => object, opcionesDe: (campo: string, texto: string, limite: number) => Promise<{ valor: unknown, etiqueta: string }[]>, elegir: (campo: string, item: object) => void, idPropio: string }} contexto
     */
    constructor(entrada, lista, contexto) {
        this.#entrada = entrada;
        this.#lista = lista;
        this.#contexto = contexto;
        lista.id = `${contexto.idPropio}-sugerencias`;
        entrada.setAttribute("aria-controls", lista.id);
        entrada.addEventListener("input", () => {
            this.#desplegados.clear();
            this.#activa = 0;
            this.actualizar();
        });
        lista.addEventListener("pointerdown", (evento) => evento.preventDefault()); // no perder el foco
        lista.addEventListener("click", (evento) => {
            const opcion = evento.target.closest("[data-sugerencia]");
            if (!opcion) return;
            const indice = Number(opcion.dataset.sugerencia);
            if (evento.target.closest("[data-desplegar]")) this.#alternar(this.#items[indice]);
            else this.#elegir(this.#items[indice]);
        });
    }

    get abierto() {
        return !this.#lista.hidden;
    }

    cerrar() {
        // Una búsqueda que todavía no volvió ya no corresponde: no debe reabrir la lista.
        this.#pedido++;
        this.#lista.hidden = true;
        this.#entrada.setAttribute("aria-expanded", "false");
        this.#entrada.removeAttribute("aria-activedescendant");
        this.#desplegados.clear();
    }

    /** Recalcula las sugerencias para lo escrito (y los valores de los campos desplegados). */
    async actualizar() {
        const texto = this.#entrada.value.trim();
        if (!texto) return this.cerrar();
        const pedido = ++this.#pedido;
        const campos = this.#contexto.campos();
        const items = [];
        for (const [nombre, definicion] of Object.entries(campos)) {
            if (definicion.buscable === false) continue;
            const tipo = tipoDe(definicion);
            // Un número o una fecha se buscan solo si lo escrito lo es; si no, la línea sobra.
            if (NUMERICOS.has(tipo) && !Number.isFinite(numeroEscrito(texto))) continue;
            if ((tipo === "fecha" || tipo === "fechahora") && !diaEscrito(texto)) continue;
            const desplegable = DESPLEGABLES.has(tipo);
            // Sí / No y las selecciones solo se eligen de su lista: si nada coincide, la línea sobra.
            const soloDesplegar = tipo === "booleano" || tipo === "seleccion";
            if (soloDesplegar && (await this.#contexto.opcionesDe(nombre, texto, 1)).length === 0) continue;
            if (pedido !== this.#pedido) return;
            items.push({ campo: nombre, tipo, desplegable, soloDesplegar, texto });
            if (!this.#desplegados.has(nombre)) continue;
            const limite = this.#desplegados.get(nombre);
            const opciones = await this.#contexto.opcionesDe(nombre, texto, limite + 1);
            if (pedido !== this.#pedido) return; // llegó otra tecla mientras se buscaba
            const visibles = opciones.slice(0, limite);
            if (visibles.length === 0) items.push({ campo: nombre, nota: this.#contexto.textos().sinResultados });
            for (const opcion of visibles) items.push({ campo: nombre, opcion });
            if (opciones.length > limite) items.push({ campo: nombre, verMas: true });
        }
        this.#items = items;
        this.#activa = Math.min(this.#activa, Math.max(0, items.length - 1));
        this.#pintar();
    }

    #pintar() {
        const campos = this.#contexto.campos();
        const textos = this.#contexto.textos();
        this.#lista.innerHTML = this.#items
            .map((item, i) => {
                const id = `${this.#lista.id}-${i}`;
                const clases = ["tdat-sugerencia", i === this.#activa ? "tdat-activa" : "", item.opcion || item.verMas || item.nota ? "tdat-hija" : ""].join(" ");
                if (item.nota) return `<div class="${clases}" id="${id}" aria-disabled="true"><span class="tdat-sugerencia-texto">${escapar(item.nota)}</span></div>`;
                if (item.verMas) return `<div class="${clases}" id="${id}" role="option" data-sugerencia="${i}"><span class="tdat-sugerencia-texto">${escapar(textos.cargarMas)}</span></div>`;
                if (item.opcion) return `<div class="${clases}" id="${id}" role="option" data-sugerencia="${i}"><span class="tdat-sugerencia-texto">${escapar(item.opcion.etiqueta)}</span></div>`;
                const etiqueta = campos[item.campo]?.etiqueta ?? item.campo;
                const flecha = item.desplegable
                    ? `<span class="tdat-desplegar${this.#desplegados.has(item.campo) ? " tdat-abierto" : ""}" data-desplegar>${ICONOS.submenu}</span>`
                    : '<span class="tdat-desplegar"></span>';
                const buscar = escapar(rellenar(textos.buscarEn, { campo: "\u0000" })).split("\u0000");
                return `<div class="${clases}" id="${id}" role="option" data-sugerencia="${i}">${flecha}<span class="tdat-sugerencia-texto">${buscar[0]}<b>${escapar(etiqueta)}</b>${buscar[1] ?? ""} <i>${escapar(item.texto)}</i></span></div>`;
            })
            .join("");
        this.#lista.hidden = this.#items.length === 0;
        this.#entrada.setAttribute("aria-expanded", String(!this.#lista.hidden));
        const activa = this.#lista.querySelector(".tdat-activa");
        if (activa) {
            this.#entrada.setAttribute("aria-activedescendant", activa.id);
            activa.scrollIntoView({ block: "nearest" });
        }
    }

    #alternar(item) {
        if (!item?.desplegable) return;
        if (this.#desplegados.has(item.campo)) this.#desplegados.delete(item.campo);
        else this.#desplegados.set(item.campo, VALORES_POR_TANDA);
        this.actualizar();
    }

    #elegir(item) {
        if (!item || item.nota) return;
        if (item.verMas) {
            this.#desplegados.set(item.campo, this.#desplegados.get(item.campo) + VALORES_POR_TANDA);
            return this.actualizar();
        }
        if (item.soloDesplegar && !item.opcion) return this.#alternar(item);
        const definicion = this.#contexto.campos()[item.campo] ?? {};
        const tipo = tipoDe(definicion);
        const elegido = item.opcion
            ? { operador: tipo === "booleano" ? (item.opcion.valor ? "es_verdadero" : "es_falso") : "en", valor: tipo === "booleano" ? null : [item.opcion.valor], etiqueta: item.opcion.etiqueta }
            : { operador: operadorDeBusqueda(tipo), valor: NUMERICOS.has(tipo) ? numeroEscrito(item.texto) : tipo === "fecha" || tipo === "fechahora" ? diaEscrito(item.texto) : item.texto, etiqueta: item.texto };
        this.#contexto.elegir(item.campo, elegido);
        this.#entrada.value = "";
        this.cerrar();
    }

    /**
     * Teclado de la caja: ↑ ↓ recorren, → despliega, ← pliega, Enter elige,
     * Esc cierra. Devuelve true si la tecla se usó.
     */
    alPresionarTecla(evento) {
        if (!this.abierto) return false;
        const item = this.#items[this.#activa];
        const mover = (paso) => {
            const elegibles = this.#items.map((it, i) => (it.nota ? -1 : i)).filter((i) => i >= 0);
            const actual = elegibles.indexOf(this.#activa);
            this.#activa = elegibles[(actual + paso + elegibles.length) % elegibles.length] ?? 0;
            this.#pintar();
        };
        switch (evento.key) {
            case "ArrowDown":
                mover(1);
                return true;
            case "ArrowUp":
                mover(-1);
                return true;
            case "ArrowRight":
                if (!item?.desplegable || this.#desplegados.has(item.campo)) return false;
                this.#alternar(item);
                return true;
            case "ArrowLeft": {
                if (!item || this.#entrada.selectionStart !== this.#entrada.value.length) return false;
                if (!this.#desplegados.has(item.campo)) return false;
                const padre = this.#items.findIndex((it) => it.campo === item.campo && !it.opcion && !it.verMas && !it.nota);
                this.#desplegados.delete(item.campo);
                this.#activa = padre;
                this.actualizar();
                return true;
            }
            case "Enter":
                this.#elegir(item);
                return true;
            case "Escape":
                this.cerrar();
                return true;
            default:
                return false;
        }
    }
}

/**
 * Opciones de un campo que contienen lo escrito, a partir de una lista completa
 * (modo local): sin tildes ni mayúsculas.
 */
export function filtrarOpciones(opciones, texto, limite) {
    const buscado = claveDeBusqueda(texto);
    const resultado = [];
    for (const opcion of opciones) {
        if (claveDeBusqueda(opcion.etiqueta).includes(buscado)) resultado.push(opcion);
        if (resultado.length >= limite) break;
    }
    return resultado;
}
