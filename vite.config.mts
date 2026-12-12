import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // backend CORS only allows localhost:3000, so fail instead of picking another port
    port: 3000,
    strictPort: true,
    open: true,
  },
  build: {
    outDir: "build",
    assetsDir: "static",
  },
});
