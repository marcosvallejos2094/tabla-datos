/**
 * HTML del componente: barra (buscador, filtros, paginado), tabla y menús. Solo
 * arma texto a partir del estado; los eventos los maneja `elemento.js`.
 */

import { NUMERICOS, tipoDe } from "../motor/tipos.js";
import { etiquetasDe, textoDeCantidad, textoDeValor } from "./formatos.js";
import { htmlCuerpoAgrupado } from "./plantillas_grupos.js";
import { escapar, ICONOS, rellenar } from "./utilidades.js";

/** Esqueleto fijo: lo que cambia se pinta dentro de cada zona. */
export function htmlEsqueleto(textos) {
    return `<div class="tdat">
        <div class="tdat-barra">
            <div class="tdat-buscador" role="search">
                <span class="tdat-lupa">${ICONOS.buscar}</span>
                <div class="tdat-facetas" role="list"></div>
                <input class="tdat-entrada" type="search" autocomplete="off" spellcheck="false"
                    placeholder="${escapar(textos.buscar)}" aria-label="${escapar(textos.buscar)}"
                    role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="">
                <div class="tdat-sugerencias" role="listbox" hidden></div>
            </div>
            <button type="button" class="tdat-boton" data-accion="filtros" aria-haspopup="menu" aria-expanded="false">
                ${ICONOS.filtro}<span>${escapar(textos.filtros)}</span><span class="tdat-contador" hidden></span>
            </button>
            <button type="button" class="tdat-boton" data-accion="agrupar" aria-haspopup="menu" aria-expanded="false">
                ${ICONOS.agrupar}<span>${escapar(textos.agrupar)}</span>
            </button>
            <div class="tdat-seleccion" role="status" hidden></div>
            <div class="tdat-paginador"></div>
        </div>
        <div class="tdat-desplazable"><table class="tdat-tabla"></table></div>
        <div class="tdat-menu" role="menu" hidden></div>
        <div class="tdat-menu tdat-submenu" role="menu" hidden></div>
        <dialog class="tdat-editor"></dialog>
    </div>`;
}

/** Facetas del buscador: título (o ícono), valores unidos con «o» y botón para quitar. */
export function htmlFacetas(facetas, textos) {
    return facetas
        .map(({ id, titulo, valores, tipo }) => {
            const icono = tipo === "agrupar" ? ICONOS.agrupar : ICONOS.filtro;
            const cabeza = `<span class="tdat-faceta-titulo">${tipo === "campo" ? escapar(titulo) : icono}</span>`;
            // Los niveles de agrupación se leen en orden: «Categoría › Fecha: mes».
            const union = tipo === "agrupar" ? '<em class="tdat-nivel-siguiente">›</em>' : `<em>${escapar(textos.o)}</em>`;
            const lista = valores.map((v) => `<span class="tdat-faceta-valor">${escapar(v)}</span>`).join(union);
            const quitar = escapar(rellenar(textos.quitarFaceta, { faceta: valores.join(` ${textos.o} `) }));
            const titulo2 = tipo === "agrupar" ? textos.agrupar : textos.editarFaceta;
            return `<span class="tdat-faceta" role="listitem" tabindex="-1" data-grupo="${escapar(String(id))}" title="${escapar(titulo2)}">${cabeza}<span class="tdat-faceta-valores">${lista}</span><button type="button" class="tdat-faceta-quitar" data-quitar="${escapar(String(id))}" aria-label="${quitar}" tabindex="-1">${ICONOS.cerrar}</button></span>`;
        })
        .join("");
}

