import solid from "vite-plugin-solid";

export default {
  plugins: [solid()],
  // Escucha fuera de localhost para que CodeSandbox y StackBlitz lleguen al servidor.
  server: { host: true, allowedHosts: [".csb.app"] },
};
