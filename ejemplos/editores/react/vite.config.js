import react from "@vitejs/plugin-react";

export default {
  plugins: [react()],
  // Escucha fuera de localhost para que CodeSandbox y StackBlitz lleguen al servidor.
  server: { host: true, allowedHosts: [".csb.app"] },
};
