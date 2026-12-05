// Motor completo (JS + núcleo WebAssembly) contra datos chicos y conocidos.
// Corre sobre dist/: antes hay que construir (`npm run construir`).

import assert from "node:assert/strict";
import { test } from "node:test";

import { MotorDatos, normalizar, rangoDePeriodo } from "../dist/tabla_datos.js";

const campos = {
    codigo: { etiqueta: "Código", tipo: "texto" },
    nombre: { etiqueta: "Nombre", tipo: "texto" },
    precio: { etiqueta: "Precio", tipo: "moneda" },
    tipo: { etiqueta: "Tipo", tipo: "seleccion", opciones: [["bien", "Bienes"], ["servicio", "Servicios"]] },
    categoria: { etiqueta: "Categoría", tipo: "relacion" },
    etiquetas: { etiqueta: "Etiquetas", tipo: "etiquetas" },
    activo: { etiqueta: "Activo", tipo: "booleano" },
    alta: { etiqueta: "Alta", tipo: "fecha" },
};

const datos = [
    { codigo: "10", nombre: "Ñandutí", precio: 15000, tipo: "bien", categoria: [1, "Bebidas"], etiquetas: [{ id: 7, nombre: "oferta" }], activo: true, alta: "2026-11-03" },
    { codigo: "2", nombre: "Chipa", precio: 3000, tipo: "bien", categoria: { id: 2, nombre: "Panificados" }, etiquetas: [], activo: true, alta: "2026-12-01" },
    { codigo: "3", nombre: "Delivery", precio: null, tipo: "servicio", categoria: false, etiquetas: [{ id: 7, nombre: "oferta" }, { id: 8, nombre: "nuevo" }], activo: false, alta: "2026-10-15" },
    { codigo: "4", nombre: "Mbejú", precio: { decimal: "8000.50" }, tipo: "bien", categoria: [1, "Bebidas"], etiquetas: [{ id: 8, nombre: "nuevo" }], activo: null, alta: null },
];

const ahora = new Date(2026, 11, 5); // 5 de diciembre de 2026
const crear = () => MotorDatos.crear({ datos, campos });
const codigos = (resultado) => resultado.registros.map((r) => r.codigo);

test("sin condición trae todo en el orden original y suma", async () => {
    const motor = await crear();
    const r = motor.consultar({ sumar: ["precio", "nombre"] });
    assert.deepEqual(codigos(r), ["10", "2", "3", "4"]);
    assert.equal(r.total, 4);
    // «nombre» no es numérico: no se suma; los montos en texto decimal sí.
    assert.deepEqual(r.totales, { precio: 26000.5 });
});

test("buscar texto sin tildes ni mayúsculas", async () => {
    const motor = await crear();
    assert.deepEqual(codigos(motor.consultar({ condicion: { campo: "nombre", operador: "contiene", valor: "nandu" } })), ["10"]);
    assert.deepEqual(codigos(motor.consultar({ condicion: { campo: "nombre", operador: "contiene", valor: "BEJ" } })), ["4"]);
    assert.deepEqual(codigos(motor.consultar({ condicion: { campo: "categoria", operador: "contiene", valor: "beb" } })), ["10", "4"]);
});

test("relación, selección, etiquetas y booleano", async () => {
    const motor = await crear();
    const con = (condicion) => codigos(motor.consultar({ condicion }));
    assert.deepEqual(con({ campo: "categoria", operador: "en", valor: [1] }), ["10", "4"]);
    assert.deepEqual(con({ campo: "categoria", operador: "no_en", valor: [1] }), ["2", "3"]);
    assert.deepEqual(con({ campo: "tipo", operador: "=", valor: "servicio" }), ["3"]);
    assert.deepEqual(con({ campo: "etiquetas", operador: "en", valor: [8] }), ["3", "4"]);
    assert.deepEqual(con({ campo: "etiquetas", operador: "sin_valor" }), ["2"]);
    assert.deepEqual(con({ campo: "activo", operador: "es_verdadero" }), ["10", "2"]);
    assert.deepEqual(con({ campo: "activo", operador: "es_falso" }), ["3", "4"]);
});

test("números y fechas, con períodos relativos", async () => {
    const motor = await crear();
    const con = (condicion) => codigos(motor.consultar({ condicion, ahora }));
    assert.deepEqual(con({ campo: "precio", operador: "entre", valor: [3000, 9000] }), ["2", "4"]);
    assert.deepEqual(con({ campo: "precio", operador: "sin_valor" }), ["3"]);
    assert.deepEqual(con({ campo: "alta", operador: "en_periodo", valor: "mes_pasado" }), ["10"]);
    assert.deepEqual(con({ campo: "alta", operador: "en_periodo", valor: "mes_en_curso" }), ["2"]);
    assert.deepEqual(con({ campo: "alta", operador: "<", valor: "2026-11-03" }), ["3"]);
    assert.deepEqual(con({ campo: "alta", operador: "=", valor: "2026-11-03" }), ["10"]);
});

