/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { cspHeaderPlugin, cspPlugin } from './vite-plugins/csp.ts';
import { headersPlugin } from './vite-plugins/headersCloudflare.ts';
import { pdfjsAsetPlugin } from './vite-plugins/pdfjsAset.ts';

export default defineConfig({
  // CMap dan font Type1 pdf.js dibundel sebagai aset (lihat src/lib/pdfSumber.ts).
  assetsInclude: ['**/*.bcmap', '**/*.pfb'],
  // pdf.worker.ts membuat worker pdf.js bersarang; keduanya modul ES.
  worker: { format: 'es' },
  plugins: [
    react(),
    cspPlugin(),
    cspHeaderPlugin(),
    headersPlugin(),
    pdfjsAsetPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      manifest: {
        name: 'Kompres Foto Lokal',
        short_name: 'Kompres',
        description: 'Kompres, ubah ukuran, dan konversi foto atau PDF di perangkat, tanpa upload.',
        lang: 'id',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        background_color: '#EDEDEA',
        theme_color: '#191918',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,webmanifest}'],
        // Worker pdf.js sekitar 1,3 MB; fallback JPX sekitar 340 KB.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // injectRegister 'script' tidak mengaktifkan ini otomatis; tanpanya versi baru tertahan "waiting".
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    environment: 'node',
  },
});
