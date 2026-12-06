/**
 * Textos de la tabla por idioma. El idioma sale del atributo `idioma`
 * (`es-PY` → `es`); por defecto, español. Un proyecto puede sumar el suyo con
 * `agregarIdioma`, o pisar textos sueltos con la opción `textos` de `cargar`.
 */

import { ES } from "./idiomas/es.js";
import { EN } from "./idiomas/en.js";
import { PT } from "./idiomas/pt.js";
import { GN } from "./idiomas/gn.js";

const IDIOMAS = new Map([["es", ES], ["en", EN], ["pt", PT], ["gn", GN]]);

/** Idiomas disponibles. */
export function idiomasDisponibles() {
    return [...IDIOMAS.keys()];
}

function combinar(base, encima = {}) {
    const resultado = { ...base };
    for (const [clave, valor] of Object.entries(encima ?? {})) {
        resultado[clave] = valor && typeof valor === "object" && !Array.isArray(valor) ? { ...base[clave], ...valor } : valor;
    }
    return resultado;
}

/**
 * Suma un idioma (o reemplaza uno). Lo que falte se toma del español.
 * @param {string} codigo p. ej. `"en"`
 * @param {object} textos con la misma forma que `idiomas/es.js`
 */
export function agregarIdioma(codigo, textos) {
    IDIOMAS.set(codigo.toLowerCase(), combinar(ES, textos));
}

/** Textos para un idioma (`es-PY`, `en`…), con los `personalizados` encima. */
export function textosPara(idioma = "es", personalizados) {
    const codigo = String(idioma).toLowerCase();
    const base = IDIOMAS.get(codigo) ?? IDIOMAS.get(codigo.split("-")[0]) ?? ES;
    return personalizados ? combinar(base, personalizados) : base;
}
