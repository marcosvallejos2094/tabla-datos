// Compila el núcleo Rust a WebAssembly y arma dist/: copia los módulos de web/
// tal cual, embebe el WASM en base64 en nucleo_embebido.js y une las hojas de
// estilo de web/estilos/ en una sola. Solo usa módulos que trae Node.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const raiz = new URL("../", import.meta.url);
const ruta = (relativa) => new URL(relativa, raiz);

execFileSync("cargo", ["build", "--release", "--target", "wasm32-unknown-unknown"], { cwd: ruta("nucleo/"), stdio: "inherit" });

const archivoWasm = ruta("nucleo/target/wasm32-unknown-unknown/release/tabla_datos.wasm");
const wasm = readFileSync(archivoWasm);
const importaciones = WebAssembly.Module.imports(new WebAssembly.Module(wasm));
if (importaciones.length > 0) {
    // Una importación significa que el núcleo pide algo al entorno: rompe el «cero dependencias».
    throw new Error(`El WASM no debe importar nada y pide: ${JSON.stringify(importaciones)}`);
}

rmSync(ruta("dist/"), { recursive: true, force: true });
cpSync(ruta("web/"), ruta("dist/"), { recursive: true, filter: (origen) => !origen.includes("/estilos") });
cpSync(archivoWasm, ruta("dist/tabla_datos.wasm"));

// Hojas en orden de nombre (01_variables.css, 02_tabla.css…): una sola para el proyecto.
const carpetaEstilos = ruta("web/estilos/");
if (existsSync(carpetaEstilos)) {
    const hojas = readdirSync(carpetaEstilos).filter((n) => n.endsWith(".css")).sort();
    const css = hojas.map((n) => readFileSync(new URL(n, carpetaEstilos), "utf8")).join("\n");
    writeFileSync(ruta("dist/tabla_datos.css"), css);
    writeFileSync(ruta("dist/tabla_datos.capa.css"), `/* tabla-datos dentro de @layer tabla-datos */\n@layer tabla-datos {\n${css}\n}\n`);
}

const destino = ruta("dist/nucleo_embebido.js");
const fuente = readFileSync(destino, "utf8");
const marca = '"__WASM_BASE64__"';
if (!fuente.includes(marca)) throw new Error("No se encontró la marca del WASM en web/nucleo_embebido.js");
writeFileSync(destino, fuente.replace(marca, JSON.stringify(wasm.toString("base64"))));

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log(`WASM: ${kb(wasm.length)} · nucleo_embebido.js: ${kb(readFileSync(destino).length)}`);
