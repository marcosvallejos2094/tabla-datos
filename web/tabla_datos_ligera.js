/**
 * tabla-datos/ligera — la misma librería, con el núcleo WebAssembly como
 * archivo aparte (`tabla_datos.wasm`, al lado de este módulo). El JavaScript
 * pesa menos y el núcleo se compila mientras se descarga.
 *
 * Funciona directo desde un CDN y con Vite, webpack 5, Rollup, Parcel y
 * Next.js, que reconocen `new URL("…", import.meta.url)`. Con esbuild hay que
 * copiar el `.wasm` junto al resultado. Para Node, usar `tabla-datos`.
 *
 * @module tabla-datos/ligera
 */

import { adelantarCompilacion, definirFuenteDelNucleo } from "./nucleo_wasm.js";

export * from "./exportaciones.js";

async function compilarDesdeArchivo() {
    const direccion = new URL("./tabla_datos.wasm", import.meta.url);
    const respuesta = await fetch(direccion);
    if (!respuesta.ok) {
        throw new Error(`tabla-datos: no se pudo descargar el núcleo (${respuesta.status}) desde ${direccion}.`);
    }
    // Compilar mientras llega exige que el servidor lo mande como application/wasm;
    // si no, se compila igual con los bytes completos.
    if (typeof WebAssembly.compileStreaming === "function" && respuesta.headers.get("content-type")?.startsWith("application/wasm")) {
        return WebAssembly.compileStreaming(respuesta);
    }
    return WebAssembly.compile(await respuesta.arrayBuffer());
}

definirFuenteDelNucleo(compilarDesdeArchivo);
adelantarCompilacion();
