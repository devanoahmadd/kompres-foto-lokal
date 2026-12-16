// Pemeriksa situs yang sudah ter-deploy (versi pratinjau atau URL utama Cloudflare).
// Pemakaian: npm run build && npm run cek:situs -- https://<host>
// Memastikan hosting menyajikan dist/ apa adanya: HTML tanpa suntikan, header CSP pada halaman dan
// worker, sw.js sebagai JavaScript tanpa CSP (bukan index.html dari fallback SPA), dan isi
// _headers tidak bocor sebagai aset (404 atau fallback index.html sama-sama wajar).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CSP_PRODUKSI } from '../vite-plugins/csp.ts';

const DIST = 'dist';

// Dinormalisasi sama seperti cek-dist: direktif dipotong, spasi dirapikan, lalu diurutkan.
const urai = (p) =>
  p
    .split(';')
    .map((d) => d.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .sort()
    .join('; ');
const cspSama = (csp) => csp !== null && urai(csp) === urai(CSP_PRODUKSI);

/**
 * Menilai hasil pengambilan situs. Fungsi murni agar bisa dites tanpa jaringan.
 * @param {{ htmlSitus: string; htmlDist: string; cspIndex: string | null; cspWorker: string | null;
 *   cspSw: string | null; tipeSw: string | null; isiHeadersSitus: string | null; isiHeadersDist: string }} r
 * @returns {string[]} daftar masalah; kosong = lulus
 */
export function nilaiCekSitus(r) {
  const masalah = [];
  if (r.htmlSitus !== r.htmlDist)
    masalah.push('HTML di situs berbeda dari dist/index.html (ada suntikan skrip/analitik dari hosting?)');
  if (!cspSama(r.cspIndex))
    masalah.push(`header CSP halaman index tidak sama dengan CSP_PRODUKSI (didapat: ${r.cspIndex ?? 'tidak ada'})`);
  if (!cspSama(r.cspWorker))
    masalah.push(`header CSP file worker tidak sama dengan CSP_PRODUKSI (didapat: ${r.cspWorker ?? 'tidak ada'})`);
  if (r.cspSw !== null) masalah.push(`sw.js tidak boleh punya header CSP (didapat: ${r.cspSw})`);
  if (!r.tipeSw?.includes('javascript'))
    masalah.push(`sw.js tidak tersaji sebagai JavaScript (Content-Type: ${r.tipeSw ?? 'tidak ada'}; fallback SPA?)`);
  // Cloudflare tidak mengunggah _headers sebagai aset; dengan fallback SPA path ini dijawab
  // index.html (200). Yang tidak boleh: isi file konfigurasi itu sendiri ikut tersaji.
  if (r.isiHeadersSitus !== null && r.isiHeadersSitus.trim() === r.isiHeadersDist.trim())
    masalah.push('/_headers menyajikan isi dist/_headers (file konfigurasi bocor sebagai aset)');
  return masalah;
}

/** Nama satu file worker di dist/assets (urutan abjad, yang pertama). */
function fileWorker() {
  const dir = join(DIST, 'assets');
  const nama = readdirSync(dir)
    .filter((n) => n.includes('worker') && /\.m?js$/.test(n))
    .sort()[0];
  if (!nama) throw new Error('Tidak ada file worker di dist/assets.');
  return nama;
}

const ambil = (url) => fetch(url, { redirect: 'follow' });

async function jalankan(dasar) {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error('Folder dist/ tidak ada. Jalankan npm run build dulu.');
    process.exit(1);
  }
  const base = dasar.replace(/\/+$/, '');
  const worker = fileWorker();

  const index = await ambil(`${base}/`);
  const resWorker = await ambil(`${base}/assets/${worker}`);
  const sw = await ambil(`${base}/sw.js`);
  const headers = await ambil(`${base}/_headers`);

  const masalah = nilaiCekSitus({
    htmlSitus: await index.text(),
    htmlDist: readFileSync(join(DIST, 'index.html'), 'utf8'),
    cspIndex: index.headers.get('content-security-policy'),
    cspWorker: resWorker.headers.get('content-security-policy'),
    cspSw: sw.headers.get('content-security-policy'),
    tipeSw: sw.headers.get('content-type'),
    isiHeadersSitus: headers.ok ? await headers.text() : null,
    isiHeadersDist: readFileSync(join(DIST, '_headers'), 'utf8'),
  });
  // Fallback SPA menjawab path yang hilang dengan index.html (200 + CSP), jadi pastikan
  // file worker benar-benar tersaji sebagai JavaScript.
  if (!resWorker.ok || !resWorker.headers.get('content-type')?.includes('javascript'))
    masalah.push(
      `assets/${worker} tidak tersaji sebagai JavaScript (status ${resWorker.status}, Content-Type: ${resWorker.headers.get('content-type') ?? 'tidak ada'})`,
    );

  if (masalah.length) {
    console.error(`cek-situs GAGAL untuk ${base} (${masalah.length} masalah):\n- ${masalah.join('\n- ')}`);
    // exitCode, bukan process.exit(): koneksi fetch keep-alive masih terbuka dan exit paksa
    // memicu assertion libuv di Windows.
    process.exitCode = 1;
    return;
  }
  console.log(`cek-situs LULUS: ${base} (HTML, CSP index & assets/${worker}, sw.js, _headers).`);
}

// Bagian CLI hanya berjalan bila file ini dipanggil langsung, bukan saat diimpor tes.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.argv[2];
  if (!url || !/^https?:\/\//.test(url)) {
    console.error('Pemakaian: node scripts/cek-situs.mjs <url-situs>');
    process.exit(1);
  }
  jalankan(url).catch((e) => {
    console.error(`cek-situs GAGAL: ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  });
}
