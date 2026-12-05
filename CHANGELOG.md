# Cambios

Todas las versiones de `tabla-datos`. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones,
[SemVer](https://semver.org/lang/es/).

## [0.3.0] - 2026-12-05

### Agregado

- Atributo `aspecto="plano"`: buscador y botones de la barra sin borde. El
  buscador lleva un fondo apenas distinto y los botones son transparentes hasta
  pasar el mouse; el foco sigue marcado con el color de acento.

## [0.2.0] - 2026-12-05

### Agregado

- Tipos de TypeScript (`tabla_datos.d.ts`, también para `tabla-datos/ligera`):
  opciones, campos, condiciones, eventos y `MotorDatos`; `<tabla-datos>` queda
  registrado en `HTMLElementTagNameMap`.
- Ejemplos listos para StackBlitz y CodeSandbox en JavaScript, React, Vue,
  Angular, Svelte y Solid (`ejemplos/editores/`), compilados en cada cambio.
- Pruebas que comparan los tipos con lo que exporta la librería y que revisan
  `sideEffects` y los puntos de entrada del paquete.

## [0.1.0] - 2026-12-05

Primera versión pública.

### Agregado

- Elemento `<tabla-datos>` sin dependencias, con núcleo WebAssembly (filtrado,
  orden, totales y agrupación) y la versión `tabla-datos/ligera` con el `.wasm` aparte.
- Buscador con facetas: sugerencias por campo, «o» dentro de un campo, «y» entre
  campos, Retroceso quita la última faceta.
- Menú «Filtros» con filtros predefinidos por grupo y editor de reglas anidadas
  (todas / alguna) con validación.
- «Agrupar por» con niveles anidados; fechas por año, trimestre, mes, semana o día;
  filas de grupo con cantidad y totales, «ver más» por grupo.
- Columnas: mostrar u ocultar cualquiera, cambiar el ancho (borde, doble clic,
  teclado) y moverlas arrastrando el encabezado o con Alt+flechas.
- Orden por varias columnas, paginado, totales al pie, selección de filas y de todo
  el resultado.
- Modo servidor: `proveedor`, `buscarOpciones` y `agrupador` para trabajar contra
  una API propia con el mismo formato de condiciones.
- Estado guardable (`estado`): búsqueda, agrupación, orden, columnas y anchos.
- Estilos integrables: variables `--tdat-*`, Bootstrap, tema claro, oscuro y
  heredado, densidad, `@layer`, movimiento reducido y alto contraste.
