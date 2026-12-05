/**
 * Lo común a las dos versiones de la librería (por defecto y ligera): el motor,
 * las condiciones y, en el navegador, el elemento <tabla-datos>.
 */

export { MotorDatos, coladorPara } from "./motor/motor.js";
export { compilar, normalizar, esRegla } from "./motor/condiciones.js";
export { OPERADORES, TIPOS } from "./motor/tipos.js";
export { PERIODOS, rangoDePeriodo } from "./motor/fechas.js";
export { Consulta } from "./motor/consulta.js";
export { ElementoTablaDatos } from "./componente/elemento.js";
export { personalizarIconos, ICONOS } from "./componente/utilidades.js";
export { agregarIdioma, idiomasDisponibles, textosPara } from "./idiomas.js";
