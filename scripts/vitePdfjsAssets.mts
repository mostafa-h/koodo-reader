/**
 * Serves pdf.js's character maps, standard fonts, image decoders and colour
 * profiles from pdfjs-dist at /lib/pdfjs-dist/, and copies them into the
 * build. pdf.js fetches them while showing some PDFs (see src/engine/pdf.ts).
 */
import { cpSync, createReadStream, existsSync, statSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { createRequire } from "node:module";
import type { Plugin } from "vite";

const FOLDERS = ["cmaps", "standard_fonts", "wasm", "iccs"];
const URL_PREFIX = "/lib/pdfjs-dist/";

const pdfjsRoot = () =>
  dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));

export const pdfjsAssets = (): Plugin => {
  let outDir = "build";
  let isBuild = false;
  return {
    name: "pdfjs-assets",
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
      isBuild = config.command === "build";
    },
    configureServer(server) {
      const root = pdfjsRoot();
      server.middlewares.use((req, res, next) => {
        const url = (req.url || "").split("?")[0];
        if (!url.startsWith(URL_PREFIX)) return next();
        const rel = normalize(decodeURIComponent(url.slice(URL_PREFIX.length)));
        const file = join(root, rel);
        if (
          !FOLDERS.includes(rel.split(sep)[0]) ||
          !file.startsWith(root + sep) ||
          !existsSync(file) ||
          !statSync(file).isFile()
        ) {
          return next();
        }
        if (file.endsWith(".wasm"))
          res.setHeader("Content-Type", "application/wasm");
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (!isBuild) return;
      const root = pdfjsRoot();
      for (const folder of FOLDERS) {
        cpSync(join(root, folder), join(outDir, "lib", "pdfjs-dist", folder), {
          recursive: true,
        });
      }
    },
  };
};
