/**
 * De dónde sale el núcleo WebAssembly. Cada punto de entrada define su fuente:
 * - `tabla_datos.js` (por defecto): embebido en base64 en `nucleo_embebido.js`,
 *   así funciona en cualquier empaquetador sin configurar nada.
 * - `tabla_datos_ligera.js`: el archivo `.wasm` al lado del módulo, que se
 *   compila mientras se descarga (pesa unos 28 KB menos comprimido).
 */

let fuente = null;
let moduloPromesa = null;

/**
 * Fija cómo se obtiene el núcleo. Gana la primera fuente: si una página importa
 * las dos versiones, se usa una sola y el núcleo se compila una vez.
 * @param {() => Promise<WebAssembly.Module>} nueva
 */
export function definirFuenteDelNucleo(nueva) {
    fuente ??= nueva;
}

/** El módulo se compila una sola vez; cada tabla instancia el suyo. */
export function obtenerModulo() {
    if (!fuente) {
        return Promise.reject(new Error("tabla-datos: falta la fuente del núcleo WebAssembly (importá «tabla-datos» o «tabla-datos/ligera»)."));
    }
    moduloPromesa ??= fuente().catch((error) => {
        // Si falla (por ejemplo, sin red), el próximo intento vuelve a probar.
        moduloPromesa = null;
        throw error;
    });
    return moduloPromesa;
}

/**
 * En el navegador, empieza a compilar el núcleo en segundo plano apenas se
 * importa la librería: cuando la aplicación llama a cargar() ya está listo. En
 * Node o al renderizar en el servidor no se adelanta, para no gastar memoria.
 */
export function adelantarCompilacion() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    queueMicrotask(() => obtenerModulo().catch(() => {
        // El error aparece igual cuando se intente cargar una tabla.
    }));
}
