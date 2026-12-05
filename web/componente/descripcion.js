/**
 * Texto corto de una condición, para las facetas del buscador:
 * «Precio es mayor que 10.000», «Alta está en Mes pasado»,
 * «Categoría es Bebidas o Panificados».
 */

import { esRegla } from "../motor/condiciones.js";
import { SIN_VALOR, tipoDe } from "../motor/tipos.js";
import { textoDeDia, textoDeValor } from "./formatos.js";

/** Cuántos valores se nombran antes de resumir con «y N más». */
const MAXIMO_DE_VALORES = 3;

/** Nombre del operador, con la palabra propia de las fechas («antes de»). */
export function nombreDeOperador(operador, tipo, textos) {
    if ((tipo === "fecha" || tipo === "fechahora") && textos.operadoresDeFecha[operador]) {
        return textos.operadoresDeFecha[operador];
    }
    return textos.operadores[operador] ?? operador;
}

function textoDeRegla(regla, campos, contexto) {
    const { textos } = contexto;
    const definicion = campos[regla.campo] ?? {};
    const tipo = tipoDe(definicion);
    const nombre = definicion.etiqueta ?? regla.campo;
    const operador = nombreDeOperador(regla.operador, tipo, textos);
    if (SIN_VALOR.has(regla.operador)) return `${nombre} ${operador}`;
    const { valor } = regla;
    let texto;
    if (regla.operador === "en_periodo") {
        texto = typeof valor === "string" ? (textos.periodos[valor] ?? valor) : `${textoDeDia(valor?.desde, contexto.locale)} – ${textoDeDia(valor?.hasta, contexto.locale)}`;
    } else if (regla.operador === "entre") {
        const [a, b] = Array.isArray(valor) ? valor : [];
        const ver = (v) => (tipo === "fecha" || tipo === "fechahora" ? textoDeDia(v, contexto.locale) : textoDeValor(v, definicion, contexto));
        texto = `${ver(a)} – ${ver(b)}`;
    } else if (Array.isArray(valor)) {
        // Las etiquetas de los valores elegidos viajan en la regla (en modo servidor
        // la tabla no tiene cómo saber el nombre de un id).
        const nombres = valor.map((v, i) => regla.etiquetas?.[i] ?? contexto.etiquetaDe(regla.campo, v));
        const visibles = nombres.slice(0, MAXIMO_DE_VALORES).join(` ${textos.o} `);
        texto = nombres.length > MAXIMO_DE_VALORES ? `${visibles} (+${nombres.length - MAXIMO_DE_VALORES})` : visibles;
    } else if (tipo === "texto" || regla.operador in { contiene: 1, no_contiene: 1, empieza: 1 }) {
        texto = `«${valor}»`;
    } else if (tipo === "seleccion" || tipo === "relacion" || tipo === "etiquetas") {
        texto = regla.etiqueta ?? contexto.etiquetaDe(regla.campo, valor);
    } else if (tipo === "fecha" || tipo === "fechahora") {
        texto = textoDeDia(valor, contexto.locale);
    } else {
        texto = textoDeValor(valor, definicion, contexto);
    }
    return `${nombre} ${operador} ${texto}`;
}

/**
 * @param {object} condicion
 * @param {Record<string, object>} campos
 * @param {{ textos: object, locale: string, si: string, no: string, etiquetaDe: (campo: string, valor: unknown) => string }} contexto
 */
export function describir(condicion, campos, contexto) {
    if (esRegla(condicion)) return textoDeRegla(condicion, campos, contexto);
    if ("no" in condicion) return `no (${describir(condicion.no, campos, contexto)})`;
    const conector = "y" in condicion ? "y" : "o";
    const separador = ` ${conector === "y" ? contexto.textos.y : contexto.textos.o} `;
    return condicion[conector]
        .map((hijo) => (esRegla(hijo) ? describir(hijo, campos, contexto) : `(${describir(hijo, campos, contexto)})`))
        .join(separador);
}
