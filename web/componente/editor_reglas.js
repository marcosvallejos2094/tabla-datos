/**
 * Editor de reglas: una ventana para armar una condición con filas
 * «campo · operador · valor», unidas por «todas» o «alguna», y grupos de un
 * nivel con el conector contrario. Devuelve la condición en el formato público
 * (`{ y | o: [...] }` con reglas `{ campo, operador, valor }`).
 *
 * Se redibuja solo ante cambios de estructura (otro campo, otro operador, filas
 * nuevas o borradas); lo que se escribe actualiza el modelo sin redibujar, para
 * no perder el foco ni la posición del cursor.
 */

import { esRegla, normalizar } from "../motor/condiciones.js";
import { PERIODOS } from "../motor/fechas.js";
import { NUMERICOS, OPERADORES, SIN_VALOR, tipoDe, valorInicial } from "../motor/tipos.js";
import { nombreDeOperador } from "./descripcion.js";
import { escapar, ICONOS, rellenar } from "./utilidades.js";

const CON_OPCIONES = new Set(["seleccion", "relacion", "etiquetas"]);
const SUGERENCIAS = 8;

/** Grupo editable a partir de una condición: siempre un conector con hijos. */
function grupoDesde(condicion, conectorPorDefecto) {
    const nodo = normalizar(condicion);
    if (!nodo) return { conector: conectorPorDefecto, hijos: [] };
    if (esRegla(nodo) || "no" in nodo) return { conector: conectorPorDefecto, hijos: [hijoDesde(nodo)] };
    const conector = "y" in nodo ? "y" : "o";
    return { conector, hijos: nodo[conector].map(hijoDesde) };
}

function hijoDesde(nodo) {
    if (esRegla(nodo)) return { ...nodo };
    // Lo que el editor no sabe mostrar (una negación) queda intacto y se puede borrar.
    if ("no" in nodo) return { crudo: nodo };
    const conector = "y" in nodo ? "y" : "o";
    return { conector, hijos: nodo[conector].map(hijoDesde) };
}

function condicionDesde(grupo) {
    const hijos = grupo.hijos.map((hijo) => {
        if (hijo.crudo) return hijo.crudo;
        if (hijo.hijos) return condicionDesde(hijo);
        const { campo, operador, valor, etiquetas } = hijo;
        return etiquetas ? { campo, operador, valor, etiquetas } : { campo, operador, valor };
    });
    return normalizar({ [grupo.conector]: hijos });
}

export class EditorReglas {
    #dialogo;
    #contexto;
    #raiz = { conector: "y", hijos: [] };
    #alAplicar = null;
    /** Cada tecla en «Elegir…» pide opciones; solo se muestra la respuesta de la última. */
    #pedidoDeOpciones = 0;

