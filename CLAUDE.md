# CLAUDE.md — Kompres Foto Lokal

Aplikasi web (PWA) untuk mengompres, mengubah ukuran, dan mengonversi foto serta PDF **sepenuhnya di perangkat pengguna** (HP atau laptop). Tidak ada server pengolah, tidak ada upload, tidak ada histori. Penjelasan untuk umum ada di `README.md`.

File ini adalah panduan untuk Claude Code saat mengembangkan proyek.

Dokumen perencanaan ada di `docs/`. **Folder ini hanya ada di laptop pengelola dan sengaja tidak diunggah** (masuk `.gitignore`), jadi semua rujukan `docs/` di bawah tidak ada di repo publik. Bila folder ini ada, baca dokumen yang relevan sebelum mengerjakan fitur; bila tidak ada, pakai `README.md` dan kode sebagai acuan:

| Dokumen (hanya lokal) | Isi |
|---|---|
| `docs/prd.md` | Tujuan, fitur, non-goal |
| `docs/tech-spec.md` | Arsitektur, worker, algoritma target ukuran, library |
| `docs/userflow.md` | Alur satu halaman dan state UI |
| `docs/milestones.md` | Status proyek, milestone beserta kriteria selesai, daftar perawatan |
| `docs/design.md` | Gaya visual "panel instrumen" |

## Aturan Privasi & Offline (WAJIB, tidak boleh dilanggar)

1. **Tanpa jaringan.** Kode di `src/` tidak boleh memakai `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, atau URL `http(s)://` eksternal. CSP (`CSP_PRODUKSI` di `vite-plugins/csp.ts`) berisi `connect-src 'none'`, dikirim lewat `<meta>` dan juga sebagai header HTTP (`_headers` untuk Cloudflare dibuat dari sumber yang sama).
2. **Tanpa penyimpanan.** Dilarang `localStorage`, `sessionStorage`, `indexedDB`, cookie. File pengguna hanya hidup di memori selama satu proses.
3. **Semua aset lokal.** Font lewat `@fontsource/*`, library lewat npm dan dibundel Vite. Tidak ada CDN, Google Fonts, analytics, atau telemetry.
4. **Bersihkan memori.** Setiap `URL.createObjectURL` wajib dipasangkan `URL.revokeObjectURL` saat reset atau ganti file.
5. Hook `.claude/hooks/cek-privasi.mjs` menolak edit di `src/` yang melanggar aturan 1–2. Untuk pengecualian yang disengaja (misal namespace SVG), tambahkan komentar `privasi-ok` di baris itu dan jelaskan alasannya.

## Stack

- React + Vite + TypeScript (strict), PWA via `vite-plugin-pwa` (precache semua aset).
- Proses berat di **Web Worker + OffscreenCanvas**.
- PDF→gambar: `pdfjs-dist` · gambar→PDF: `pdf-lib` · multi-halaman: `jszip`.
- Tes: Vitest. Font: `@fontsource/*`.

## Struktur

```
src/
  components/   komponen UI (DropZone, ImageOptions, PdfOptions, GabungOptions, PanduanLaci, ...)
  hooks/        hook kustom (usePasang, ...)
  lib/          logika murni + tesnya (target ukuran, nama hasil, batas perangkat, teks bantuan, ...)
  workers/      image.worker.ts, pdf.worker.ts dan modul pendukungnya
  styles/       token desain dan CSS
vite-plugins/   CSP (satu sumber) dan _headers Cloudflare
scripts/        cek-dist, cek-situs, buat-ikon
e2e/            uji Playwright (termasuk offline)
.github/        workflow uji + deploy Cloudflare
```

## Perilaku Inti (ringkas)

- Satu hasil per proses (mode Gabung: beberapa file jadi satu PDF). Alur: drop → opsi → tombol **Proses** (tidak otomatis) → preview sebelum/sesudah (bingkai mengikuti rasio foto) → unduh → reset.
- Target ukuran 100 KB–1 MB (preset 100/200/300/500 KB/1 MB + kenop). Hasil **harus di bawah target**: binary search kualitas, lalu perkecil dimensi 10% per langkah bila perlu.
- Resize px/% dengan kunci rasio. Output JPG/PNG/WebP/PDF.
- PDF→JPG/PNG dengan pilihan DPI; lebih dari satu halaman → ZIP.

## Perintah

```bash
npm install
npm run dev        # dev server
npm run build      # build produksi + service worker
npm run preview    # uji hasil build (dipakai untuk uji offline)
npx tsc --noEmit   # cek tipe
npx vitest run     # tes
npm run cek:dist   # cek hasil build (CSP, _headers, PWA)
npm run e2e        # uji Playwright (set PORT_E2E bila port 4173 dipakai)
```

## Aturan Kerja

### Komunikasi & izin
- Semua komunikasi, komentar kode, dokumen, dan pesan commit dalam **Bahasa Indonesia** (nama variabel/fungsi tetap Inggris).
- Perubahan yang menyentuh **≥2 file**: tampilkan ringkasan rencana dan tunggu konfirmasi sebelum menulis.
- **Commit dan push hanya dengan konfirmasi eksplisit user.** Deploy hanya lewat GitHub Actions dari `main` (`.github/workflows/ci.yml`), tidak pernah dari laptop.
- Kerjakan per milestone (`docs/milestones.md`, hanya lokal). Jangan loncat milestone atau menambah fitur di luar PRD tanpa diminta.

