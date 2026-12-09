import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "rename-admin-html",
      closeBundle() {
        const dir = path.resolve(__dirname, "dist-admin");
        const from = path.join(dir, "index.admin.html");
        const to = path.join(dir, "index.html");
        if (fs.existsSync(from)) fs.renameSync(from, to);
      },
    },
  ],
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  base: "/ps-admin/",
  publicDir: false,
  build: {
    outDir: "dist-admin",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "index.admin.html"),
    },
  },
});