/** «1–80 de 245» con anterior y siguiente; nada si no hay registros. */
export function htmlPaginador({ desde, limite, total, grupos }, locale, textos) {
    // Agrupada no hay páginas: se abre cada grupo y cada uno tiene su «ver más».
    if (grupos !== undefined) {
        if (!grupos) return "";
        const texto = grupos === 1 ? textos.unGrupo : rellenar(textos.grupos, { cantidad: textoDeCantidad(grupos, locale) });
        return `<span class="tdat-rango">${escapar(texto)}</span>`;
    }
    if (!total) return "";
    const hasta = Math.min(desde + limite, total);
    const rango = total === 1 ? textos.unRegistro : rellenar(textos.registros, {
        desde: textoDeCantidad(desde + 1, locale),
        hasta: textoDeCantidad(hasta, locale),
        total: textoDeCantidad(total, locale),
    });
    const boton = (accion, icono, etiqueta, apagado) =>
        `<button type="button" class="tdat-boton tdat-icono" data-accion="${accion}" aria-label="${escapar(etiqueta)}" title="${escapar(etiqueta)}"${apagado ? " disabled" : ""}>${icono}</button>`;
    return `<span class="tdat-rango">${escapar(rango)}</span>${boton("anterior", ICONOS.anterior, textos.anterior, desde === 0)}${boton("siguiente", ICONOS.siguiente, textos.siguiente, hasta >= total)}`;
}

/** Contenido de una celda: casilla para booleanos, fichas para etiquetas, texto para el resto. */
function htmlCelda(registro, columna, campos, contexto) {
    const definicion = campos[columna] ?? {};
    const valor = registro?.[columna];
    const tipo = tipoDe(definicion);
    if (tipo === "booleano") return valor ? `<span class="tdat-si" role="img" aria-label="${escapar(contexto.si)}">${ICONOS.tilde}</span>` : "";
    if (tipo === "etiquetas") {
        return etiquetasDe(valor, definicion, contexto).map((t) => `<span class="tdat-ficha">${escapar(t)}</span>`).join("");
    }
    return escapar(textoDeValor(valor, definicion, contexto));
}

function claseDeColumna(columna, campos) {
    return NUMERICOS.has(tipoDe(campos[columna])) ? ' class="tdat-numero"' : "";
}

/**
 * Tabla completa.
 * @param {{ columnas: string[], campos: object, registros: object[], orden: object[], totales: object, sumables: string[],
 *   seleccionable: boolean, seleccionados: Set<unknown>, claveDe: (r: object) => unknown, hayOpcionales: boolean,
 *   total: number, hayConsulta: boolean }} vista
 */
