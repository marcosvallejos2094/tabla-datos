<div align="center">

**Español** · [English](README.en.md)

# tabla-datos

[![pruebas](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/pruebas.yml/badge.svg)](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/pruebas.yml) [![licencia](https://img.shields.io/badge/licencia-Apache%202.0-0b6e8f)](LICENSE) [![ejemplos](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/editores.yml/badge.svg)](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/editores.yml) [![dependencias](https://img.shields.io/badge/dependencias-0-0b6e8f)](package.json)

**Tabla de registros para la web, sin dependencias.**

Buscá con facetas, filtrá, agrupá, ordená y sumá miles de registros en el navegador,
o contra tu servidor. Vos ponés un elemento HTML.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="imagenes/portada_oscuro.png">
  <img src="imagenes/portada_claro.png" alt="La tabla con el filtro «Sin pagar» y agrupada por categoría: el grupo Almacén abierto con sus pedidos y el total al pie." width="900">
</picture>

</div>

## Por qué

- **Gratis y abierta.** Apache 2.0, sin versión paga y sin límite de datos.
- **Cero dependencias.** Un elemento `<tabla-datos>` que anda igual en HTML plano, React, Vue, Angular, Svelte o Solid.
- **Rápida.** El filtrado, el orden, los totales y los grupos corren en un núcleo WebAssembly: 200 000 registros se cargan en ~330 ms y cada búsqueda tarda entre 3 y 17 ms.
- **Búsqueda como en un sistema de gestión.** Facetas con sugerencias por campo, filtros predefinidos, reglas anidadas y «Agrupar por» con fechas por año, trimestre, mes, semana o día.
- **Columnas a mano.** Mostrar u ocultar, cambiar el ancho y mover arrastrando, también con teclado.
- **Con tu servidor o sin él.** Con `datos` todo pasa en el navegador; con `proveedor`, la misma interfaz consulta tu API con un formato de condiciones simple.
- **Se integra con tu diseño.** Hereda la fuente, sigue tu modo oscuro, toma las variables de Bootstrap y todo se ajusta con `--tdat-*`.

## Instalación

```sh
npm install tabla-datos
```

O sin instalar, desde un CDN: `https://cdn.jsdelivr.net/npm/tabla-datos/dist/tabla_datos.js`
y `…/dist/tabla_datos.css`.

## Uso

```html
<link rel="stylesheet" href="tabla-datos/estilos.css">
<tabla-datos seleccionable></tabla-datos>

<script type="module">
    import "tabla-datos";

    const tabla = document.querySelector("tabla-datos");
    await tabla.cargar({
        datos: pedidos,
        campos: {
            numero: { etiqueta: "Número", tipo: "texto" },
            fecha: { etiqueta: "Fecha", tipo: "fecha" },
            cliente: { etiqueta: "Cliente", tipo: "relacion" },
            estado: { etiqueta: "Estado", tipo: "seleccion", opciones: [["abierto", "Abierto"], ["cerrado", "Cerrado"]] },
            total: { etiqueta: "Total", tipo: "moneda", decimales: 0, sumar: true },
            nota: { etiqueta: "Nota", tipo: "texto", opcional: true },
        },
        filtros: [
            { nombre: "abiertos", etiqueta: "Abiertos", grupo: "estado", condicion: { campo: "estado", operador: "en", valor: ["abierto"] } },
            { nombre: "este_mes", etiqueta: "Este mes", condicion: { campo: "fecha", operador: "en_periodo", valor: "mes_en_curso" } },
        ],
        orden: [{ campo: "fecha", descendente: true }],
    });
    tabla.addEventListener("fila", (e) => abrir(e.detail.registro));
</script>
```

`npm run ejemplo` construye y sirve el ejemplo en `http://127.0.0.1:8020/ejemplos/`.

## Frameworks

<table><tr><td align="center" width="86"><img src="imagenes/frameworks/javascript.svg" width="36" height="36" alt=""><br><sub><b>JavaScript</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/react.svg" width="36" height="36" alt=""><br><sub><b>React</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/nextjs.svg" width="36" height="36" alt=""><br><sub><b>Next.js</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/vue.svg" width="36" height="36" alt=""><br><sub><b>Vue</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/nuxt.svg" width="36" height="36" alt=""><br><sub><b>Nuxt</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/angular.svg" width="36" height="36" alt=""><br><sub><b>Angular</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/svelte.svg" width="36" height="36" alt=""><br><sub><b>Svelte</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/solid.svg" width="36" height="36" alt=""><br><sub><b>Solid</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/astro.svg" width="36" height="36" alt=""><br><sub><b>Astro</b></sub></td></tr></table>

Es un elemento HTML propio (`<tabla-datos>`), así que funciona en cualquier proyecto:

- **React / Next.js**: los datos van con `ref.current.cargar({ datos, campos })` y los
  eventos con `addEventListener`; en Next, dentro de un componente `"use client"`.
- **Vue 3 / Nuxt**: `compilerOptions.isCustomElement: (tag) => tag === "tabla-datos"`;
  en Nuxt, además, importarla desde un plugin `.client`.
- **Angular**: `schemas: [CUSTOM_ELEMENTS_SCHEMA]` en el componente y `(fila)="…"`.
- **Svelte**: directo, con `bind:this` y `onfila`. **Solid**: directo, con `on:fila`.
- **Astro, Preact, Lit, jQuery, htmx, Alpine.js, Electron y Tauri**: como cualquier elemento HTML.

Con renderizado en el servidor el paquete se importa sin errores: el elemento se
registra solo en el navegador.

### TypeScript

El paquete trae sus tipos: opciones de `cargar()`, campos, condiciones, eventos
(`fila`, `seleccion`, `cambio`) y `MotorDatos`. `document.querySelector("tabla-datos")`
ya devuelve `ElementoTablaDatos`. Si los campos están en un `.js`, anotalos para que
`tipo` y `operador` no se lean como texto suelto:

```js
/** @type {Record<string, import("tabla-datos").DefinicionCampo>} */
export const campos = { total: { etiqueta: "Total", tipo: "moneda", sumar: true } };
```

## Probala en línea

Sin instalar nada: cada botón abre un proyecto completo en el navegador, que instala
`tabla-datos` desde npm y muestra 500 pedidos de ejemplo. Se puede editar, correr y
guardar una copia propia. El código está en [`ejemplos/editores/`](ejemplos/editores).

| Framework | StackBlitz | Código |
|---|:---:|---|
| **JavaScript** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/javascript?file=src/main.js) | [`javascript/`](ejemplos/editores/javascript) |
| **React** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/react?file=src/App.jsx) | [`react/`](ejemplos/editores/react) |
| **Vue** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/vue?file=src/App.vue) | [`vue/`](ejemplos/editores/vue) |
| **Angular** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/angular?file=src/pedidos.component.ts) | [`angular/`](ejemplos/editores/angular) |
| **Svelte** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/svelte?file=src/App.svelte) | [`svelte/`](ejemplos/editores/svelte) |
| **Solid** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/solid?file=src/App.jsx) | [`solid/`](ejemplos/editores/solid) |

