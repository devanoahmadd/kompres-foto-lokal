import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Plugin } from 'vite';

/** Folder di dist tempat fallback JS dekoder JBIG2/JPX pdf.js disalin (dipakai sebagai `wasmUrl`). */
export const FOLDER_PDFJS = 'pdfjs';
export const FILE_FALLBACK = ['jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js'] as const;

const folderWasm = () => path.join(path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json')), 'wasm');

/**
 * pdf.js memuat dekoder JBIG2/JPX lewat `import()` dari `wasmUrl` (kita pakai `useWasm: false`,
 * jadi CSP tidak perlu `'wasm-unsafe-eval'`). Plugin ini menyediakan file itu dari origin sendiri.
 */
export function pdfjsAsetPlugin(): Plugin {
  return {
    name: 'kompres:pdfjs-aset',
    async generateBundle() {
      for (const nama of FILE_FALLBACK) {
        this.emitFile({ type: 'asset', fileName: `${FOLDER_PDFJS}/${nama}`, source: await readFile(path.join(folderWasm(), nama)) });
      }
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const nama = FILE_FALLBACK.find((n) => req.url === `/${FOLDER_PDFJS}/${n}`);
        if (!nama) return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(await readFile(path.join(folderWasm(), nama)));
      });
    },
  };
}
