/**
 * HTML de los menús «Filtros» y «Columnas». Las tres listas (con «Agrupar»)
 * usan la misma fila: casilla a la izquierda, nombre y, abajo, las acciones.
 */

import { escapar, ICONOS } from "./utilidades.js";

/** Casilla de las filas de menú: vacía, con tilde o con el número de nivel. */
export function htmlCasilla(marcada, numero) {
    const contenido = !marcada ? "" : numero ? `<span class="tdat-check-numero">${numero}</span>` : ICONOS.tilde;
    return `<span class="tdat-check${marcada ? " tdat-check-marcada" : ""}" aria-hidden="true">${contenido}</span>`;
}

/** Fila de acción al pie de un menú (regla nueva, quitar, restablecer). */
export function htmlAccionDeMenu(accion, texto, icono = "") {
    return `<button type="button" class="tdat-opcion tdat-opcion-accion" role="menuitem" data-accion="${accion}"><span class="tdat-marca">${icono}</span>${escapar(texto)}</button>`;
}

export function htmlTituloDeMenu(texto, cantidad) {
    return `<div class="tdat-subtitulo" role="presentation"><span>${escapar(texto)}</span>${cantidad === undefined ? "" : `<span class="tdat-subtitulo-cuenta">${cantidad}</span>`}</div>`;
}

/** Filtros predefinidos por grupo (separados con una línea), «quitar filtros» y la regla personalizada. */
export function htmlMenuFiltros(filtros, activo, textos) {
    let html = "";
    let grupoAnterior;
    let hayActivos = false;
    for (const filtro of filtros) {
        const grupo = filtro.grupo ?? filtro.nombre;
        if (html && grupo !== grupoAnterior) html += '<hr class="tdat-separador">';
        grupoAnterior = grupo;
        const marcado = activo(filtro.nombre);
        hayActivos ||= marcado;
        html += `<button type="button" class="tdat-opcion" role="menuitemcheckbox" aria-checked="${marcado}" data-filtro="${escapar(filtro.nombre)}">${htmlCasilla(marcado)}<span class="tdat-opcion-texto">${escapar(filtro.etiqueta)}</span></button>`;
    }
    if (!html) html = `<p class="tdat-nota">${escapar(textos.sinFiltros)}</p>`;
    const quitar = hayActivos ? htmlAccionDeMenu("quitar-filtros", textos.quitarFiltros, ICONOS.cerrar) : "";
    return `${html}<hr class="tdat-separador">${htmlAccionDeMenu("regla", textos.reglaPersonalizada, ICONOS.agregar)}${quitar}`;
}

/**
 * Columnas en dos listas: las visibles en el orden de la tabla y las ocultas
 * en el orden de la definición. Siempre queda al menos una visible.
 */
export function htmlMenuColumnas({ elegibles, visibles, campos, conAnchos, cambiadas }, textos) {
    const fila = (columna, marcada, apagada) =>
        `<button type="button" class="tdat-opcion" role="menuitemcheckbox" aria-checked="${marcada}" data-columna="${escapar(columna)}"${apagada ? " disabled" : ""}>${htmlCasilla(marcada)}<span class="tdat-opcion-texto">${escapar(campos[columna]?.etiqueta ?? columna)}</span></button>`;
    const ocultas = elegibles.filter((c) => !visibles.includes(c));
    let html = htmlTituloDeMenu(textos.columnasVisibles, visibles.length);
    html += visibles.map((c) => fila(c, true, visibles.length === 1)).join("");
    if (ocultas.length) {
        html += htmlTituloDeMenu(textos.columnasOcultas, ocultas.length);
        html += ocultas.map((c) => fila(c, false, false)).join("");
    }
    const acciones = [
        cambiadas ? htmlAccionDeMenu("restablecer-columnas", textos.restablecerColumnas) : "",
        conAnchos ? htmlAccionDeMenu("restablecer-anchos", textos.restablecerAnchos) : "",
    ].join("");
    return acciones ? `${html}<hr class="tdat-separador">${acciones}` : html;
}
