import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// base "./" makes the build work under any GitHub Pages path (https://<you>.github.io/<repo>/).
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1200 },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
