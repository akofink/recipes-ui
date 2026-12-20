import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type ViteDevServer } from "vite";
import { serveGeneratedStatic } from "./scripts/lib/dev-static.cjs";

const root = import.meta.dirname;

function serveGeneratedFiles() {
  return {
    name: "serve-generated-files",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(
        serveGeneratedStatic(resolve(root, "src/generated")),
      );
    },
  };
}

function copyGeneratedFiles() {
  return {
    name: "copy-generated-files",
    closeBundle() {
      const generated = resolve(root, "src/generated");
      const output = resolve(root, "dist");

      if (!existsSync(generated)) {
        throw new Error(
          "Generated files are missing. Run `pnpm run generate` first.",
        );
      }

      cpSync(resolve(generated, "static"), resolve(output, "static"), {
        recursive: true,
      });
      cpSync(
        resolve(generated, "recipes.json"),
        resolve(output, "static/recipes.json"),
      );
      cpSync(resolve(generated, "images"), resolve(output, "static/images"), {
        recursive: true,
        filter: (source) => !source.endsWith(".json"),
      });
    },
  };
}

export default defineConfig({
  base: "/",
  plugins: [react(), serveGeneratedFiles(), copyGeneratedFiles()],
  server: {
    allowedHosts: true,
    host: process.env.HOST || "0.0.0.0",
    port: Number(process.env.PORT) || 3000,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            return "vendors";
          }
        },
      },
    },
  },
});
