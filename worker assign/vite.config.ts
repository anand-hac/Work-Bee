import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

const isCapacitor =
  process.env["CAPACITOR_BUILD"] === "1" || process.argv.includes("mobile");

export default defineConfig(({ command }) => ({
  server: {
    port: 8080,
  },
  css: {
    transformer: "lightningcss",
  },
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
      "firebase",
      "firebase/app",
      "firebase/auth",
      "firebase/firestore",
      "firebase/storage",
      "@firebase/app",
      "@firebase/auth",
      "@firebase/component",
      "@firebase/firestore",
      "@firebase/firestore-types",
      "@firebase/storage",
    ],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
      ...(isCapacitor
        ? {
            spa: {
              enabled: true,
              prerender: {
                outputPath: "/index.html",
              },
            },
          }
        : {}),
    }),
    ...(!isCapacitor && command === "build"
      ? [nitro({ defaultPreset: "cloudflare-module" })]
      : []),
    viteReact(),
  ],
}));
