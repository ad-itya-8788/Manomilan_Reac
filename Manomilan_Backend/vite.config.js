import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/build/",
  publicDir: false,
  build: {
    outDir: "public/build",
    manifest: "manifest.json",
    rolldownOptions: { input: "resources/js/manomilan/inertia.jsx" },
  },
});
