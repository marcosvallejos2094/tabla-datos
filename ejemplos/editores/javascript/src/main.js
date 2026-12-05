import "tabla-datos";
import "tabla-datos/estilos.css";
import { campos, datos, filtros } from "./datos.js";

const tabla = document.querySelector("tabla-datos");
await tabla.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] });

tabla.addEventListener("fila", (e) => {
  document.querySelector("#salida").textContent = `Abriste ${e.detail.registro.numero}`;
});
