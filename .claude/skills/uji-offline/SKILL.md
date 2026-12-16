---
name: uji-offline
description: Checklist uji offline dan privasi untuk Kompres Foto Lokal. Gunakan di akhir milestone 1 dan milestone 5, atau setiap kali konfigurasi PWA/CSP berubah.
---

# Uji Offline — Kompres Foto Lokal

Semua laporan dalam Bahasa Indonesia. Laporkan hasil tiap langkah sebagai ✓ / ✗ dengan bukti (output perintah atau temuan).

## 1. Build bersih
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` — semua harus lulus.
- Pastikan `dist/` berisi `sw.js` dan `manifest.webmanifest`.

## 2. Cek statis hasil build
- Cari URL eksternal di `dist/`: `grep -rEo "https?://[^\"' )]+" dist | grep -v "www.w3.org" | sort -u` → harus kosong (kecuali yang dijelaskan).
- `dist/index.html` memuat CSP dengan `connect-src 'none'`.
- Tidak ada `fonts.googleapis`, `cdn.`, `unpkg`, `jsdelivr` di `dist/`.

## 3. Uji di browser (Playwright, Chromium)
Jalankan `npm run preview` di latar belakang, lalu dengan Playwright:
1. Buka halaman, tunggu service worker aktif (`navigator.serviceWorker.ready`).
2. Catat semua request; pastikan semuanya ke origin lokal.
3. `context.setOffline(true)`, reload → halaman tetap terbuka.
4. Dalam kondisi offline, unggah file uji via input file (buat gambar uji secara programatik, jangan pakai foto pribadi), tekan Proses, pastikan hasil muncul dan tombol Unduh aktif.
5. Pastikan tidak ada request baru selama memproses.
6. Cek `localStorage.length === 0`, `sessionStorage.length === 0`, dan `indexedDB.databases()` tidak berisi database aplikasi.
7. Reset → pastikan preview hilang (Object URL dicabut).

## 4. Review
Minta agent `privacy-auditor` memeriksa diff milestone ini.

## 5. Ringkasan
Tabel langkah + status, lalu daftar hal yang gagal beserta saran perbaikan.
