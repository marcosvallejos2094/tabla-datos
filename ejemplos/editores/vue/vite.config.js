import vue from "@vitejs/plugin-vue";

export default {
  // Que Vue no intente resolver <tabla-datos> como un componente propio.
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === "tabla-datos" } } })],
  // Escucha fuera de localhost para que CodeSandbox y StackBlitz lleguen al servidor.
  server: { host: true, allowedHosts: [".csb.app"] },
};
