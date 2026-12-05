/**
 * HTML de la tabla agrupada (filas de grupo con cantidad y totales, registros
 * de los grupos abiertos, «ver más») y del menú «Agrupar».
 */

import { NUMERICOS, tipoDe } from "../motor/tipos.js";
import { textoDeCantidad, textoDeValor } from "./formatos.js";
import { htmlAccionDeMenu, htmlCasilla, htmlTituloDeMenu } from "./plantillas_menus.js";
import { escapar, ICONOS, rellenar } from "./utilidades.js";

/** Tipos que se ofrecen para agrupar si el proyecto no dice cuáles. */
const AGRUPABLES = new Set(["seleccion", "relacion", "etiquetas", "booleano", "fecha", "fechahora"]);
const esFecha = (tipo) => tipo === "fecha" || tipo === "fechahora";

/** Agrupaciones por defecto: un ítem por campo agrupable, en el orden de la definición. */
export function agrupacionesPorDefecto(campos) {
    return Object.entries(campos)
        .filter(([, d]) => AGRUPABLES.has(tipoDe(d)) && d.agrupable !== false)
        .map(([campo]) => campo);
}

/** Nombre de un nivel para la faceta: «Categoría», «Fecha: mes». */
export function nombreDeNivel({ campo, periodo }, campos, textos) {
    const etiqueta = campos[campo]?.etiqueta ?? campo;
    return esFecha(tipoDe(campos[campo])) ? `${etiqueta}: ${(textos.periodosDeAgrupacion[periodo ?? "mes"] ?? periodo).toLocaleLowerCase()}` : etiqueta;
}

function etiquetaDeGrupo(grupo, definicion, contexto) {
    if (grupo.etiqueta === null || grupo.etiqueta === undefined || grupo.etiqueta === "") return contexto.textos.ninguno;
    return typeof grupo.etiqueta === "number" ? textoDeValor(grupo.etiqueta, definicion, contexto) : String(grupo.etiqueta);
}

/**
 * Filas del cuerpo cuando hay agrupación.
 * @param {object[]} filas las de `ArbolDeGrupos.cargar`
 * @param {(indice: number) => string} filaRegistro HTML de un registro
 */
export function htmlCuerpoAgrupado(filas, filaRegistro, vista, contexto) {
    const { columnas, campos, sumables, seleccionable } = vista;
    const { textos } = contexto;
    // El nombre del grupo ocupa desde el borde hasta la primera columna con total.
    const primeraSuma = columnas.findIndex((c) => sumables.includes(c));
    const ocupa = (seleccionable ? 1 : 0) + (primeraSuma === -1 ? columnas.length : Math.max(1, primeraSuma));
    const desdeColumna = ocupa - (seleccionable ? 1 : 0);
    const ancho = columnas.length + (seleccionable ? 1 : 0) + 1;

    return filas.map((fila) => {
        if (fila.tipo === "registro") return filaRegistro(fila.indice);
        if (fila.tipo === "mas") {
            const texto = rellenar(fila.que === "grupos" ? textos.masGrupos : textos.masRegistros, { cantidad: textoDeCantidad(fila.faltan, contexto.locale) });
            return `<tr class="tdat-mas"><td colspan="${ancho}" style="--tdat-nivel:${fila.nivel}"><button type="button" class="tdat-enlace" data-mas="${escapar(fila.ruta)}" data-que="${fila.que}">${escapar(texto)}</button></td></tr>`;
        }
        const { grupo, nivel, ruta, abierto, campo } = fila;
        const nombre = etiquetaDeGrupo(grupo, campos[campo] ?? {}, contexto);
        const cantidad = textoDeCantidad(grupo.cantidad, contexto.locale);
        const total = (columna) => escapar(textoDeValor(grupo.totales?.[columna], campos[columna], contexto));
        // Si la primera columna se suma, su total va dentro de la celda del nombre, a la derecha.
        const totalPropio = primeraSuma === 0 ? `<span class="tdat-grupo-total">${total(columnas[0])}</span>` : "";
        const totales = columnas.slice(desdeColumna).map((columna) =>
            sumables.includes(columna) && NUMERICOS.has(tipoDe(campos[columna]))
                ? `<td class="tdat-numero">${escapar(textoDeValor(grupo.totales?.[columna], campos[columna], contexto))}</td>`
                : "<td></td>",
        );
        return `<tr class="tdat-grupo" data-ruta="${escapar(ruta)}" tabindex="0" aria-expanded="${abierto}" aria-level="${nivel + 1}"><td colspan="${ocupa}" style="--tdat-nivel:${nivel}"><span class="tdat-grupo-nombre"><span class="tdat-desplegar${abierto ? " tdat-abierto" : ""}">${ICONOS.submenu}</span><span class="tdat-grupo-texto">${escapar(nombre)}</span><span class="tdat-grupo-cantidad">${escapar(cantidad)}</span></span>${totalPropio}</td>${totales.join("")}<td></td></tr>`;
    });
}