export function htmlTabla(vista, contexto) {
    const { columnas, campos, registros, orden, totales, sumables, seleccionable, seleccionados, claveDe, hayOpcionales } = vista;
    const { textos } = contexto;
    const casilla = (marcada, etiqueta, datos) =>
        `<td class="tdat-casilla"><input type="checkbox" ${datos}${marcada ? " checked" : ""} aria-label="${escapar(etiqueta)}"></td>`;

    const todasMarcadas = registros.length > 0 && registros.every((r) => seleccionados.has(claveDe(r)));
    const encabezados = columnas.map((columna) => {
        const definicion = campos[columna] ?? {};
        const criterio = orden.find((o) => o.campo === columna);
        const sentido = criterio ? (criterio.descendente ? "descending" : "ascending") : "none";
        const icono = criterio ? (criterio.descendente ? ICONOS.bajar : ICONOS.subir) : "";
        const ordenable = definicion.ordenable !== false;
        const contenido = `<span>${escapar(definicion.etiqueta ?? columna)}</span><span class="tdat-orden">${icono}</span>`;
        const celda = ordenable
            ? `<button type="button" class="tdat-ordenar" data-ordenar="${escapar(columna)}">${contenido}</button>`
            : `<span class="tdat-titulo" tabindex="0" data-titulo="${escapar(columna)}">${contenido}</span>`;
        // El asa del borde derecho cambia el ancho; arrastrar el resto del encabezado mueve la columna.
        const asa = `<span class="tdat-asa" data-asa="${escapar(columna)}" aria-hidden="true"></span>`;
        return `<th scope="col" data-col="${escapar(columna)}" aria-sort="${sentido}"${claseDeColumna(columna, campos)}>${celda}${asa}</th>`;
    });
    // La última columna siempre existe: lleva el botón de columnas y absorbe el
    // espacio que sobra cuando los anchos son fijos.
    const opcionales = `<th class="tdat-opcionales">${hayOpcionales ? `<button type="button" class="tdat-boton tdat-icono" data-accion="columnas" aria-haspopup="menu" aria-label="${escapar(textos.columnas)}" title="${escapar(textos.columnas)}">${ICONOS.columnas}</button>` : ""}</th>`;
    const grupo = `<colgroup>${seleccionable ? '<col class="tdat-col-casilla">' : ""}${columnas.map((c) => `<col data-col="${escapar(c)}">`).join("")}<col></colgroup>`;
    const cabeza = `${grupo}<thead><tr>${seleccionable ? casilla(todasMarcadas, textos.seleccionarTodo, 'data-seleccionar="pagina"').replace("<td", "<th").replace("</td>", "</th>") : ""}${encabezados.join("")}${opcionales}</tr></thead>`;

    const ancho = columnas.length + (seleccionable ? 1 : 0) + 1;
    if (vista.filas ? vista.filas.length === 0 : registros.length === 0) {
        const aviso = vista.hayConsulta ? textos.vacio : textos.sinDatos;
        return `${cabeza}<tbody><tr class="tdat-vacia"><td colspan="${ancho}">${escapar(aviso)}</td></tr></tbody>`;
    }
    const filaRegistro = (registro, i) => {
        const marcada = seleccionados.has(claveDe(registro));
        const celdas = columnas.map((columna) => `<td${claseDeColumna(columna, campos)}>${htmlCelda(registro, columna, campos, contexto)}</td>`);
        return `<tr data-fila="${i}"${marcada ? ' class="tdat-marcada" aria-selected="true"' : ""}>${seleccionable ? casilla(marcada, textos.seleccionarFila, `data-seleccionar="${i}"`) : ""}${celdas.join("")}<td></td></tr>`;
    };
    const filas = vista.filas
        ? htmlCuerpoAgrupado(vista.filas, (indice) => filaRegistro(registros[indice], indice), vista, contexto)
        : registros.map(filaRegistro);

    let pie = "";
    if (sumables.length) {
        const celdas = columnas.map((columna, i) => {
            if (sumables.includes(columna)) {
                // Si la primera columna también se suma, la palabra va a su izquierda, en la misma celda.
                const palabra = i === 0 ? `<span class="tdat-pie-etiqueta">${escapar(textos.total)}</span>` : "";
                return `<td class="tdat-numero">${palabra}${escapar(textoDeValor(totales[columna], campos[columna], contexto))}</td>`;
            }
            // La palabra va en la primera columna de datos: la de la casilla es muy angosta.
            return i === 0 ? `<td>${escapar(textos.total)}</td>` : "<td></td>";
        });
        pie = `<tfoot><tr>${seleccionable ? "<td></td>" : ""}${celdas.join("")}<td></td></tr></tfoot>`;
    }
    return `${cabeza}<tbody>${filas.join("")}</tbody>${pie}`;
}

/** Aviso de selección en la barra: cuántos, «seleccionar los N» y «quitar». */
export function htmlSeleccion({ cantidad, total, paginaEntera }, locale, textos) {
    const cifra = (n) => textoDeCantidad(n, locale);
    const cuantos = cantidad === 1 ? textos.unSeleccionado : rellenar(textos.seleccionados, { cantidad: cifra(cantidad) });
    const todos = paginaEntera && total > cantidad
        ? `<button type="button" class="tdat-enlace" data-accion="seleccionar-todos">${escapar(rellenar(textos.seleccionarLosDemas, { total: cifra(total) }))}</button>`
        : "";
    return `<span>${escapar(cuantos)}</span>${todos}<button type="button" class="tdat-enlace" data-accion="quitar-seleccion">${escapar(textos.quitarSeleccion)}</button>`;
}

/** Fila de error con «Reintentar», en lugar del cuerpo de la tabla. */
export function htmlError(columnas, textos) {
    return `<tbody><tr class="tdat-vacia"><td colspan="${columnas}"><span role="alert">${escapar(textos.error)}</span> <button type="button" class="tdat-enlace" data-accion="reintentar">${escapar(textos.reintentar)}</button></td></tr></tbody>`;
}
