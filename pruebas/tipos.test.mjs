// Los tipos de TypeScript (web/tabla_datos.d.ts) declaran todo lo que exporta la
// librería, y nada que no exista: así un proyecto en TypeScript no se encuentra
// con un nombre que falta o con uno que ya no está.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import * as libreria from "../dist/tabla_datos.js";

const tipos = readFileSync(new URL("../dist/tabla_datos.d.ts", import.meta.url), "utf8");
const declarados = new Set([...tipos.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]));

test("los tipos declaran cada exportación de la librería", () => {
    for (const nombre of Object.keys(libreria)) assert.ok(declarados.has(nombre), `falta en el .d.ts: ${nombre}`);
});

test("los tipos no declaran valores que la librería no exporta", () => {
    for (const nombre of declarados) assert.ok(nombre in libreria, `sobra en el .d.ts: ${nombre}`);
});

test("el elemento queda registrado para TypeScript y sus eventos tienen detalle", () => {
    assert.match(tipos, /"tabla-datos": ElementoTablaDatos/);
    for (const evento of ["fila", "seleccion", "cambio"]) assert.match(tipos, new RegExp(`^\\s+${evento}: CustomEvent<`, "m"));
});
