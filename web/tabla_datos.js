/**
 * tabla-datos — tabla de registros sin dependencias.
 *
 * Versión por defecto: el núcleo WebAssembly viaja embebido en el JavaScript,
 * así funciona en cualquier proyecto y empaquetador sin configurar nada.
 *
 * @module tabla-datos
 */

import { adelantarCompilacion, definirFuenteDelNucleo } from "./nucleo_wasm.js";
import { compilarEmbebido } from "./nucleo_embebido.js";

export * from "./exportaciones.js";

definirFuenteDelNucleo(compilarEmbebido);
adelantarCompilacion();
