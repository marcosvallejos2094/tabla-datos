/**
 * Núcleo WebAssembly embebido en base64: en `dist/` la marca se reemplaza por el
 * binario. Lo usa la versión por defecto, que no necesita servir un `.wasm`.
 */

const WASM_BASE64 = "__WASM_BASE64__";

function decodificarBase64(texto) {
    if (typeof Uint8Array.fromBase64 === "function") {
        return Uint8Array.fromBase64(texto);
    }
    const binario = atob(texto);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) {
        bytes[i] = binario.charCodeAt(i);
    }
    return bytes;
}

/** @returns {Promise<WebAssembly.Module>} */
export function compilarEmbebido() {
    return WebAssembly.compile(decodificarBase64(WASM_BASE64));
}
