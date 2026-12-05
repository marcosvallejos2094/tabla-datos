/**
 * `<tabla-datos>`: estado del componente y manejo de eventos. El HTML sale de
 * `plantillas.js`; los registros, de un origen local (motor) o remoto
 * (proveedor del proyecto).
 *
 * Atributos: `idioma`, `tema` (auto | claro | oscuro | heredar), `densidad`
 * (compacta | normal | amplia), `limite` (registros por página), `seleccionable`
 * (casillas para marcar filas).
 * Eventos: `fila` al tocar un registro, `seleccion` al marcar casillas y
 * `cambio` cuando cambia la búsqueda, el orden o la página.
 */

import { camposDe } from "../motor/condiciones.js";
import { Consulta } from "../motor/consulta.js";
import { tipoDe } from "../motor/tipos.js";
import { textosPara } from "../idiomas.js";
import { AnchosDeColumnas } from "./anchos.js";
import { ArrastreDeColumnas } from "./arrastre_columnas.js";
import { contextoDeColumnas } from "./contexto_columnas.js";
import { Buscador } from "./buscador.js";
import { ControlDeAgrupar } from "./control_agrupar.js";
import { describir } from "./descripcion.js";
import { EditorReglas } from "./editor_reglas.js";
import { MenusFlotantes } from "./menus.js";
import { opcionesDeCampo, OrigenLocal, OrigenRemoto } from "./origen_datos.js";
import { facetasDe } from "./facetas.js";
import { agrupacionesPorDefecto } from "./plantillas_grupos.js";
import { htmlError, htmlEsqueleto, htmlFacetas, htmlPaginador, htmlSeleccion, htmlTabla } from "./plantillas.js";
import { htmlMenuColumnas, htmlMenuFiltros } from "./plantillas_menus.js";

import { validarCondicion } from "./validacion.js";

const ClaseBase = globalThis.HTMLElement ?? class {};
const LIMITE = 80;
let contadorDeTablas = 0;

