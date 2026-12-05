// Empaquetado: los archivos que hacen algo al importarse (registrar el elemento,
// preparar el núcleo o el idioma) tienen que figurar en «sideEffects» del
// package.json. Si no, Vite, webpack o esbuild los descartan al compilar para
// producción y <tabla-datos> nunca se registra.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const raiz = new URL("../", import.meta.url);
const paquete = JSON.parse(readFileSync(new URL("package.json", raiz), "utf8"));

/** Señales de código que corre al importar el módulo, fuera de funciones. */
const EFECTOS = [
    /customElements\.define\(/,
    /^definirFuenteDelNucleo\(/m,
    /^adelantarCompilacion\(/m,
    // Un bloque sin sangría que mira el navegador corre al importar
    // (un requestIdleCallback dentro de un método, no).
    /^if \(typeof window/m,
    /^\S.*requestIdleCallback/m,
];

function archivosJs(carpeta, base = "") {
    return readdirSync(new URL(carpeta, raiz), { withFileTypes: true }).flatMap((entrada) =>
        entrada.isDirectory()
            ? archivosJs(`${carpeta}${entrada.name}/`, `${base}${entrada.name}/`)
            : entrada.name.endsWith(".js") ? [`${base}${entrada.name}`] : []);
}

test("todo módulo con efectos al importarse figura en sideEffects", () => {
    const declarados = new Set(paquete.sideEffects.filter((ruta) => ruta.startsWith("./dist/")));
    for (const archivo of archivosJs("dist/")) {
        const codigo = readFileSync(new URL(`dist/${archivo}`, raiz), "utf8");
        if (EFECTOS.some((patron) => patron.test(codigo))) {
            assert.ok(declarados.has(`./dist/${archivo}`), `dist/${archivo} tiene efectos al importarse y falta en sideEffects`);
        }
    }
});

test("cada punto de entrada del paquete existe en dist", () => {
    for (const [salida, destino] of Object.entries(paquete.exports)) {
        const archivo = typeof destino === "string" ? destino : destino.default;
        assert.doesNotThrow(() => readFileSync(new URL(archivo, raiz)), `${salida} → ${archivo}`);
        if (typeof destino === "object" && destino.types) {
            assert.doesNotThrow(() => readFileSync(new URL(destino.types, raiz)), `${salida} (tipos) → ${destino.types}`);
        }
    }
});
