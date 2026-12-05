// Sirve el proyecto para ver los ejemplos, SIN caché: después de cada
// `npm run construir` el navegador siempre toma los archivos nuevos.
// Solo usa módulos de Node. Uso: npm run ejemplo  (o node herramientas/servir.mjs 8020)

import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(fileURLToPath(new URL("../", import.meta.url)));
const puerto = Number(process.argv[2] ?? 8020);
const TIPOS = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".wasm": "application/wasm",
    ".svg": "image/svg+xml",
};

createServer((pedido, respuesta) => {
    const ruta = decodeURIComponent(new URL(pedido.url, "http://local").pathname);
    let archivo = normalize(join(raiz, ruta));
    // Nada fuera de la carpeta del proyecto.
    if (archivo !== raiz && !archivo.startsWith(raiz + sep)) {
        respuesta.writeHead(403).end();
        return;
    }
    try {
        if (statSync(archivo).isDirectory()) archivo = join(archivo, "index.html");
        statSync(archivo);
    } catch {
        respuesta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No existe.");
        return;
    }
    respuesta.writeHead(200, {
        "Content-Type": TIPOS[extname(archivo)] ?? "application/octet-stream",
        "Cache-Control": "no-store",
    });
    createReadStream(archivo).pipe(respuesta);
}).listen(puerto, "127.0.0.1", () => {
    console.log(`Ejemplo en http://127.0.0.1:${puerto}/ejemplos/ (sin caché; Ctrl+C para cortar)`);
});
