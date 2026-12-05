<script>
  import "tabla-datos";
  import "tabla-datos/estilos.css";
  import { campos, datos, filtros } from "./datos.js";

  let tabla;
  let abierto = $state(null);

  $effect(() => {
    tabla.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] });
  });
</script>

<tabla-datos bind:this={tabla} seleccionable onfila={(e) => (abierto = e.detail.registro.numero)}></tabla-datos>
<p>{abierto ? `Abriste ${abierto}` : "Tocá un pedido."}</p>
