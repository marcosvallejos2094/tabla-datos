// Modelo de búsqueda (grupos y facetas), validación del editor y descripción de facetas.
import assert from "node:assert/strict";
import { test } from "node:test";

import { Consulta, textosPara } from "../dist/tabla_datos.js";
import { describir } from "../dist/componente/descripcion.js";
import { diaEscrito, numeroEscrito } from "../dist/componente/buscador.js";
import { validarCondicion } from "../dist/componente/validacion.js";

const campos = {
    cliente: { etiqueta: "Cliente", tipo: "texto" },
    total: { etiqueta: "Total", tipo: "moneda" },
    estado: { etiqueta: "Estado", tipo: "seleccion", opciones: [["a", "Abierto"], ["c", "Cerrado"]] },
    fecha: { etiqueta: "Fecha", tipo: "fecha" },
};
const filtros = [
    { nombre: "abiertos", etiqueta: "Abiertos", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["a"] } },
    { nombre: "cerrados", etiqueta: "Cerrados", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["c"] } },
    { nombre: "grandes", etiqueta: "Grandes", condicion: { campo: "total", operador: ">", valor: 100 } },
];
const textos = textosPara("es");
const contexto = { textos, locale: "es-PY", si: "Sí", no: "No", etiquetaDe: (c, v) => String(v) };

test("O dentro de un grupo, Y entre grupos", () => {
    const consulta = new Consulta(filtros);
    consulta.agregarValor("cliente", { operador: "contiene", valor: "ana", etiqueta: "ana" });
    consulta.agregarValor("cliente", { operador: "contiene", valor: "luis", etiqueta: "luis" });
    consulta.agregarValor("cliente", { operador: "contiene", valor: "ana", etiqueta: "ana" }); // repetido: no suma
    consulta.alternarFiltro("abiertos");
    consulta.alternarFiltro("cerrados");
    consulta.alternarFiltro("grandes");
    assert.equal(consulta.grupos.length, 3);
    assert.deepEqual(consulta.condicion(), {
        y: [
            { o: [{ campo: "cliente", operador: "contiene", valor: "ana" }, { campo: "cliente", operador: "contiene", valor: "luis" }] },
            { o: [filtros[0].condicion, filtros[1].condicion] },
            filtros[2].condicion,
        ],
    });
    consulta.alternarFiltro("abiertos");
    consulta.alternarFiltro("cerrados");
    assert.equal(consulta.grupos.length, 2, "el grupo sin filtros desaparece");
    consulta.quitarUltimo();
    consulta.quitarUltimo();
    assert.equal(consulta.condicion(), null);
});

test("una condición «todas» se parte en una faceta por regla; editar reemplaza en su lugar", () => {
    const consulta = new Consulta();
    const a = { campo: "total", operador: ">", valor: 5 };
    const b = { campo: "cliente", operador: "contiene", valor: "x" };
    consulta.agregarCondicion({ y: [a, b] }, () => "d");
    assert.equal(consulta.grupos.length, 2);
    const [primero] = consulta.grupos;
    consulta.agregarCondicion({ o: [a, { campo: "total", operador: "<", valor: 1 }] }, () => "e", primero.id);
    assert.equal(consulta.grupos.length, 2);
    assert.deepEqual(consulta.grupos[0].condicion.o[0], a);
    const copia = new Consulta();
    copia.restaurar(consulta.estado);
    assert.deepEqual(copia.condicion(), consulta.condicion());
});

test("validar marca la primera regla incompleta", () => {
    const t = textos.editor;
    assert.equal(validarCondicion({ campo: "total", operador: "entre", valor: [1, 2] }, campos, t), null);
    assert.match(validarCondicion({ campo: "total", operador: "entre", valor: [1, ""] }, campos, t), /Falta el valor de «Total»/);
    assert.match(validarCondicion({ y: [{ campo: "estado", operador: "en", valor: [] }] }, campos, t), /Estado/);
    assert.match(validarCondicion({ campo: "fecha", operador: "=", valor: "ayer" }, campos, t), /fecha/);
    assert.equal(validarCondicion({ campo: "fecha", operador: "en_periodo", valor: "hoy" }, campos, t), null);
});

