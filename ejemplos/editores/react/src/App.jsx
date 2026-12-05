import { useEffect, useRef, useState } from "react";
import "tabla-datos";
import "tabla-datos/estilos.css";
import { campos, datos, filtros } from "./datos.js";

export function App() {
  const ref = useRef(null);
  const [abierto, setAbierto] = useState(null);

  useEffect(() => {
    const tabla = ref.current;
    tabla.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] });
    const alTocar = (e) => setAbierto(e.detail.registro.numero);
    tabla.addEventListener("fila", alTocar);
    return () => tabla.removeEventListener("fila", alTocar);
  }, []);

  return (
    <>
      <tabla-datos ref={ref} seleccionable="" />
      <p>{abierto ? `Abriste ${abierto}` : "Tocá un pedido."}</p>
    </>
  );
}
