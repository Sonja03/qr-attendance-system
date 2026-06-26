import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    target: ["es2017", "safari13"],
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    allowedHosts: "all",
  },
});