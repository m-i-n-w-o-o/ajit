import { readdirSync,readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig } from "vite";

// Stable across CI, Capacitor and Pages builds of the same sources.
const hash=createHash("sha256");
for(const file of ["index.html","package-lock.json","vite.config.ts",...readdirSync("src").sort().map(f=>"src/"+f)])
  hash.update(readFileSync(file));
const release={
  bundle:hash.digest("hex").slice(0,10),version:"1.0",
  minimumBuild:{ios:"1",android:"1"},
  notes:"클레이 화면과 소리 설정, 자유 높이 건축, 채널별 이어하기가 추가됐어요."
};

export default defineConfig(({ mode }) => ({
  build:{rollupOptions:{input:["index.html","item-manager.html"]}},
  define: { AVAILABLE_MODELS: JSON.stringify(readdirSync("public/assets")), AJIT_RELEASE:JSON.stringify(release) },
  plugins:[{name:"ajit-version",generateBundle(){
    this.emitFile({type:"asset",fileName:"version.json",source:JSON.stringify(release)});
  }}],
  base: mode === "ios" || mode === "android" ? "./" : mode === "production" ? "/ajit/preview/v3-phase1/" : "/",
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" },
}));