## Campos

| tipo | valor en los datos | operadores |
|---|---|---|
| `texto` | texto | contiene, no_contiene, =, !=, empieza, con_valor, sin_valor |
| `numero`, `moneda` | número o `{ decimal: "12.50" }` | =, !=, <, >, entre, con_valor, sin_valor (y <=, >= en condiciones escritas a mano) |
| `fecha` | `AAAA-MM-DD` | en_periodo, =, <, >, entre, con_valor, sin_valor |
| `fechahora` | ISO o milisegundos | igual que fecha (por día local) |
| `booleano` | `true` / `false` | es_verdadero, es_falso |
| `seleccion` | clave de `opciones` | en, no_en, con_valor, sin_valor |
| `relacion` | `[id, nombre]` o `{ id, nombre }` | en, no_en, contiene, no_contiene, con_valor, sin_valor |
| `etiquetas` | lista de `{ id, nombre }` | en, no_en, con_valor, sin_valor |

Opciones de cada campo: `etiqueta`, `opciones` (selección), `decimales`,
`moneda` (código ISO), `sumar` (total al pie), `opcional` (empieza oculta; se
muestra desde el menú de columnas), `oculto` (nunca es columna), `buscable: false`, `ordenable: false`,
`buscarOpciones(texto, limite)` (valores de una relación en modo servidor, solo para ese campo; la de `cargar` recibe además el campo),
`agrupable: false` (no aparece en «Agrupar»).

