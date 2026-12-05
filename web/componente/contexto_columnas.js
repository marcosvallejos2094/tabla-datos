/**
 * Une el arrastre de columnas con el estado del elemento: medir, fijar anchos,
 * ajustar al contenido y reordenar, avisando el cambio al terminar.
 */

/**
 * @param {{ tabla: () => HTMLTableElement, anchos: import("./anchos.js").AnchosDeColumnas, columnas: () => string[],
 *   fijarColumnas: (columnas: string[]) => void, seleccionable: () => boolean, avisar: () => void }} e
 */
export function contextoDeColumnas(e) {
    const desplazamiento = () => (e.seleccionable() ? 1 : 0);
    const aplicar = () => e.anchos.aplicar(e.tabla(), e.columnas(), e.seleccionable());
    const congelar = () => {
        e.anchos.congelar(e.tabla(), e.columnas());
        aplicar();
    };
    return {
        columnas: e.columnas,
        desplazamiento,
        ancho: (campo) => e.anchos.ancho(campo),
        congelar,
        fijarAncho: (campo, ancho, terminado) => {
            e.anchos.fijar(campo, ancho);
            aplicar();
            if (terminado) e.avisar();
        },
        autoajustar: (campo) => {
            congelar();
            e.anchos.autoajustar(e.tabla(), campo, desplazamiento(), e.columnas());
            aplicar();
            e.avisar();
        },
        mover: (campo, destino) => {
            const resto = e.columnas().filter((c) => c !== campo);
            resto.splice(destino, 0, campo);
            e.fijarColumnas(resto);
            e.avisar();
        },
    };
}
