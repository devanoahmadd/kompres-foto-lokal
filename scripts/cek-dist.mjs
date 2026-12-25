// Pemeriksa statis hasil build: CSP, PWA, ikon, dan tidak ada URL eksternal.
// Pemakaian: npm run build && npm run cek:dist
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CSP_PRODUKSI } from '../vite-plugins/csp.ts';
import { buatHeaders } from '../vite-plugins/headersCloudflare.ts';

const DIST = 'dist';
const masalah = [];

if (!existsSync(DIST)) {
  console.error('Folder dist/ tidak ada. Jalankan npm run build dulu.');
  process.exit(1);
}

// (a) CSP
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const csp = html
  .match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
  ?.replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"');
// CSP harus persis sama dengan kebijakan produksi (tidak boleh dilonggarkan diam-diam).
const urai = (p) =>
  p
    .split(';')
    .map((d) => d.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .sort();
if (!csp) masalah.push('index.html tidak memuat meta CSP');
else if (urai(csp).join('; ') !== urai(CSP_PRODUKSI).join('; '))
  masalah.push(`CSP berbeda dari CSP_PRODUKSI:\n    dist: ${csp}\n    seharusnya: ${CSP_PRODUKSI}`);

// (b) service worker + manifest
// Fallback dekoder JBIG2/JPX pdf.js dimuat lewat import() dari origin sendiri.
for (const f of ['sw.js', 'manifest.webmanifest', 'pdfjs/jbig2_nowasm_fallback.js', 'pdfjs/openjpeg_nowasm_fallback.js']) {
  if (!existsSync(join(DIST, f))) masalah.push(`${f} tidak ada di dist/`);
}
// Versi baru harus langsung aktif (autoUpdate), bukan tertahan di status "waiting".
if (existsSync(join(DIST, 'sw.js'))) {
  const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
  if (!/self\.skipWaiting\(\)/.test(sw)) masalah.push('sw.js tidak memanggil self.skipWaiting()');
  if (!/clientsClaim\(\)/.test(sw)) masalah.push('sw.js tidak memanggil clientsClaim()');
}

// Precache diunduh satu per satu (Workbox), dan offline baru aktif setelah semuanya tersimpan.
// Banyak file kecil = lama siap di jaringan seluler, jadi jumlahnya dibatasi.
const BATAS_FILE_PRECACHE = 60;
if (existsSync(join(DIST, 'sw.js'))) {
  const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
  const tersimpan = new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]));
  if (tersimpan.size > BATAS_FILE_PRECACHE)
    masalah.push(`precache berisi ${tersimpan.size} file (batas ${BATAS_FILE_PRECACHE}): gabungkan potongan kecil`);
  // File di atas maximumFileSizeToCacheInBytes dilewati tanpa galat; tanpanya fitur itu mati saat offline.
  const dirAset = join(DIST, 'assets');
  for (const n of readdirSync(dirAset)) {
    if (/\.(js|mjs|css|woff2)$/.test(n) && !tersimpan.has(`assets/${n}`)) masalah.push(`assets/${n} tidak ikut precache`);
  }
}

// (c) ikon manifest
if (existsSync(join(DIST, 'manifest.webmanifest'))) {
  const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
  if (!manifest.icons?.length) masalah.push('manifest tidak punya ikon');
  for (const ikon of manifest.icons ?? []) {
    if (!existsSync(join(DIST, ikon.src))) masalah.push(`ikon manifest tidak ada: ${ikon.src}`);
  }
}

// (d, e) URL eksternal di file teks
const semuaFile = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? semuaFile(p) : [p];
  });

// Pengecualian (hanya teks, tidak pernah di-request): namespace SVG, tautan pesan galat React,
// tautan dokumentasi di pesan galat Workbox, dan string Producer bawaan pdf-lib (tidak dipakai:
// bungkusPdf memakai updateMetadata: false).
const URL_LUAR = /https?:\/\/(?!www\.w3\.org\/|react\.dev\/errors\/|bit\.ly\/wb-|github\.com\/Hopding\/pdf-lib\))[^\s"'`)<>]+/g;
// Teks di library PDF yang tidak pernah di-request (dicek satu per satu saat M4):
// namespace XML XFA/Adobe di pdf.js, lisensi, tautan dokumentasi di pesan galat JSZip/rolldown,
// contoh URL di validasi tautan pdf.js, dan template `http://${e}` untuk tautan anotasi "www.".
const TEKS_LIBRARY = new Set([
  'http://${e}',
  'http://example.com',
  'https://foo.bar',
  'http://www.apache.org/licenses/LICENSE-2.0',
  'http://stuartk.com/jszip',
  'https://raw.github.com/Stuk/jszip/main/LICENSE.markdown.',
  'https://github.com/nodeca/pako/blob/main/LICENSE',
  'https://stuk.github.io/jszip/documentation/howto/read_zip.html',
  'https://rolldown.rs/in-depth/bundling-cjs#require-external-modules',
]);
const NAMESPACE_XML = /^http:\/\/(www\.xfa\.org\/schema\/|ns\.adobe\.com\/(xdp|xfdf|xmpmeta)\/)/;
const CDN = /fonts\.googleapis|fonts\.gstatic|unpkg\.com|jsdelivr|cdnjs|\bcdn\./;

for (const file of semuaFile(DIST).filter((f) => /\.(html|js|mjs|css|webmanifest)$/.test(f))) {
  const isi = readFileSync(file, 'utf8');
  const nama = relative(DIST, file);
  if (CDN.test(isi)) masalah.push(`${nama}: menyebut CDN/Google Fonts`);
  const url = [...new Set(isi.match(URL_LUAR) ?? [])].filter((u) => !TEKS_LIBRARY.has(u) && !NAMESPACE_XML.test(u));
  if (url.length) masalah.push(`${nama}: URL eksternal → ${url.slice(0, 5).join(', ')}`);
}

// (f) _headers Cloudflare: harus persis hasil buatHeaders() dan tidak ikut precache service worker
if (!existsSync(join(DIST, '_headers'))) masalah.push('_headers tidak ada di dist/');
else if (readFileSync(join(DIST, '_headers'), 'utf8') !== buatHeaders())
  masalah.push('_headers berbeda dari buatHeaders() (CSP_PRODUKSI + pengecualian FILE_SW)');
if (existsSync(join(DIST, 'sw.js')) && /["']_headers["']/.test(readFileSync(join(DIST, 'sw.js'), 'utf8')))
  masalah.push('_headers ikut daftar precache sw.js');

if (masalah.length) {
  console.error(`cek-dist GAGAL (${masalah.length} masalah):\n- ${masalah.join('\n- ')}`);
  process.exit(1);
}
console.log('cek-dist LULUS: CSP, _headers, service worker, manifest, ikon, dan tanpa URL eksternal.');
