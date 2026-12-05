/** Piezas chicas del componente: íconos propios, escape de HTML y lectura de atributos. */

export const ICONOS = {
    buscar: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>',
    filtro: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11L9.5 8.5v4l-3 1.5v-5.5z"/></svg>',
    cerrar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg>',
    tilde: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>',
    flecha: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg>',
    subir: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 12.5v-9M4.5 7 8 3.5 11.5 7"/></svg>',
    bajar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M4.5 9 8 12.5 11.5 9"/></svg>',
    anterior: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5 5 8l4.5 4.5"/></svg>',
    siguiente: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5 11 8l-4.5 4.5"/></svg>',
    submenu: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5 11 8l-4.5 4.5"/></svg>',
    // Capas apiladas: los registros se juntan por niveles.
    agrupar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5 13.5 5.25 8 8 2.5 5.25z"/><path d="m2.5 8.1 5.5 2.75 5.5-2.75"/><path d="m2.5 10.95 5.5 2.75 5.5-2.75"/></svg>',
    // Deslizadores: qué columnas se ven.
    columnas: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h3.5M9 5h4.5M2.5 11h7.5M13 11h.5"/><circle cx="7.5" cy="5" r="1.5"/><circle cx="11.5" cy="11" r="1.5"/></svg>',
    agregar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    anidar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3v6.5a2 2 0 0 0 2 2h6M9.5 9 12 11.5 9.5 14"/></svg>',
    borrar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5"/></svg>',
    editar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10.5 3 2.5 2.5L6 12.5H3.5V10z"/></svg>',
};

/**
 * Reemplaza íconos por los del proyecto (SVG en texto). Se llama antes de
 * crear las tablas. Conviene usar `stroke="currentColor"` o `fill="currentColor"`
 * para que tomen el color del tema.
 * @param {Partial<typeof ICONOS>} iconos
 */
export function personalizarIconos(iconos) {
    for (const [nombre, svg] of Object.entries(iconos)) {
        if (!(nombre in ICONOS)) {
            throw new Error(`Ícono desconocido: «${nombre}». Disponibles: ${Object.keys(ICONOS).join(", ")}.`);
        }
        ICONOS[nombre] = String(svg);
    }
}

export function escapar(texto) {
    return String(texto ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

/** Lista separada por comas de un atributo, o `null` si no está. */
export function listaAtributo(elemento, nombre) {
    const valor = elemento.getAttribute(nombre);
    if (valor === null) return null;
    return valor.split(",").map((t) => t.trim()).filter(Boolean);
}

/** Rellena `{clave}` en un texto. */
export function rellenar(texto, valores) {
    return texto.replace(/\{(\w+)\}/g, (entero, clave) => (clave in valores ? String(valores[clave]) : entero));
}
