import type { Plugin } from 'vite';
import { CSP_PRODUKSI, FILE_SW } from './csp.ts';

/**
 * `no-transform` melarang Cloudflare mengubah halaman, misalnya menyisipkan skrip deteksi bot di
 * domain sendiri. Hanya untuk HTML di "/", karena direktif ini juga mematikan kompresi.
 */
const CACHE_HALAMAN = 'public, max-age=0, must-revalidate, no-transform';

/**
 * Isi file `_headers` Cloudflare: CSP untuk semua path, dilepas (`!`) untuk file service worker
 * karena sw.js perlu fetch untuk precache. Satu-satunya sumber kebijakan adalah CSP_PRODUKSI.
 */
export function buatHeaders(policy: string = CSP_PRODUKSI, kecuali: readonly string[] = FILE_SW): string {
  const lepas = kecuali.map((path) => `${path}\n  ! Content-Security-Policy\n`).join('');
  return `/*\n  Content-Security-Policy: ${policy}\n/\n  Cache-Control: ${CACHE_HALAMAN}\n${lepas}`;
}

/** Menulis `_headers` ke dist saat build agar hosting Cloudflare mengirim CSP yang sama dengan preview. */
export function headersPlugin(): Plugin {
  return {
    name: 'kompres:headers-cloudflare',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: buatHeaders() });
    },
  };
}
