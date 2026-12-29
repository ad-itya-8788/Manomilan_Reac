import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Resolve lazy registration assets from the actual deployment directory.
  base: "./",
  publicDir: false,
  build: {
    outDir: "public/build",
    manifest: "manifest.json",
    rolldownOptions: { input: "resources/js/manomilan/inertia.jsx" },
  },
});