export class ElementoTablaDatos extends ClaseBase {
    #origen = null;
    #campos = {};
    #textos = textosPara();
    #locale = "es-PY";
    #consulta = new Consulta();
    #columnas = [];
    #opcionales = [];
    /** Columnas con que arrancó la tabla, para «columnas por defecto». */
    #columnasIniciales = [];
    #orden = [];
    #sumar = [];
    #desde = 0;
    #limite = LIMITE;
    #clave = "id";
    #seleccionable = false;
    #seleccionados = new Set();
    #anchos = new AnchosDeColumnas();
    #resultado = { registros: [], total: 0, totales: {} };
    #pedido = 0;
    #turnoDeCarga = 0;
    #armado = false;
    #menus = new MenusFlotantes(this);
    #agrupar = new ControlDeAgrupar({
        anfitrion: this,
        consulta: () => this.#consulta,
        campos: () => this.#campos,
        textos: () => this.#textos,
        menus: this.#menus, // declarado antes: los campos se inician en orden
        recargar: () => this.#recargar(false),
        alCambiarConsulta: () => this.#alCambiarConsulta(),
    });
    #buscador;
    #editor;
    #id = `tdat-${++contadorDeTablas}`;
    #alTocarAfuera = (evento) => {
        const objetivo = evento.composedPath?.()[0] ?? evento.target;
        if (this.#menus.abierto && !this.#menus.contiene(objetivo)) this.#menus.cerrar();
    };

    connectedCallback() {
        if (!this.#armado) this.#armar();
        document.addEventListener("pointerdown", this.#alTocarAfuera, true);
    }

    disconnectedCallback() {
        document.removeEventListener("pointerdown", this.#alTocarAfuera, true);
        this.#menus.cerrar();
    }

    // --- API pública -------------------------------------------------------

    /**
     * Carga la definición y los datos (o el proveedor) y dibuja.
     * @param {{ campos: Record<string, object>, datos?: object[], proveedor?: Function, buscarOpciones?: Function,
     *   columnas?: string[], opcionales?: string[], filtros?: object[], orden?: object[], sumar?: string[],
     *   limite?: number, clave?: string, seleccionable?: boolean, idioma?: string, textos?: object, estado?: object,
     *   agrupaciones?: string[], agrupacion?: { campo: string, periodo?: string }[], agrupador?: Function }} opciones
     */
    async cargar(opciones = {}) {
        if (!this.#armado) this.#armar();
        const idioma = opciones.idioma ?? this.getAttribute("idioma") ?? "es-PY";
        this.#textos = textosPara(idioma, opciones.textos);
        this.#locale = this.#textos.intl ?? idioma;
        this.#campos = opciones.campos ?? {};
        const nombres = Object.keys(this.#campos);
        this.#opcionales = opciones.opcionales ?? nombres.filter((n) => this.#campos[n].opcional);
        this.#columnas = opciones.columnas ?? nombres.filter((n) => !this.#campos[n].oculto && !this.#campos[n].opcional);
        this.#columnasIniciales = [...this.#columnas];
        this.#orden = opciones.orden ?? [];
        this.#sumar = opciones.sumar ?? nombres.filter((n) => this.#campos[n].sumar);
        this.#limite = opciones.limite ?? (Number(this.getAttribute("limite")) || LIMITE);
        this.#clave = opciones.clave ?? "id";
        this.#seleccionable = opciones.seleccionable ?? this.hasAttribute("seleccionable");
        this.#consulta = new Consulta(this.#filtrosValidos(opciones.filtros ?? []));
        this.#anchos.limpiar();
        this.#agrupar.reiniciar(opciones.agrupaciones ?? agrupacionesPorDefecto(this.#campos));
        this.#consulta.fijarAgrupacion(opciones.agrupacion ?? [], this.#campoValido);
        if (opciones.estado) this.#aplicarEstado(opciones.estado);
        this.#seleccionados.clear();
        this.#desde = 0;
        this.#pintarTextosFijos();
        // Dos cargar() seguidos (un framework que vuelve a dibujar): gana el último,
        // aunque el primero termine de preparar sus datos después.
        const turno = ++this.#turnoDeCarga;
        const origen = opciones.proveedor
            ? new OrigenRemoto({ ...opciones, campos: this.#campos })
            : await OrigenLocal.crear({ datos: opciones.datos ?? [], campos: this.#campos, idioma: this.#locale, textos: this.#textos });
        if (turno !== this.#turnoDeCarga) return;
        this.#origen = origen;
        // En modo servidor se agrupa solo si el proyecto da un `agrupador`.
        this.querySelector('[data-accion="agrupar"]').hidden = !this.#origen.agrupa;
        this.#pintarFacetas();
        await this.#recargar(false);
    }

    /** Vuelve a pedir la página actual (p. ej., después de guardar un registro). */
    recargar() {
        return this.#recargar(false);
    }

    /** Condición de la búsqueda actual, en el formato público. */
    get condicion() {
        return this.#consulta.condicion();
    }

    /** Búsqueda, orden y columnas, para guardar y restaurar. */
    get estado() {
        return { grupos: this.#consulta.estado, agrupacion: structuredClone(this.#consulta.agrupacion), orden: structuredClone(this.#orden), columnas: [...this.#columnas], anchos: this.#anchos.comoObjeto };
    }

    set estado(estado) {
        this.#aplicarEstado(estado);
        this.#pintarFacetas();
        this.#recargar();
    }

    /** Registros marcados (claves). */
    get seleccion() {
        return [...this.#seleccionados];
    }

    get resultado() {
        return this.#resultado;
    }

    // --- Armado y pintado ---------------------------------------------------

    #armar() {
        this.#armado = true;
        this.innerHTML = htmlEsqueleto(this.#textos);
        const zona = (clase) => this.querySelector(`.tdat-${clase}`);
        const contexto = this.#contextoDeOpciones();
        this.#buscador = new Buscador(zona("entrada"), zona("sugerencias"), {
            ...contexto,
            idPropio: this.#id,
            elegir: (campo, item) => {
                this.#consulta.agregarValor(campo, item);
                this.#alCambiarConsulta();
            },
        });
        this.#editor = new EditorReglas(zona("editor"), {
            ...contexto,
            validar: (condicion) => validarCondicion(condicion, this.#campos, this.#textos.editor),
        });
        this.addEventListener("click", (evento) => this.#alHacerClic(evento));
        this.addEventListener("keydown", (evento) => this.#alPresionarTecla(evento));
        this.addEventListener("change", (evento) => this.#agrupar.alCambiar(evento));
        zona("entrada").addEventListener("blur", () => this.#buscador.cerrar());
        new ArrastreDeColumnas(
            zona("tabla"),
            zona("desplazable"),
            contextoDeColumnas({
                tabla: () => zona("tabla"),
                anchos: this.#anchos,
                columnas: () => this.#columnas,
                fijarColumnas: (columnas) => {
                    this.#columnas = columnas;
                    this.#pintarTabla();
                },
                seleccionable: () => this.#seleccionable,
                avisar: () => this.#avisarCambio(),
            }),
        );
    }

    #contextoDeOpciones() {
        return {
            campos: () => this.#campos,
            textos: () => this.#textos,
            opcionesDe: (campo, texto, limite) =>
                opcionesDeCampo(this.#origen, this.#campos[campo] ?? {}, campo, texto, limite, this.#textos),
        };
    }

    /** Textos del esqueleto que dependen del idioma (se arma antes de conocerlo). */
    #pintarTextosFijos() {
        const entrada = this.querySelector(".tdat-entrada");
        entrada.placeholder = this.#textos.buscar;
        entrada.setAttribute("aria-label", this.#textos.buscar);
        this.querySelector('[data-accion="filtros"] span').textContent = this.#textos.filtros;
        this.querySelector('[data-accion="agrupar"] span').textContent = this.#textos.agrupar;
    }

    #contextoDeTexto() {
        return {
            textos: this.#textos,
            locale: this.#locale,
            si: this.#textos.si,
            no: this.#textos.no,
            etiquetaDe: (campo, valor) => this.#etiquetaDe(campo, valor),
        };
    }

    #etiquetaDe(campo, valor) {
        const definicion = this.#campos[campo] ?? {};
        if (tipoDe(definicion) === "booleano") return valor ? this.#textos.si : this.#textos.no;
        const opcion = definicion.opciones?.find(([v]) => v === valor);
        if (opcion) return String(opcion[1]);
        const conocido = this.#origen?.motor?.valoresDe(campo).find((v) => v.valor === valor);
        return conocido?.etiqueta ?? String(valor);
    }

    #pintarFacetas() {
        const facetas = facetasDe(this.#consulta, this.#campos, this.#textos);
        this.querySelector(".tdat-facetas").innerHTML = htmlFacetas(facetas, this.#textos);
        const contador = this.querySelector(".tdat-contador");
        const cantidad = this.#consulta.grupos.filter((g) => g.tipo !== "campo").length;
        contador.hidden = cantidad === 0;
        contador.textContent = String(cantidad);
    }

    #pintarTabla() {
        const { registros, total, totales, filas, cantidadDeGrupos } = this.#resultado;
        const tabla = this.querySelector(".tdat-tabla");
        tabla.innerHTML = htmlTabla(
            {
                columnas: this.#columnas,
                campos: this.#campos,
                registros,
                filas,
                orden: this.#orden,
                totales,
                sumables: this.#sumar.filter((c) => this.#columnas.includes(c)),
                seleccionable: this.#seleccionable,
                seleccionados: this.#seleccionados,
                claveDe: (r) => this.#claveDe(r),
                hayOpcionales: this.#elegibles().length > 1,
                total,
                hayConsulta: Boolean(this.#consulta.condicion()),
            },
            this.#contextoDeTexto(),
        );
        tabla.classList.toggle("tdat-agrupada", Boolean(filas));
        this.#anchos.aplicar(tabla, this.#columnas, this.#seleccionable);
        this.querySelector(".tdat-paginador").innerHTML = htmlPaginador({ desde: this.#desde, limite: this.#limite, total, grupos: filas ? cantidadDeGrupos : undefined }, this.#locale, this.#textos);
        this.#pintarSeleccion();
    }

    #pintarSeleccion() {
        const barra = this.querySelector(".tdat-seleccion");
        const cantidad = this.#seleccionados.size;
        barra.hidden = cantidad === 0;
        if (!cantidad) return;
        const { registros, total } = this.#resultado;
        const paginaEntera = registros.length > 0 && registros.every((r) => this.#seleccionados.has(this.#claveDe(r)));
        barra.innerHTML = htmlSeleccion({ cantidad, total, paginaEntera }, this.#locale, this.#textos);
    }

    #pintarError(error) {
        const columnas = this.#columnas.length + (this.#seleccionable ? 1 : 0) + 1;
        this.querySelector(".tdat-tabla tbody")?.remove();
        this.querySelector(".tdat-tabla").insertAdjacentHTML("beforeend", htmlError(columnas, this.#textos));
        console.error("tabla-datos:", error);
    }

    // --- Consultas -----------------------------------------------------------

    #claveDe(registro) {
        return registro?.[this.#clave] ?? registro;
    }

    async #recargar(avisar = true) {
        if (!this.#origen) return;
        const pedido = ++this.#pedido;
        const tabla = this.querySelector(".tdat-tabla");
        tabla.setAttribute("aria-busy", "true");
        const consulta = { condicion: this.#consulta.condicion(), orden: this.#orden, desde: this.#desde, limite: this.#limite, sumar: this.#sumar };
        try {
            const resultado = await this.#agrupar.consultar(this.#origen, consulta);
            if (pedido !== this.#pedido) return; // llegó una consulta más nueva
            // La página quedó fuera del total (se borraron registros): ir a la última.
            if (!resultado.filas && resultado.total > 0 && this.#desde >= resultado.total) {
                this.#desde = Math.floor((resultado.total - 1) / this.#limite) * this.#limite;
                return this.#recargar(avisar);
            }
            this.#resultado = resultado;
            this.#pintarTabla();
        } catch (error) {
            if (pedido === this.#pedido) this.#pintarError(error);
        } finally {
            if (pedido === this.#pedido) tabla.removeAttribute("aria-busy");
        }
        if (avisar) this.#avisarCambio();
    }

    #alCambiarConsulta() {
        this.#desde = 0;
        this.#pintarFacetas();
        this.#recargar();
    }

    #aplicarEstado(estado) {
        if (!estado) return;
        this.#consulta.restaurar(estado.grupos, this.#campoValido);
        if (Array.isArray(estado.orden)) this.#orden = estado.orden.filter((o) => this.#campoValido(o?.campo)).map((o) => ({ campo: o.campo, descendente: Boolean(o.descendente) }));
        if (Array.isArray(estado.columnas)) this.#columnas = estado.columnas.filter((c) => c in this.#campos);
        if (estado.anchos) this.#anchos.restaurar(estado.anchos);
        if (Array.isArray(estado.agrupacion)) this.#consulta.fijarAgrupacion(estado.agrupacion, this.#campoValido);
    }

    /** `cambio` siempre con todo: condición, orden, página y estado guardable. */
    #avisarCambio() {
        const { condicion, estado } = this;
        this.#emitir("cambio", { condicion, orden: this.#orden, desde: this.#desde, limite: this.#limite, estado });
    }

    #emitir(nombre, detail) {
        this.dispatchEvent(new CustomEvent(nombre, { detail, bubbles: true }));
    }

    #describir = (condicion) => describir(condicion, this.#campos, this.#contextoDeTexto());

    #abrirEditor(grupo) {
        const condicion = grupo ? this.#consulta.condicionDeGrupo(grupo) : null;
        this.#menus.cerrar();
        this.#editor.abrir(condicion, (nueva) => {
            this.#consulta.agregarCondicion(nueva, this.#describir, grupo?.id);
            this.#alCambiarConsulta();
        });
    }

    // --- Eventos -------------------------------------------------------------

    #alHacerClic(evento) {
        const objetivo = evento.target;
        if (objetivo.closest(".tdat-editor")) return; // el editor maneja lo suyo
        if (this.#agrupar.alHacerClic(objetivo)) return;
        const quitar = objetivo.closest("[data-quitar]");
        if (quitar) {
            this.#consulta.quitar(Number(quitar.dataset.quitar));
            return this.#alCambiarConsulta();
        }
        const faceta = objetivo.closest(".tdat-faceta");
        if (faceta) return this.#abrirEditor(this.#consulta.grupos.find((g) => g.id === Number(faceta.dataset.grupo)));
        if (objetivo.closest(".tdat-buscador")) return this.querySelector(".tdat-entrada").focus();

        const filtro = objetivo.closest("[data-filtro]");
        if (filtro) {
            this.#consulta.alternarFiltro(filtro.dataset.filtro);
            this.#refrescarMenu(() => htmlMenuFiltros(this.#consulta.filtros, (n) => this.#consulta.filtroActivo(n), this.#textos), filtro.dataset.filtro, "filtro");
            return this.#alCambiarConsulta();
        }
        const columna = objetivo.closest("[data-columna]");
        if (columna) return this.#alternarColumna(columna.dataset.columna);

        const ordenar = objetivo.closest("[data-ordenar]");
        if (ordenar) return this.#ordenarPor(ordenar.dataset.ordenar);

        const casilla = objetivo.closest("[data-seleccionar]");
        if (casilla) return this.#alSeleccionar(casilla);

        const accion = objetivo.closest("[data-accion]")?.dataset.accion;
        switch (accion) {
            case "filtros":
                return this.#menus.alternar(objetivo.closest("[data-accion]"), () =>
                    htmlMenuFiltros(this.#consulta.filtros, (n) => this.#consulta.filtroActivo(n), this.#textos),
                );
            case "columnas":
                return this.#menus.alternar(objetivo.closest("[data-accion]"), () => this.#htmlMenuColumnas(), true);
            case "restablecer-columnas":
                this.#columnas = [...this.#columnasIniciales];
                this.#refrescarMenu(() => this.#htmlMenuColumnas(), "", "columna");
                this.#pintarTabla();
                return this.#avisarCambio();
            case "quitar-filtros":
                for (const grupo of this.#consulta.grupos.filter((g) => g.tipo === "filtro")) this.#consulta.quitar(grupo.id);
                this.#menus.cerrar();
                return this.#alCambiarConsulta();
            case "regla":
                return this.#abrirEditor(null);
            case "anterior":
            case "siguiente":
                this.#desde = Math.max(0, this.#desde + (accion === "anterior" ? -this.#limite : this.#limite));
                return this.#recargar();
            case "reintentar":
                return this.#recargar(false);
            case "seleccionar-todos":
                return this.#seleccionarTodos();
            case "restablecer-anchos":
                this.#anchos.limpiar();
                this.#menus.cerrar();
                this.#pintarTabla();
                return this.#avisarCambio();
            case "quitar-seleccion":
                this.#seleccionados.clear();
                this.#pintarTabla();
                return this.#emitir("seleccion", { claves: [] });
        }

        const fila = objetivo.closest("tr[data-fila]");
        if (fila && !objetivo.closest("a, button, input")) {
            const registro = this.#resultado.registros[Number(fila.dataset.fila)];
            this.#emitir("fila", { registro, clave: this.#claveDe(registro) });
        }
    }

    /** Redibuja el menú abierto sin cerrarlo y devuelve el foco a la misma opción. */
    #refrescarMenu(armar, valor, dato) {
        const menu = this.#menus.abierto;
        if (!menu) return;
        menu.elemento.innerHTML = armar();
        menu.elemento.querySelector(`[data-${dato}="${CSS.escape(valor)}"]`)?.focus({ preventScroll: true });
    }

    /** Columnas que se pueden mostrar u ocultar: todas menos las `oculto`, más las opcionales. */
    #elegibles() {
        const nombres = Object.keys(this.#campos).filter((n) => !this.#campos[n].oculto || this.#opcionales.includes(n));
        return [...new Set([...this.#columnas, ...nombres])];
    }

    #htmlMenuColumnas() {
        const cambiadas = this.#columnas.join("\n") !== this.#columnasIniciales.join("\n");
        return htmlMenuColumnas({ elegibles: this.#elegibles(), visibles: this.#columnas, campos: this.#campos, conAnchos: this.#anchos.hay, cambiadas }, this.#textos);
    }

    #alternarColumna(nombre) {
        if (this.#columnas.includes(nombre) && this.#columnas.length === 1) return; // siempre queda una
        if (this.#columnas.includes(nombre)) this.#columnas = this.#columnas.filter((c) => c !== nombre);
        else this.#columnas = [...this.#columnas, nombre]; // al final: respeta el orden que armó el usuario
        this.#refrescarMenu(() => this.#htmlMenuColumnas(), nombre, "columna");
        this.#pintarTabla();
        this.#avisarCambio();
    }

    /** Un toque ordena ascendente; otro, descendente. El orden anterior queda como desempate (hasta tres). */
    #ordenarPor(campo) {
        const actual = this.#orden.find((o) => o.campo === campo);
        const criterio = { campo, descendente: actual ? !actual.descendente : false };
        this.#orden = [criterio, ...this.#orden.filter((o) => o.campo !== campo)].slice(0, 3);
        this.#desde = 0;
        this.#recargar();
    }

    #alSeleccionar(casilla) {
        const { registros } = this.#resultado;
        if (casilla.dataset.seleccionar === "pagina") {
            const marcar = casilla.checked;
            for (const registro of registros) {
                if (marcar) this.#seleccionados.add(this.#claveDe(registro));
                else this.#seleccionados.delete(this.#claveDe(registro));
            }
        } else {
            const clave = this.#claveDe(registros[Number(casilla.dataset.seleccionar)]);
            if (casilla.checked) this.#seleccionados.add(clave);
            else this.#seleccionados.delete(clave);
        }
        this.#pintarTabla();
        this.#emitir("seleccion", { claves: this.seleccion });
    }

    async #seleccionarTodos() {
        const pedido = this.#pedido;
        let registros;
        try {
            registros = await this.#origen.todos(this.#consulta.condicion());
        } catch (error) {
            console.error("tabla-datos:", error);
            return;
        }
        // Si mientras tanto cambió la búsqueda, esos registros ya no son «todos».
        if (pedido !== this.#pedido) return;
        for (const registro of registros) this.#seleccionados.add(this.#claveDe(registro));
        this.#pintarSeleccion();
        this.#emitir("seleccion", { claves: this.seleccion });
    }

    #campoValido = (campo) => typeof campo === "string" && Object.hasOwn(this.#campos, campo);

    /** Filtros predefinidos cuyos campos existen; los demás se avisan y se omiten. */
    #filtrosValidos(filtros) {
        return filtros.filter((filtro) => {
            const desconocidos = [...camposDe(filtro?.condicion)].filter((c) => !this.#campoValido(c));
            if (desconocidos.length) console.warn(`tabla-datos: el filtro «${filtro?.nombre}» usa campos que no existen (${desconocidos.join(", ")}); se omite.`);
            return Boolean(filtro?.nombre) && !desconocidos.length;
        });
    }

    #alPresionarTecla(evento) {
        if (evento.target.closest(".tdat-editor")) return;
        if (evento.target.classList.contains("tdat-entrada")) {
            if (this.#buscador.alPresionarTecla(evento)) return evento.preventDefault();
            // Borrar con la caja vacía quita la última faceta, como en un campo de etiquetas.
            if (evento.key === "Backspace" && evento.target.value === "") {
                // La faceta de agrupar va última: es la primera que se borra.
                if (this.#agrupar.quitarSiHay()) return;
                if (!this.#consulta.grupos.length) return;
                this.#consulta.quitarUltimo();
                this.#alCambiarConsulta();
            }
            return;
        }
        if (this.#agrupar.alPresionarTecla(evento)) return;
        if (this.#menus.alPresionarTecla(evento, () => "")) return;
        const menu = this.#menus.abierto?.elemento;
        if (menu?.contains(evento.target) && (evento.key === "ArrowDown" || evento.key === "ArrowUp")) {
            evento.preventDefault();
            const opciones = [...menu.querySelectorAll(".tdat-opcion:not(:disabled), .tdat-chip")];
            const actual = opciones.indexOf(evento.target.closest(".tdat-opcion, .tdat-chip"));
            const paso = evento.key === "ArrowDown" ? 1 : -1;
            opciones[(actual + paso + opciones.length) % opciones.length]?.focus();
        }
    }
}

if (globalThis.customElements && !customElements.get("tabla-datos")) {
    customElements.define("tabla-datos", ElementoTablaDatos);
}
