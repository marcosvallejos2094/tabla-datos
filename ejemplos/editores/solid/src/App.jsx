import { createSignal, onMount } from "solid-js";
import "tabla-datos";
import "tabla-datos/estilos.css";
import { campos, datos, filtros } from "./datos.js";

export function App() {
  let tabla;
  const [abierto, setAbierto] = createSignal(null);
  onMount(() => tabla.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] }));

  return (
    <>
      <tabla-datos ref={tabla} seleccionable="" on:fila={(e) => setAbierto(e.detail.registro.numero)} />
      <p>{abierto() ? `Abriste ${abierto()}` : "Tocá un pedido."}</p>
    </>
  );
}
