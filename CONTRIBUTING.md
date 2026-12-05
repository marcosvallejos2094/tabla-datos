# Cómo contribuir

¡Gracias por querer mejorar `tabla-datos`! *(English below.)*

## Formar parte de la comunidad

- **Preguntas, ideas y proyectos**: en [Discussions](https://github.com/marcosvallejos2094/tabla-datos/discussions).
  La hoja de ruta sale de lo que se pide ahí.
- **Tu primera contribución**: las tareas marcadas con
  [`good first issue`](https://github.com/marcosvallejos2094/tabla-datos/labels/good%20first%20issue)
  están pensadas para empezar; las de
  [`help wanted`](https://github.com/marcosvallejos2094/tabla-datos/labels/help%20wanted) son más grandes.
- **Sin programar también se ayuda**: traduciendo los textos de la tabla a otro idioma,
  probando la librería en tu framework y contando cómo te fue, o escribiendo un ejemplo.

## Antes de empezar

- **Errores y pedidos**: abrí un [issue](https://github.com/marcosvallejos2094/tabla-datos/issues/new/choose)
  con el formulario que corresponda. Si podés, sumá un ejemplo mínimo con datos inventados.
- **Cambios grandes**: contalos primero en un issue, así acordamos el enfoque antes del código.
- **Seguridad**: no la reportes en un issue público; mirá [SECURITY.md](SECURITY.md).

## Preparar el entorno

Hace falta Rust con el destino `wasm32-unknown-unknown` y Node 18 o más nuevo.

```sh
rustup target add wasm32-unknown-unknown
npm run construir        # compila el núcleo y arma dist/
npm run probar           # pruebas de la librería (Node)
cd nucleo && cargo test  # pruebas del núcleo (Rust)
npm run ejemplo          # arma y sirve el ejemplo en http://127.0.0.1:8020/ejemplos/
```

## Reglas del proyecto

- **Sin dependencias** en tiempo de ejecución: ni en el paquete ni en el núcleo.
- **Nombres en español** (sin tildes en los identificadores: `anioActual`), comentarios
  en español que expliquen el porqué. Las palabras clave del lenguaje quedan en inglés.
- **Nada se rompe sin avisar**: lo nuevo es opcional y el formato de las condiciones
  (`{ campo, operador, valor }`, `{ y }`, `{ o }`, `{ no }`) no cambia.
- **Una responsabilidad por archivo**, de unas 100 a 400 líneas.
- **Tema claro y oscuro**: todo cambio visual se mira en los dos.
- **Commits convencionales** con el cuerpo en español: `feat: …`, `fix: …`, `docs: …`.
- Todo pull request pasa las pruebas automáticas antes de unirse.

## Traducciones

Los textos de la tabla están en `web/idiomas/`. Para sumar un idioma, copiá
`es.js` y traducí los valores sin tocar las claves ni los marcadores `{campo}`.

---

## Contributing (English)

Thanks for helping! Join the conversation in [Discussions](https://github.com/marcosvallejos2094/tabla-datos/discussions) and look for
`good first issue` tasks to get started. Open an [issue](https://github.com/marcosvallejos2094/tabla-datos/issues/new/choose)
for bugs and requests (a minimal example helps), discuss big changes first, and report
security issues privately as described in [SECURITY.md](SECURITY.md).

Setup: Rust with the `wasm32-unknown-unknown` target and Node 18+. Then
`npm run construir`, `npm run probar` and `cd nucleo && cargo test`.

Project rules: no runtime dependencies; the code uses Spanish identifiers and comments;
new behavior is opt-in and the condition format stays stable; conventional commits.
English issues and pull requests are welcome.
