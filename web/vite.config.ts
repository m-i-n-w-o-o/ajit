import { readdirSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  define: { AVAILABLE_MODELS: JSON.stringify(readdirSync("public/assets")) },
  base: mode === "ios" || mode === "android" ? "./" : mode === "production" ? "/ajit/preview/v3-phase1/" : "/",
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
}));

