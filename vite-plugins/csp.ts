import type { Plugin } from 'vite';

/** Kebijakan CSP produksi. connect-src 'none' = halaman tidak bisa melakukan request jaringan. */
export const CSP_PRODUKSI = [
  "default-src 'self'",
  "connect-src 'none'",
  "img-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  // frame-ancestors tidak dipakai: browser mengabaikannya bila CSP dikirim lewat <meta>.
].join('; ');

/** File service worker: dikecualikan dari header CSP karena SW perlu fetch untuk precache. */
export const FILE_SW = ['/sw.js', '/registerSW.js'];

/**
 * Mengirim CSP sebagai header HTTP di `vite preview` untuk setiap respons kecuali service worker.
 * Perlu karena worker yang dimuat dari URL memakai CSP dari header responsnya, bukan dari <meta>
 * dokumen. sw.js dikecualikan: dengan connect-src 'none' ia tidak bisa mengisi precache.
 * Hosting produksi wajib meniru aturan ini (lihat vite-plugins/headersCloudflare.ts).
 */
export function cspHeaderPlugin(policy: string = CSP_PRODUKSI): Plugin {
  return {
    name: 'kompres:csp-header',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '/').split('?')[0] ?? '/';
        if (!FILE_SW.includes(path)) res.setHeader('Content-Security-Policy', policy);
        next();
      });
    },
  };
}

/**
 * Menyisipkan meta CSP ke index.html hanya saat build.
 * Dev server tidak diberi CSP karena HMR Vite memakai WebSocket.
 */
export function cspPlugin(policy: string = CSP_PRODUKSI): Plugin {
  return {
    name: 'kompres:csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ],
    },
  };
}