    /**
     * @param {HTMLDialogElement} dialogo
     * @param {{ campos: () => Record<string, object>, textos: () => object, opcionesDe: Function, validar: (c: object) => string | null }} contexto
     */
    constructor(dialogo, contexto) {
        this.#dialogo = dialogo;
        this.#contexto = contexto;
        dialogo.addEventListener("click", (evento) => this.#alHacerClic(evento));
        dialogo.addEventListener("change", (evento) => this.#alCambiar(evento));
        dialogo.addEventListener("input", (evento) => this.#alEscribir(evento));
        dialogo.addEventListener("close", () => (this.#alAplicar = null));
    }

    /**
     * Abre el editor con una condición (o con una regla nueva).
     * @param {object | null} condicion
     * @param {(condicion: object) => void} alAplicar
     */
    abrir(condicion, alAplicar) {
        this.#raiz = grupoDesde(condicion, "y");
        if (this.#raiz.hijos.length === 0) this.#raiz.hijos.push(this.#reglaNueva());
        this.#alAplicar = alAplicar;
        this.#pintar();
        this.#dialogo.showModal();
    }

    #reglaNueva(base) {
        const campos = this.#contexto.campos();
        const campo = base?.campo ?? Object.keys(campos)[0];
        const tipo = tipoDe(campos[campo]);
        const operador = base?.operador ?? OPERADORES[tipo][0];
        return { campo, operador, valor: structuredClone(base?.valor ?? valorInicial(tipo, operador)), ...(base?.etiquetas ? { etiquetas: [...base.etiquetas] } : {}) };
    }

    /** Nodo y su grupo padre a partir de la ruta «0.2». */
    #buscar(ruta) {
        const pasos = ruta.split(".").map(Number);
        let padre = this.#raiz;
        for (const paso of pasos.slice(0, -1)) padre = padre.hijos[paso];
        const indice = pasos.at(-1);
        return { padre, indice, nodo: padre.hijos[indice] };
    }

    #pintar() {
        const t = this.#contexto.textos().editor;
        const conector = (grupo, ruta) =>
            `<button type="button" class="tdat-conector" data-conector="${ruta}">${escapar(grupo.conector === "y" ? t.todas : t.alguna)}</button>`;
        const grupoHtml = (grupo, ruta, nivel) => {
            const filas = grupo.hijos.map((hijo, i) => {
                const camino = ruta === "" ? String(i) : `${ruta}.${i}`;
                if (hijo.hijos) {
                    return `<div class="tdat-subgrupo"><div class="tdat-cumplir">${escapar(t.cumplir)} ${conector(hijo, camino)} ${escapar(t.deLasReglas)}</div>${grupoHtml(hijo, camino, nivel + 1)}</div>`;
                }
                return this.#filaHtml(hijo, camino, nivel);
            });
            return `<div class="tdat-reglas">${filas.join("")}</div>`;
        };
        this.#dialogo.innerHTML = `<form method="dialog" class="tdat-editor-cuerpo">
            <h2 class="tdat-editor-titulo">${escapar(t.titulo)}</h2>
            <div class="tdat-cumplir">${escapar(t.cumplir)} ${conector(this.#raiz, "")} ${escapar(t.deLasReglas)}</div>
            ${grupoHtml(this.#raiz, "", 0)}
            <button type="button" class="tdat-enlace" data-nueva>${ICONOS.agregar}${escapar(t.nuevaRegla)}</button>
            <p class="tdat-error" role="alert" hidden></p>
            <div class="tdat-editor-pie">
                <button type="button" class="tdat-boton tdat-principal" data-aplicar>${escapar(t.aplicar)}</button>
                <button type="button" class="tdat-boton" data-cancelar>${escapar(t.cancelar)}</button>
            </div>
        </form>`;
    }

    #filaHtml(regla, ruta, nivel) {
        const t = this.#contexto.textos();
        const acciones = `<div class="tdat-acciones">
            ${nivel === 0 ? `<button type="button" class="tdat-boton tdat-icono" data-anidar="${ruta}" title="${escapar(t.editor.anidar)}" aria-label="${escapar(t.editor.anidar)}">${ICONOS.anidar}</button>` : ""}
            <button type="button" class="tdat-boton tdat-icono" data-duplicar="${ruta}" title="${escapar(t.editor.duplicar)}" aria-label="${escapar(t.editor.duplicar)}">${ICONOS.agregar}</button>
            <button type="button" class="tdat-boton tdat-icono" data-borrar="${ruta}" title="${escapar(t.editor.borrar)}" aria-label="${escapar(t.editor.borrar)}">${ICONOS.borrar}</button>
        </div>`;
        if (regla.crudo) return `<div class="tdat-regla" data-ruta="${ruta}"><code class="tdat-crudo">${escapar(JSON.stringify(regla.crudo))}</code>${acciones}</div>`;
        const campos = this.#contexto.campos();
        const tipo = tipoDe(campos[regla.campo]);
        const opcionesCampo = Object.entries(campos)
            .map(([nombre, d]) => `<option value="${escapar(nombre)}"${nombre === regla.campo ? " selected" : ""}>${escapar(d.etiqueta ?? nombre)}</option>`)
            .join("");
        const operadores = [...new Set([...OPERADORES[tipo], regla.operador])];
        const opcionesOperador = operadores
            .map((op) => `<option value="${escapar(op)}"${op === regla.operador ? " selected" : ""}>${escapar(nombreDeOperador(op, tipo, t))}</option>`)
            .join("");
        return `<div class="tdat-regla" data-ruta="${ruta}">
            <select class="tdat-control" data-parte="campo" aria-label="${escapar(t.columnas)}">${opcionesCampo}</select>
            <select class="tdat-control" data-parte="operador">${opcionesOperador}</select>
            <div class="tdat-valor">${this.#valorHtml(regla, tipo)}</div>
            ${acciones}
        </div>`;
    }

    #valorHtml(regla, tipo) {
        const t = this.#contexto.textos();
        const { operador, valor } = regla;
        if (SIN_VALOR.has(operador)) return "";
        const tipoEntrada = NUMERICOS.has(tipo) ? "number" : tipo === "fecha" || tipo === "fechahora" ? "date" : "text";
        const entrada = (parte, actual, etiqueta = "") =>
            `<input class="tdat-control" type="${tipoEntrada}"${tipoEntrada === "number" ? ' step="any"' : ""} data-parte="${parte}" value="${escapar(actual ?? "")}" aria-label="${escapar(etiqueta)}">`;
        if (operador === "en_periodo") {
            const personalizado = typeof valor !== "string";
            const opciones = [...PERIODOS, "personalizado"]
                .map((p) => `<option value="${p}"${(personalizado ? p === "personalizado" : p === valor) ? " selected" : ""}>${escapar(t.periodos[p])}</option>`)
                .join("");
            const rango = personalizado
                ? `${entrada("desde", valor?.desde, t.editor.desde)}<span>–</span>${entrada("hasta", valor?.hasta, t.editor.hasta)}`
                : "";
            return `<select class="tdat-control" data-parte="periodo">${opciones}</select>${rango}`;
        }
        if (operador === "entre") {
            const [a, b] = Array.isArray(valor) ? valor : [];
            return `${entrada("a", a, t.editor.desde)}<span>–</span>${entrada("b", b, t.editor.hasta)}`;
        }
        if (CON_OPCIONES.has(tipo) && (operador === "en" || operador === "no_en")) {
            const fichas = (Array.isArray(valor) ? valor : []).map((v, i) => {
                const etiqueta = regla.etiquetas?.[i] ?? String(v);
                return `<span class="tdat-ficha">${escapar(etiqueta)}<button type="button" data-quitar-valor="${i}" aria-label="${escapar(rellenar(t.quitarFaceta, { faceta: etiqueta }))}">${ICONOS.cerrar}</button></span>`;
            });
            return `<div class="tdat-fichas">${fichas.join("")}<input class="tdat-control tdat-elegir" type="text" data-parte="elegir" placeholder="${escapar(t.editor.elegirValores)}" autocomplete="off"></div><div class="tdat-opciones" hidden></div>`;
        }
        return entrada("valor", valor);
    }

    #alHacerClic(evento) {
        const objetivo = evento.target.closest("button");
        if (!objetivo) {
            // Clic en el fondo oscuro (fuera del cuerpo): cierra como Cancelar.
            if (evento.target === this.#dialogo) this.#dialogo.close();
            return;
        }
        const datos = objetivo.dataset;
        if ("cancelar" in datos) return this.#dialogo.close();
        if ("aplicar" in datos) return this.#aplicar();
        if ("nueva" in datos) {
            const ultima = [...this.#raiz.hijos].reverse().find((h) => !h.hijos && !h.crudo);
            this.#raiz.hijos.push(this.#reglaNueva(ultima));
        } else if ("conector" in datos) {
            const grupo = datos.conector === "" ? this.#raiz : this.#buscar(datos.conector).nodo;
            grupo.conector = grupo.conector === "y" ? "o" : "y";
        } else if ("duplicar" in datos) {
            const { padre, indice, nodo } = this.#buscar(datos.duplicar);
            padre.hijos.splice(indice + 1, 0, this.#reglaNueva(nodo));
        } else if ("anidar" in datos) {
            const { padre, indice, nodo } = this.#buscar(datos.anidar);
            const contrario = padre.conector === "y" ? "o" : "y";
            padre.hijos.splice(indice + 1, 0, { conector: contrario, hijos: [this.#reglaNueva(nodo), this.#reglaNueva(nodo)] });
        } else if ("borrar" in datos) {
            const { padre, indice } = this.#buscar(datos.borrar);
            padre.hijos.splice(indice, 1);
            // Un grupo que queda vacío desaparece; si queda la raíz vacía, se arranca de nuevo.
            this.#raiz.hijos = this.#raiz.hijos.filter((h) => !h.hijos || h.hijos.length > 0);
            if (this.#raiz.hijos.length === 0) this.#raiz.hijos.push(this.#reglaNueva());
        } else if ("quitarValor" in datos) {
            const { nodo } = this.#buscar(objetivo.closest("[data-ruta]").dataset.ruta);
            const i = Number(datos.quitarValor);
            nodo.valor.splice(i, 1);
            nodo.etiquetas?.splice(i, 1);
        } else if ("opcion" in datos) {
            const { nodo } = this.#buscar(objetivo.closest("[data-ruta]").dataset.ruta);
            const opcion = JSON.parse(datos.opcion);
            if (!nodo.valor.some((v) => JSON.stringify(v) === JSON.stringify(opcion.valor))) {
                nodo.valor.push(opcion.valor);
                (nodo.etiquetas ??= nodo.valor.slice(0, -1).map(String)).push(opcion.etiqueta);
            }
        } else {
            return;
        }
        this.#pintar();
        if ("opcion" in datos) this.#dialogo.querySelector(`[data-ruta="${objetivo.closest?.("[data-ruta]")?.dataset.ruta}"] .tdat-elegir`)?.focus();
    }

    #alCambiar(evento) {
        const control = evento.target;
        const fila = control.closest("[data-ruta]");
        if (!fila || !control.dataset.parte) return;
        const { nodo } = this.#buscar(fila.dataset.ruta);
        const tipo = tipoDe(this.#contexto.campos()[nodo.campo]);
        switch (control.dataset.parte) {
            case "campo": {
                const nuevoTipo = tipoDe(this.#contexto.campos()[control.value]);
                Object.assign(nodo, { campo: control.value, operador: OPERADORES[nuevoTipo][0], valor: valorInicial(nuevoTipo, OPERADORES[nuevoTipo][0]) });
                delete nodo.etiquetas;
                break;
            }
            case "operador":
                nodo.operador = control.value;
                nodo.valor = valorInicial(tipo, control.value);
                delete nodo.etiquetas;
                break;
            case "periodo":
                nodo.valor = control.value === "personalizado" ? { desde: "", hasta: "" } : control.value;
                break;
            default:
                return; // los valores escritos ya se guardaron en «input»
        }
        this.#pintar();
    }

    async #alEscribir(evento) {
        const control = evento.target;
        const fila = control.closest("[data-ruta]");
        if (!fila || !control.dataset.parte) return;
        const { nodo } = this.#buscar(fila.dataset.ruta);
        const tipo = tipoDe(this.#contexto.campos()[nodo.campo]);
        const leer = () => (NUMERICOS.has(tipo) ? (control.value === "" ? "" : Number(control.value)) : control.value);
        switch (control.dataset.parte) {
            case "valor":
                nodo.valor = leer();
                break;
            case "a":
            case "b":
                nodo.valor = Array.isArray(nodo.valor) ? nodo.valor : ["", ""];
                nodo.valor[control.dataset.parte === "a" ? 0 : 1] = leer();
                break;
            case "desde":
            case "hasta":
                nodo.valor = { ...nodo.valor, [control.dataset.parte]: control.value };
                break;
            case "elegir": {
                const lista = fila.querySelector(".tdat-opciones");
                const pedido = ++this.#pedidoDeOpciones;
                const opciones = await this.#contexto.opcionesDe(nodo.campo, control.value, SUGERENCIAS);
                if (pedido !== this.#pedidoDeOpciones || !lista.isConnected) break;
                lista.innerHTML = opciones
                    .map((o) => `<button type="button" class="tdat-opcion" data-opcion="${escapar(JSON.stringify(o))}">${escapar(o.etiqueta)}</button>`)
                    .join("");
                lista.hidden = opciones.length === 0;
                break;
            }
        }
    }

    #aplicar() {
        const condicion = condicionDesde(this.#raiz);
        const error = condicion ? this.#contexto.validar(condicion) : null;
        const aviso = this.#dialogo.querySelector(".tdat-error");
        if (error) {
            aviso.textContent = error;
            aviso.hidden = false;
            return;
        }
        const alAplicar = this.#alAplicar;
        this.#dialogo.close();
        if (condicion) alAplicar?.(condicion);
    }
}
