<div align="center">

[Español](README.md) · **English**

# tabla-datos

[![tests](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/pruebas.yml/badge.svg)](https://github.com/marcosvallejos2094/tabla-datos/actions/workflows/pruebas.yml) [![license](https://img.shields.io/badge/license-Apache%202.0-0b6e8f)](LICENSE) [![dependencies](https://img.shields.io/badge/dependencies-0-0b6e8f)](package.json)

**A data table for the web, with zero dependencies.**

Faceted search, filters, group by, sorting and totals over thousands of records,
in the browser or against your own server. You drop in one HTML element.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="imagenes/portada_oscuro.png">
  <img src="imagenes/portada_claro.png" alt="The table filtered by «Sin pagar» (unpaid) and grouped by category: the Almacén group is open with its orders and the grand total at the bottom." width="900">
</picture>

</div>

> The API and the default texts are in Spanish (`cargar`, `campos`, `etiqueta`…).
> This page maps each name to its meaning. The full reference is in the [Spanish README](README.md).

## Why

- **Free and open.** Apache 2.0, no paid tier and no data limits.
- **Zero dependencies.** One `<tabla-datos>` element that works the same in plain HTML, React, Vue, Angular, Svelte or Solid.
- **Fast.** Filtering, sorting, totals and grouping run in a WebAssembly core: 200,000 records load in ~330 ms and each search takes 3–17 ms.
- **Search like a business application.** Facets with per-field suggestions, predefined filters, nested rules, and group by with dates by year, quarter, month, week or day.
- **Hands-on columns.** Show or hide, resize and reorder by dragging, also from the keyboard.
- **With or without a server.** With `datos` everything happens in the browser; with `proveedor`, the same UI queries your API using a simple condition format.
- **Fits your design.** Inherits your font, follows your dark mode, picks up Bootstrap variables, and everything is tunable with `--tdat-*`.

## Install

```sh
npm install tabla-datos
```

Or from a CDN: `https://cdn.jsdelivr.net/npm/tabla-datos/dist/tabla_datos.js` and `…/dist/tabla_datos.css`.

## Usage

```html
<link rel="stylesheet" href="tabla-datos/estilos.css">
<tabla-datos seleccionable></tabla-datos>

<script type="module">
    import "tabla-datos";

    const table = document.querySelector("tabla-datos");
    await table.cargar({                       // load
        datos: orders,                         // data
        campos: {                              // fields
            number: { etiqueta: "Number", tipo: "texto" },
            date: { etiqueta: "Date", tipo: "fecha" },
            status: { etiqueta: "Status", tipo: "seleccion", opciones: [["open", "Open"], ["closed", "Closed"]] },
            total: { etiqueta: "Total", tipo: "moneda", decimales: 2, sumar: true },
        },
        filtros: [                             // predefined filters
            { nombre: "open", etiqueta: "Open", condicion: { campo: "status", operador: "en", valor: ["open"] } },
        ],
        orden: [{ campo: "date", descendente: true }], // sort
    });
    table.addEventListener("fila", (e) => open(e.detail.registro)); // row clicked
</script>
```

For English texts in the UI, pass `textos` with your own strings (same keys as `web/idiomas/es.js`).

## Frameworks

<table><tr><td align="center" width="86"><img src="imagenes/frameworks/javascript.svg" width="36" height="36" alt=""><br><sub><b>JavaScript</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/react.svg" width="36" height="36" alt=""><br><sub><b>React</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/nextjs.svg" width="36" height="36" alt=""><br><sub><b>Next.js</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/vue.svg" width="36" height="36" alt=""><br><sub><b>Vue</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/nuxt.svg" width="36" height="36" alt=""><br><sub><b>Nuxt</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/angular.svg" width="36" height="36" alt=""><br><sub><b>Angular</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/svelte.svg" width="36" height="36" alt=""><br><sub><b>Svelte</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/solid.svg" width="36" height="36" alt=""><br><sub><b>Solid</b></sub></td><td align="center" width="86"><img src="imagenes/frameworks/astro.svg" width="36" height="36" alt=""><br><sub><b>Astro</b></sub></td></tr></table>

`<tabla-datos>` is a custom element, so it works anywhere:

- **React / Next.js**: pass data with `ref.current.cargar({ datos, campos })`, listen with
  `addEventListener`; in Next, inside a `"use client"` component.
- **Vue 3 / Nuxt**: `compilerOptions.isCustomElement: (tag) => tag === "tabla-datos"`;
  in Nuxt, import it from a `.client` plugin.
- **Angular**: `schemas: [CUSTOM_ELEMENTS_SCHEMA]` and `(fila)="…"`.
- **Svelte**: `bind:this` and `onfila`. **Solid**: `on:fila`.
- **Astro, Preact, Lit, jQuery, htmx, Alpine.js, Electron, Tauri**: like any HTML element.

Importing the package during server-side rendering is safe: the element is only
registered in the browser. TypeScript types are included (`ElementoTablaDatos`,
`OpcionesCarga`, `DefinicionCampo`, `Condicion`, events and `MotorDatos`).

## Try it online

Each button opens a full project in the browser that installs `tabla-datos` from npm.

| Framework | StackBlitz | Code |
|---|:---:|---|
| **JavaScript** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/javascript?file=src/main.js) | [`javascript/`](ejemplos/editores/javascript) |
| **React** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/react?file=src/App.jsx) | [`react/`](ejemplos/editores/react) |
| **Vue** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/vue?file=src/App.vue) | [`vue/`](ejemplos/editores/vue) |
| **Angular** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/angular?file=src/pedidos.component.ts) | [`angular/`](ejemplos/editores/angular) |
| **Svelte** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/svelte?file=src/App.svelte) | [`svelte/`](ejemplos/editores/svelte) |
| **Solid** | [![StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/marcosvallejos2094/tabla-datos/tree/main/ejemplos/editores/solid?file=src/App.jsx) | [`solid/`](ejemplos/editores/solid) |

## Glossary

| Name | Meaning |
|---|---|
| `cargar(opciones)` | load the table |
| `datos` / `proveedor` | local records / async function that queries your server |
| `campos`, `etiqueta`, `tipo` | fields, label, type |
| `texto`, `numero`, `moneda`, `fecha`, `fechahora`, `booleano`, `seleccion`, `relacion`, `etiquetas` | text, number, money, date, datetime, boolean, selection, relation (`[id, name]`), tags |
| `filtros`, `condicion`, `operador`, `valor` | filters, condition, operator, value |
| `y`, `o`, `no` | and, or, not |
| `orden`, `descendente` | sort, descending |
| `sumar` | sum this column in the footer and in groups |
| `agrupacion`, `periodo` (`anio`, `trimestre`, `mes`, `semana`, `dia`) | group by levels, date period (year, quarter, month, week, day) |
| `opcional`, `oculto` | hidden at start but listed in the columns menu / never a column |
| `estado` | saved state: search, grouping, sort, columns, widths |
| events `fila`, `seleccion`, `cambio` | row clicked, selection changed, query changed |

## Server mode

```js
await table.cargar({
    campos,
    proveedor: async ({ condicion, orden, desde, limite, sumar }) => {
        const r = await fetch("/api/orders/search", { method: "POST", body: JSON.stringify({ condicion, orden, desde, limite, sumar }) });
        return r.json(); // { registros, total, totales? }
    },
    agrupador: async ({ condicion, campo, periodo, sumar }) => [ // optional: enables «Agrupar»
        { valor: 3, etiqueta: "Downtown", cantidad: 120, totales: { total: 4500 } },
    ],
});
```

Conditions arrive as plain JSON: `{ y: [{ campo: "customer", operador: "contiene", valor: "ana" }, …] }`.

## Development

Rust with the `wasm32-unknown-unknown` target and Node 18+.

```sh
npm run construir   # build the core and dist/
npm test            # library tests
cd nucleo && cargo test
npm run ejemplo     # serve the example at http://127.0.0.1:8020/ejemplos/
```

See [CONTRIBUTING.md](CONTRIBUTING.md). English issues and pull requests are welcome.

## License

[Apache 2.0](LICENSE). Redistributions must keep the [NOTICE](NOTICE).
Made by Marcos Vallejos in Paraguay.