/**
 * Menú «Agrupar»: un renglón por campo ofrecido. Las fechas llevan sus períodos
 * como fichas en una sola línea. Con varios niveles, cada elegido muestra su
 * número de nivel. Al pie, cualquier otro campo y «quitar agrupación».
 */
export function htmlMenuAgrupar(ofrecidas, agrupacion, campos, textos) {
    const nivelDe = (campo, periodo) => agrupacion.findIndex((a) => a.campo === campo && (a.periodo ?? null) === (periodo ?? null));
    const numero = (nivel) => (agrupacion.length > 1 ? nivel + 1 : 0);
    let html = "";
    for (const campo of ofrecidas) {
        const definicion = campos[campo];
        if (!definicion) continue;
        const etiqueta = escapar(definicion.etiqueta ?? campo);
        if (esFecha(tipoDe(definicion))) {
            const fichas = Object.entries(textos.periodosCortos ?? textos.periodosDeAgrupacion).map(([periodo, corto]) => {
                const nivel = nivelDe(campo, periodo);
                const marca = nivel !== -1 && numero(nivel) ? `<span class="tdat-ficha-nivel">${numero(nivel)}</span>` : "";
                const nombre = textos.periodosDeAgrupacion[periodo] ?? corto;
                return `<button type="button" class="tdat-chip" role="menuitemcheckbox" aria-checked="${nivel !== -1}" aria-label="${etiqueta}: ${escapar(nombre)}" title="${escapar(nombre)}" data-agrupar="${escapar(campo)}" data-periodo="${periodo}">${escapar(corto)}${marca}</button>`;
            });
            html += `<div class="tdat-fila-periodos" role="group" aria-label="${etiqueta}"><span class="tdat-periodos-campo">${etiqueta}</span><span class="tdat-periodos">${fichas.join("")}</span></div>`;
        } else {
            const nivel = nivelDe(campo, null);
            html += `<button type="button" class="tdat-opcion" role="menuitemcheckbox" aria-checked="${nivel !== -1}" data-agrupar="${escapar(campo)}">${htmlCasilla(nivel !== -1, numero(nivel))}<span class="tdat-opcion-texto">${etiqueta}</span></button>`;
        }
    }
    if (!html) html = `<p class="tdat-nota">${escapar(textos.sinAgrupaciones)}</p>`;
    // El selector ofrece solo lo que no está arriba: lo demás ya se elige con un toque.
    const otros = Object.entries(campos)
        .filter(([campo, d]) => d.agrupable !== false && !ofrecidas.includes(campo))
        .map(([campo, d]) => `<option value="${escapar(campo)}">${escapar(d.etiqueta ?? campo)}</option>`)
        .join("");
    const selector = otros
        ? `<label class="tdat-otro-campo"><select class="tdat-control" data-agrupar-otro aria-label="${escapar(textos.agruparPorOtro)}"><option value="">${escapar(textos.agruparPorOtro)}</option>${otros}</select></label>`
        : "";
    const quitar = agrupacion.length ? htmlAccionDeMenu("quitar-agrupacion", textos.quitarAgrupacion, ICONOS.cerrar) : "";
    const pie = selector + quitar;
    return `${htmlTituloDeMenu(textos.agruparPor)}${html}${pie ? `<hr class="tdat-separador">${pie}` : ""}`;
}
