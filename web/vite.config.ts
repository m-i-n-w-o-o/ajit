import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/ajit/preview/v3-phase1/" : "/",
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
}));
