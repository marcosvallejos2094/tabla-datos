import { svelte } from "@sveltejs/vite-plugin-svelte";

export default {
  plugins: [svelte()],
  // Escucha fuera de localhost para que CodeSandbox y StackBlitz lleguen al servidor.
  server: { host: true, allowedHosts: [".csb.app"] },
};