### Kode
- TypeScript strict: tanpa `any`, tanpa `@ts-ignore`; pesan worker memakai discriminated union bertipe.
- Logika murni di `src/lib/` (tanpa React, tanpa DOM bila bisa) agar mudah dites; komponen hanya menampilkan dan meneruskan aksi.
- Proses berat **selalu** di worker; main thread tidak pernah decode/encode gambar besar.
- Satu komponen per file, nama PascalCase; hook kustom `useXxx`; util camelCase.
- CSS: variabel token di `src/styles/tokens.css`; animasi CSS murni dan wajib punya varian `@media (prefers-reduced-motion: reduce)`.
- Aksesibilitas: `<button>`/`<input>` + `<label>` asli, bisa dipakai dengan keyboard, kontras ≥ 4.5:1.

### Dependensi
- Yang sudah disetujui: `react`, `vite`, `vite-plugin-pwa`, `pdfjs-dist`, `pdf-lib`, `jszip`, `@fontsource/*`, `vitest`, `eslint` beserta plugin tipenya.
- Library baru **harus ditanyakan dulu**, dengan alasan dan konfirmasi bahwa ia tidak melakukan request jaringan/telemetry.

### Data uji
- Foto/dokumen asli untuk uji manual taruh di `samples/` (di-ignore git, dan Claude dilarang membacanya).
- Tes otomatis membuat gambar uji secara programatik, bukan memakai foto pribadi.

## Skills & Agent yang Dipakai

| Kapan | Skill / agent |
|---|---|
| Ada fitur atau perubahan perilaku yang belum jelas bentuknya | `superpowers:brainstorming` |
| Awal setiap milestone, sebelum menulis kode | `superpowers:writing-plans` → plan disimpan di `docs/plans/` (hanya lokal) |
| Menjalankan plan | `superpowers:executing-plans` (default) atau `superpowers:subagent-driven-development` bila user minta |
| Menulis logika di `src/lib/` dan worker | `superpowers:test-driven-development` (Vitest) |
| Membangun komponen UI panel instrumen | `frontend-design:frontend-design` (+ `ui-ux-pro-max` untuk cek aksesibilitas/UX) |
| Ada bug atau tes gagal | `superpowers:systematic-debugging` |
| Sebelum bilang "selesai" | `superpowers:verification-before-completion` |
| Review diff sebelum commit milestone | agent `privacy-auditor` + `superpowers:requesting-code-review` |
| Akhir milestone 1 dan 5, atau saat PWA/CSP berubah | skill proyek `uji-offline` |
| Menutup branch milestone | `superpowers:finishing-a-development-branch` |
| Ada pelajaran baru tentang proyek | `claude-md-management:revise-claude-md` |

Subagent (jika dipakai) wajib diberi konteks proyek ini secara eksplisit, aturan privasi di atas, dan instruksi "Semua output dan penjelasan dalam Bahasa Indonesia". Subagent boleh commit lokal, **tidak boleh push**.

## Alur Kerja per Milestone

1. **Branch**: `git switch -c feat/m<N>-<topik>` dari `main` (contoh `feat/m1-setup`).
2. **Pahami**: baca bagian milestone di `docs/milestones.md` (hanya lokal) dan dokumen terkait. Brainstorm hanya bila ada yang ambigu.
3. **Rencana**: `writing-plans` → `docs/plans/YYYY-MM-DD-m<N>-<topik>.md`. Tunjukkan ke user dan tunggu persetujuan.
4. **Kerjakan**: tugas kecil satu per satu, test-first untuk logika. Hook privasi aktif di setiap edit.
5. **Verifikasi**: `npx tsc --noEmit`, `npx eslint .`, `npx vitest run`, `npm run build` — semua lulus, dengan bukti output.
6. **Review**: jalankan agent `privacy-auditor` atas diff; perbaiki semua temuan.
7. **Uji offline**: skill `uji-offline` (wajib di M1 dan M5, disarankan bila PWA/CSP/dependensi berubah).
8. **Dokumentasi**: tandai status di `docs/milestones.md` dan catat keputusan di `docs/` (keduanya hanya lokal), perbarui `README.md` bila perilaku yang dilihat pengguna berubah, dan CLAUDE.md bila ada konvensi baru.
9. **Commit**: minta konfirmasi user, commit kecil per langkah logis.
10. **Integrasi**: dengan konfirmasi, push branch lalu merge ke `main` (langsung atau lewat PR, sesuai pilihan user).

## Konvensi Commit & Branch

- Format: `type(scope): deskripsi singkat dalam Bahasa Indonesia` (types: feat, fix, refactor, test, docs, chore). Contoh: `feat(target-size): tambah binary search kualitas`.
- **Tanpa trailer apa pun** (tanpa `Co-Authored-By`, tanpa `Claude-Session`).
- `main` selalu dalam keadaan build lulus. Satu branch per milestone.
- Remote: GitHub publik `devanoahmadd/kompres-foto-lokal`; arsip private `kompres-foto-lokal-arsip`.