`false` y `""` cuentan como vacíos (salvo en booleanos).

## Búsqueda

- Lo que se escribe en el buscador propone una línea por campo. Las relaciones,
  selecciones, etiquetas y booleanos se despliegan con → para elegir un valor.
- Cada campo buscado es una faceta; dos valores del mismo campo se unen con
  **o**, y facetas distintas con **y**.
- Los filtros con el mismo `grupo` también se unen con **o**.
- «Agregar regla personalizada…» abre el editor: reglas campo · operador · valor,
  «todas» o «alguna», y grupos de un nivel. Con «todas», cada regla queda como
  faceta aparte. Tocar una faceta la abre en el editor.
- Borrar con la caja vacía quita la última faceta.

## Columnas

El botón de la derecha del encabezado abre la lista de columnas: «Visibles»
(en el orden de la tabla) y «Ocultas». Cualquier columna se puede ocultar,
siempre queda al menos una; «Columnas por defecto» vuelve a las del inicio.

- **Ancho:** arrastrar el borde derecho de un encabezado. Doble clic en el borde
  lo ajusta al contenido. Al primer cambio, las demás columnas quedan con el
  ancho que tenían y el texto largo se corta con «…». «Ancho automático», en el
  menú de columnas, vuelve al reparto automático.
- **Orden de columnas:** arrastrar el encabezado hacia un costado (un clic sin
  arrastrar sigue ordenando por esa columna). Escape cancela.
- **Teclado**, sobre el encabezado: Alt+←/→ mueve la columna, Alt+Mayús+←/→
  la angosta o ensancha 16 px.
- Anchos y orden de columnas viajan en `tabla.estado` (`columnas`, `anchos`).

## Condiciones

El mismo formato sale en el evento `cambio`, en `tabla.condicion` y llega al
proveedor:

```js
{ y: [
    { campo: "cliente", operador: "contiene", valor: "ana" },
    { o: [
        { campo: "total", operador: "entre", valor: [1000, 5000] },
        { campo: "fecha", operador: "en_periodo", valor: "mes_pasado" },
    ] },
] }
```

`{ no: condicion }` niega. Las reglas con valores elegidos de una lista pueden
traer `etiquetas` (los nombres que se ven): sirven solo para mostrarlas.
Períodos: `hoy`, `ultimos_7_dias`, `ultimos_30_dias`, `mes_en_curso`,
`mes_pasado`, `anio_en_curso`, `ultimos_12_meses`, o `{ desde, hasta }`.

## Agrupar

El botón «Agrupar», al lado de «Filtros», arma niveles anidados: cada campo
elegido es un nivel nuevo, en el orden en que se eligió. Las fechas se agrupan
por año, trimestre, mes, semana (ISO) o día; «Agrupar por otro campo…» suma
cualquier campo que no esté en la lista (textos sin distinguir mayúsculas ni
tildes, números por valor exacto).

- Cada grupo muestra su cantidad y los totales de las columnas que se suman.
  Clic, Enter o espacio lo abre o lo cierra. El vacío va al final («Ninguno»).
- La agrupación aparece como faceta en el buscador («Categoría › Fecha: mes»).
  Clic en ella abre el menú; la × o Retroceso con la caja vacía la quita.
- Agrupar no filtra: la condición es la misma. Ordenar por el campo agrupado
  invierte el orden de los grupos.
- Se ven 100 grupos por nivel y 80 registros por grupo; el resto, con «Ver más».

Opciones de `cargar`: `agrupaciones` (campos que ofrece el menú; por defecto
selecciones, relaciones, etiquetas, booleanos y fechas) y `agrupacion`
(`[{ campo, periodo? }]`, la inicial). Queda guardada en `estado.agrupacion`.

