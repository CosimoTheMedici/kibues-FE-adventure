import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Reads VITE_API_TARGET from .env (or the shell). Falls back to a local API.
  const env = loadEnv(mode, process.cwd(), "");
  const api = process.env.VITE_API_TARGET || env.VITE_API_TARGET || "http://127.0.0.1:4000";
  return {
    plugins: [react()],
    server: { port: 5173, proxy: { "/api": { target: api, changeOrigin: true, secure: true }, "/_blob": { target: api, changeOrigin: true, secure: true } } },
    build: { chunkSizeWarningLimit: 1500 },
  };
});