test("descripción legible de facetas", () => {
    assert.equal(describir({ campo: "total", operador: ">", valor: 1500 }, campos, contexto), "Total es mayor que 1.500");
    assert.equal(describir({ campo: "fecha", operador: "en_periodo", valor: "mes_pasado" }, campos, contexto), "Fecha está en Mes pasado");
    assert.equal(describir({ campo: "estado", operador: "en", valor: ["a", "c"], etiquetas: ["Abierto", "Cerrado"] }, campos, contexto), "Estado es Abierto o Cerrado");
    assert.equal(
        describir({ o: [{ campo: "cliente", operador: "contiene", valor: "ana" }, { campo: "total", operador: "sin_valor" }] }, campos, contexto),
        "Cliente contiene «ana» o Total no tiene valor",
    );
});

test("lo escrito en el buscador: números y fechas a mano", () => {
    assert.equal(numeroEscrito("1.500,5"), 1500.5);
    assert.equal(numeroEscrito("1500.5"), 1500.5);
    assert.ok(Number.isNaN(numeroEscrito("abc")));
    assert.equal(diaEscrito("5/12/2026"), "2026-12-05");
    assert.equal(diaEscrito("2026-12-05"), "2026-12-05");
    assert.equal(diaEscrito("31/02/2026"), null);
    assert.equal(diaEscrito("12"), null);
});

test("agrupación: niveles en orden, la misma fecha con otro período es otro nivel", () => {
    const consulta = new Consulta();
    consulta.alternarAgrupacion("categoria");
    consulta.alternarAgrupacion("fecha", "mes");
    consulta.alternarAgrupacion("fecha", "anio");
    assert.deepEqual(consulta.agrupacion, [{ campo: "categoria" }, { campo: "fecha", periodo: "mes" }, { campo: "fecha", periodo: "anio" }]);
    consulta.alternarAgrupacion("fecha", "mes");
    assert.deepEqual(consulta.agrupacion, [{ campo: "categoria" }, { campo: "fecha", periodo: "anio" }]);
    assert.equal(consulta.condicion(), null, "agrupar no filtra");
    consulta.fijarAgrupacion([{ campo: "estado" }, null, {}]);
    assert.deepEqual(consulta.agrupacion, [{ campo: "estado" }]);
    consulta.quitarAgrupacion();
    assert.deepEqual(consulta.agrupacion, []);
});

test("restaurar: estado de una URL no inyecta HTML ni campos que no existen", () => {
    const consulta = new Consulta([{ nombre: "abiertos", etiqueta: "Abiertos", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["a"] } }]);
    const valido = (campo) => ["estado", "total"].includes(campo);
    consulta.restaurar(
        [
            { id: '"><img src=x onerror=alert(1)>', tipo: "regla", condicion: { campo: "total", operador: ">", valor: 5 }, descripcion: "Total > 5" },
            { id: 9, tipo: "regla", condicion: { campo: "zz", operador: "=", valor: 1 } },
            { id: 3, tipo: "campo", campo: "estado", valores: [{ operador: "en", valor: ["a"], etiqueta: "A" }, null] },
            { id: 4, tipo: "filtro", nombres: ["abiertos", "no_existe"] },
            { id: 5, tipo: "raro" },
            "basura",
        ],
        valido,
    );
    assert.deepEqual(consulta.grupos.map((g) => [g.id, g.tipo]), [[1, "regla"], [2, "campo"], [3, "filtro"]]);
    assert.deepEqual(consulta.grupos[2].nombres, ["abiertos"]);
    consulta.fijarAgrupacion([{ campo: "estado" }, { campo: "zz" }, { campo: "total", periodo: 7 }], valido);
    assert.deepEqual(consulta.agrupacion, [{ campo: "estado" }, { campo: "total" }]);
});