test("conectores y negación", async () => {
    const motor = await crear();
    const condicion = { y: [{ campo: "tipo", operador: "=", valor: "bien" }, { o: [{ campo: "precio", operador: ">", valor: 10000 }, { campo: "nombre", operador: "empieza", valor: "chi" }] }] };
    assert.deepEqual(codigos(motor.consultar({ condicion })), ["10", "2"]);
    assert.deepEqual(codigos(motor.consultar({ condicion: { no: condicion } })), ["3", "4"]);
});

test("orden natural, vacíos al final y paginado", async () => {
    const motor = await crear();
    assert.deepEqual(codigos(motor.consultar({ orden: [{ campo: "codigo" }] })), ["2", "3", "4", "10"]);
    assert.deepEqual(codigos(motor.consultar({ orden: [{ campo: "precio", descendente: true }] })), ["10", "4", "2", "3"]);
    assert.deepEqual(codigos(motor.consultar({ orden: [{ campo: "categoria" }] })), ["10", "4", "2", "3"]);
    const pagina = motor.consultar({ orden: [{ campo: "codigo" }], desde: 2, limite: 1 });
    assert.deepEqual(codigos(pagina), ["4"]);
    assert.equal(pagina.total, 4);
    assert.equal(motor.todosLosDeLaConsulta().length, 4);
});

test("valores para filtrar: selección en su orden, el resto alfabético", async () => {
    const motor = await crear();
    assert.deepEqual(motor.valoresDe("tipo").map((v) => v.etiqueta), ["Bienes", "Servicios"]);
    assert.deepEqual(motor.valoresDe("categoria"), [{ valor: 1, etiqueta: "Bebidas" }, { valor: 2, etiqueta: "Panificados" }]);
    assert.deepEqual(motor.valoresDe("activo").map((v) => v.etiqueta), ["No", "Sí"]);
});

test("errores claros ante campos u operadores desconocidos", async () => {
    const motor = await crear();
    assert.throws(() => motor.consultar({ condicion: { campo: "nada", operador: "=", valor: 1 } }), /no existe/);
    assert.throws(() => motor.consultar({ condicion: { campo: "precio", operador: "parecido", valor: 1 } }), /operador/);
    assert.throws(() => motor.consultar({ condicion: { campo: "precio", operador: "=", valor: "mucho" } }), /no es un número/);
});

test("normalizar aplana y descarta lo vacío", () => {
    const a = { campo: "a", operador: "=", valor: 1 };
    const b = { campo: "b", operador: "=", valor: 2 };
    assert.deepEqual(normalizar({ y: [{ y: [a] }, { o: [] }, b] }), { y: [a, b] });
    assert.equal(normalizar({ y: [] }), null);
    assert.deepEqual(rangoDePeriodo("ultimos_7_dias", ahora), { desde: "2026-11-29", hasta: "2026-12-05" });
    assert.deepEqual(rangoDePeriodo("mes_pasado", new Date(2026, 0, 15)), { desde: "2025-12-01", hasta: "2025-12-31" });
});

test("agrupar por categoría, etiquetas, booleano, texto, número y fecha", async () => {
    const motor = await crear();
    const resumen = (grupos) => grupos.map((g) => `${g.etiqueta ?? "∅"}:${g.cantidad}`);
    const categoria = motor.agrupar({ campo: "categoria", sumar: ["precio"] });
    assert.deepEqual(resumen(categoria), ["Bebidas:2", "Panificados:1", "∅:1"]);
    assert.equal(categoria[0].totales.precio, 23000.5);
    assert.deepEqual(resumen(motor.agrupar({ campo: "etiquetas" })), ["nuevo:2", "oferta:2", "∅:1"]);
    assert.deepEqual(resumen(motor.agrupar({ campo: "activo" })), ["No:2", "Sí:2"]);
    assert.deepEqual(resumen(motor.agrupar({ campo: "tipo" })), ["Bienes:3", "Servicios:1"]);
    assert.deepEqual(resumen(motor.agrupar({ campo: "precio" })), ["3000:1", "8000.5:1", "15000:1", "∅:1"]);
    assert.deepEqual(resumen(motor.agrupar({ campo: "alta", periodo: "mes" })), ["Octubre de 2026:1", "Noviembre de 2026:1", "Diciembre de 2026:1", "∅:1"]);
    assert.deepEqual(resumen(motor.agrupar({ campo: "alta", periodo: "anio" })), ["2026:3", "∅:1"]);
    // Con condición, y cada grupo trae la condición que lo vuelve a encontrar.
    const bienes = motor.agrupar({ condicion: { campo: "tipo", operador: "=", valor: "bien" }, campo: "categoria" });
    assert.deepEqual(resumen(bienes), ["Bebidas:2", "Panificados:1"]);
    for (const grupo of [...categoria, ...motor.agrupar({ campo: "alta", periodo: "semana" }), ...motor.agrupar({ campo: "nombre" }), ...motor.agrupar({ campo: "activo" })]) {
        assert.equal(motor.consultar({ condicion: grupo.condicion }).total, grupo.cantidad, `grupo ${grupo.etiqueta}`);
    }
});
