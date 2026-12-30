import { defineConfig } from "vite";
import { createReadStream } from "node:fs";
import { playerExportPlugin } from "../../tools/player-export-bundle.mjs";
import { recoveryWorkerPlugin } from "../../tools/recovery-worker-bundle.mjs";

const sampleArchives = new Map([
  ["field-ribbon", new URL("../../evidence/web-variable-lists/末班交接-证物册.zip", import.meta.url)],
  ["object-investigation", new URL("../../evidence/web-object-investigation/末班交接.zip", import.meta.url)]
]);
sampleArchives.set("route-bookmarks", new URL("../../evidence/web-route-bookmarks/潮汐线索-潮签回跳.zip", import.meta.url));
sampleArchives.set("daily-counter", new URL("../../evidence/web-variable-lists/海岬夜班-可变列表.zip", import.meta.url));

// The player consumes these bytes in memory. Download handlers can intercept .zip requests.
const developmentSamples = {
  name: "serve-playable-samples",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url?.split("?")[0];
      const folder = path?.split("/").pop()?.replace(/\.world$/, "");
      const file = sampleArchives.get(folder);
      if (!file || !path.endsWith(`/samples/${folder}.world`) || req.method !== "GET") return next();
      res.setHeader("Content-Type", "application/octet-stream");
      const stream = createReadStream(file);
      stream.on("error", next);
      res.on("close", () => stream.destroy());
      stream.pipe(res);
    });
  }
};

export default defineConfig({
  plugins: [playerExportPlugin(), recoveryWorkerPlugin(), developmentSamples],
  build: { rollupOptions: { output: {
    assetFileNames: asset => asset.names?.some(name => name === "末班交接.zip" || name === "末班交接-证物册.zip" || name === "潮汐线索-潮签回跳.zip" || name === "海岬夜班-可变列表.zip")
      ? "assets/showcase-[hash].world"
      : "assets/[name]-[hash][extname]"
  } } }
});
