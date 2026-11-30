import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const env = loadEnv(process.env.NODE_ENV ?? "", process.cwd(), "VITE_");
const backendTarget = env.VITE_API_PROXY_TARGET ?? "http://127.0.0.1:1337";
const proxy = {
  "/api": backendTarget,
  "/admin": backendTarget,
  "/uploads": backendTarget,
  "/health": backendTarget,
  "/ready": backendTarget,
  "/docs": backendTarget,
  "/openapi.json": backendTarget,
  "/graphql": backendTarget,
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy,
  },
  preview: {
    proxy,
  },
});