Sin interfaz: `motor.agrupar({ condicion, campo, periodo, sumar })` devuelve
`[{ clave, etiqueta, cantidad, totales, condicion }]`; la `condicion` de cada
grupo es la que vuelve a encontrar sus registros.

## Modo servidor

```js
await tabla.cargar({
    campos,
    proveedor: async ({ condicion, orden, desde, limite, sumar }) => {
        const r = await fetch("/api/pedidos/buscar", { method: "POST", body: JSON.stringify({ condicion, orden, desde, limite, sumar }) });
        return r.json(); // { registros, total, totales? }
    },
    buscarOpciones: async (campo, texto, limite) => [{ valor: 3, etiqueta: "Centro" }],
    // Opcional: sin él no se ofrece «Agrupar».
    agrupador: async ({ condicion, campo, periodo, sumar }) => [
        { valor: 3, etiqueta: "Centro", cantidad: 120, totales: { total: 4500000 } },
        { valor: null, etiqueta: null, cantidad: 4 }, // vacío
    ],
});
```

Cada grupo puede traer su propia `condicion`; si no, se arma con `valor`
(`en`, `sin_valor` o `es_verdadero`/`es_falso`). Para fechas conviene que el
servidor la mande con `en_periodo` y el rango del período.

En este modo, «Seleccionar los N» le pide al servidor hasta 10 000 registros.

## API

- `cargar(opciones)`: `campos`, `datos` o `proveedor`, `buscarOpciones`, `agrupador`,
  `agrupaciones`, `agrupacion`,
  `columnas`, `opcionales`, `filtros`, `orden`, `sumar`, `limite` (80),
  `clave` (`"id"`), `seleccionable`, `idioma`, `textos`, `estado`.
- `recargar()`, `condicion`, `estado` (lectura y escritura: búsqueda, agrupación,
  orden, columnas y anchos), `seleccion` (claves), `resultado`.
- Eventos: `fila` (`{ registro, clave }`), `seleccion` (`{ claves }`),
  `cambio` (`{ condicion, orden, desde, limite, estado }`).
- Sin interfaz: `MotorDatos.crear({ datos, campos })` y `motor.consultar(...)`
  sirven también en Node.

## Estilos

Atributos `tema` (`auto`, `claro`, `oscuro`, `heredar`), `densidad`
(`compacta`, `normal`, `amplia`), `aspecto` (`plano`: buscador y botones de la
barra sin borde, como los botones sutiles de Fluent o Material), `idioma`, `limite` (registros por página) y
`seleccionable` (casillas para marcar filas). Todo se ajusta con variables `--tdat-*`
(colores, radios, espacio, alto de fila); con Bootstrap en la página toma sus
colores. `estilos.capa.css` trae lo mismo dentro de `@layer tabla-datos`.

Las filas llevan solo líneas horizontales apagadas y una zebra casi
imperceptible (sin agrupar). Se ajustan con `--tdat-borde-tabla`,
`--tdat-borde-encabezado` (bajo los títulos y sobre el total), `--tdat-zebra`
y `--tdat-fila-hover`; para quitar la zebra: `--tdat-zebra: transparent`.

## Versiones

- `tabla-datos`: el WASM viaja embebido (funciona con cualquier empaquetador y en Node).
- `tabla-datos/ligera`: el WASM va aparte (`tabla_datos.wasm`), más liviano.

## Desarrollo

Requiere Rust con el destino `wasm32-unknown-unknown` y Node 18 o más nuevo.

```sh
npm run construir   # compila el núcleo y arma dist/
npm test            # pruebas del motor y del modelo de búsqueda
cd nucleo && cargo test
```

Contribuciones: [CONTRIBUTING.md](CONTRIBUTING.md) · Seguridad: [SECURITY.md](SECURITY.md) · Cambios: [CHANGELOG.md](CHANGELOG.md)

## Licencia

[Apache 2.0](LICENSE). Quien la redistribuya debe conservar el aviso de [NOTICE](NOTICE).
Hecha por Marcos Vallejos. Programada en Paraguay.
