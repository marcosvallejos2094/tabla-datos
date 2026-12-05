/**
 * Facetas del buscador a partir de los grupos de la consulta: título del campo
 * (o el ícono de filtro) y los valores que se ven.
 */

import { nombreDeNivel } from "./plantillas_grupos.js";

/**
 * @param {import("../motor/consulta.js").Consulta} consulta
 * @param {Record<string, object>} campos
 * @returns {{ id: number, tipo: string, titulo?: string, valores: string[] }[]}
 */
export function facetasDe(consulta, campos, textos) {
    const etiquetasDeFiltro = new Map(consulta.filtros.map((f) => [f.nombre, f.etiqueta]));
    const facetas = consulta.grupos.map((grupo) => {
        if (grupo.tipo === "campo") {
            return { id: grupo.id, tipo: "campo", titulo: campos[grupo.campo]?.etiqueta ?? grupo.campo, valores: grupo.valores.map((v) => v.etiqueta) };
        }
        if (grupo.tipo === "filtro") {
            return { id: grupo.id, tipo: "filtro", valores: grupo.nombres.map((n) => etiquetasDeFiltro.get(n) ?? n) };
        }
        return { id: grupo.id, tipo: "regla", valores: [grupo.descripcion] };
    });
    // La agrupación no filtra: va al final, como una faceta aparte con sus niveles en orden.
    if (consulta.agrupacion.length) {
        facetas.push({ id: "agrupar", tipo: "agrupar", valores: consulta.agrupacion.map((nivel) => nombreDeNivel(nivel, campos, textos)) });
    }
    return facetas;
}
