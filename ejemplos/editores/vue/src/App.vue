<script setup>
import { onMounted, ref } from "vue";
import "tabla-datos";
import "tabla-datos/estilos.css";
import { campos, datos, filtros } from "./datos.js";

const tabla = ref(null);
const abierto = ref(null);

onMounted(() => tabla.value.cargar({ datos, campos, filtros, orden: [{ campo: "fecha", descendente: true }] }));
</script>

<template>
  <tabla-datos ref="tabla" seleccionable @fila="(e) => (abierto = e.detail.registro.numero)" />
  <p>{{ abierto ? `Abriste ${abierto}` : "Tocá un pedido." }}</p>
</template>
