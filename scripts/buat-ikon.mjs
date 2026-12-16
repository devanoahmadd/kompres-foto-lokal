// Render ikon PWA (PNG) dari public/icon.svg memakai Chromium Playwright.
// Dijalankan sekali saat ikon berubah: node scripts/buat-ikon.mjs — hasilnya di-commit.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('public/icon.svg', 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

// Maskable: latar penuh tanpa sudut membulat, isi diperkecil ke zona aman 80%.
const halaman = (ukuran, maskable) => `
  <html><body style="margin:0;background:${maskable ? '#191918' : 'transparent'}">
  <div style="width:${ukuran}px;height:${ukuran}px;display:grid;place-items:center">
    <img src="${dataUrl}" style="width:${maskable ? 80 : 100}%;height:${maskable ? 80 : 100}%">
  </div></body></html>`;

const target = [
  { file: 'public/pwa-192.png', ukuran: 192, maskable: false },
  { file: 'public/pwa-512.png', ukuran: 512, maskable: false },
  { file: 'public/maskable-512.png', ukuran: 512, maskable: true },
  { file: 'public/apple-touch-icon.png', ukuran: 180, maskable: true },
];

const browser = await chromium.launch();
for (const { file, ukuran, maskable } of target) {
  const page = await browser.newPage({ viewport: { width: ukuran, height: ukuran } });
  await page.setContent(halaman(ukuran, maskable));
  await page.screenshot({ path: file, omitBackground: !maskable });
  await page.close();
  console.log(`dibuat ${file}`);
}
await browser.close();
