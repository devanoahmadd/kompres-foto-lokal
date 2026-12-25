# Kompres Foto Lokal

Alat untuk mengecilkan, mengubah ukuran, dan mengonversi foto serta PDF. Semuanya berjalan di perangkatmu sendiri, bukan di server.

## [Buka aplikasi](https://kompres-foto-lokal.devanoahmadd.workers.dev)

Tidak perlu daftar. Tidak perlu akun.

## Apakah aman?

Kamu tidak perlu percaya begitu saja. Ini cara kerjanya dan cara memeriksanya.

- **File tidak diunggah.** Foto dan PDF diproses di browsermu. Tidak ada server yang menerimanya.
- **Halaman dikunci agar tidak bisa menghubungi internet.** Aplikasi mengirim aturan keamanan (Content Security Policy) yang berisi baris ini:

  ```
  "connect-src 'none'"
  ```

  Artinya browser memblokir permintaan data keluar dari halaman, seperti `fetch`, XHR, WebSocket, dan beacon. Skrip dan font hanya boleh berasal dari situs ini sendiri; gambar hanya dari situs ini atau yang dibuat di dalam browser (misalnya pratinjau foto yang sedang kamu olah). Dua file, `sw.js` dan `registerSW.js`, dikecualikan dari header CSP karena service worker perlu mengunduh file aplikasi agar bisa dipakai offline; keduanya tetap berasal dari situs ini sendiri. Aturan ini ditulis di satu tempat: [`vite-plugins/csp.ts`](vite-plugins/csp.ts). File [`vite-plugins/headersCloudflare.ts`](vite-plugins/headersCloudflare.ts) membuat berkas `_headers` dari aturan yang sama, supaya Cloudflare juga mengirimnya sebagai header HTTP.
- **Tanpa akun, iklan, pelacak, dan histori.** Aplikasi tidak menyimpan file atau riwayatmu.
- **Situs dibangun otomatis dari repo ini.** Setiap push ke `main` diuji (typecheck, lint, test, build, `cek:dist`, e2e). Hasilnya diunggah sebagai versi pratinjau, lalu diperiksa oleh [`scripts/cek-situs.mjs`](scripts/cek-situs.mjs): aturan CSP ada, dan HTML tidak disisipi skrip. Baru setelah itu versi tersebut diaktifkan. Lihat riwayatnya di [tab Actions](https://github.com/devanoahmadd/kompres-foto-lokal/actions).
- **Kode terbuka, berlisensi MIT.** Siapa saja boleh membacanya.

Batas klaim ini: kami menjelaskan mekanismenya dan memberi cara memeriksanya. Kami tidak menjanjikan "100% aman". Jika kamu menemukan sesuatu yang janggal, tolong laporkan.

## Buktikan sendiri

1. Buka aplikasi lalu pasang (lihat bagian berikutnya).
2. Nyalakan mode pesawat atau putuskan internet.
3. Buka aplikasi, lalu kompres sebuah foto.
4. Aplikasi tetap jalan. Berarti prosesnya tidak butuh internet.

Untuk yang paham teknis: buka DevTools, tab Network, lalu kompres foto. Kamu hanya akan melihat file aplikasi itu sendiri. Tidak ada permintaan yang membawa fotomu.

## Cara memasang

Memasang itu opsional, tetapi membuat aplikasi bisa dipakai tanpa internet. Di dalam aplikasi, buka laci Bantuan dan lihat bagian "Pasang di perangkat ini".

Sebelum mematikan internet, tunggu sampai di bagian atas aplikasi tertulis **Siap dipakai offline**. Di iPhone dan iPad, buka dulu aplikasinya dari ikon di Layar Utama saat masih online, lalu tunggu tulisan itu muncul di sana.

### Android (Chrome)

1. Buka alamat aplikasi di Chrome.
2. Ketuk menu titik tiga, lalu "Pasang aplikasi" atau "Tambahkan ke layar utama".
3. Ketuk Pasang.

<!-- gambar: docs-publik/pasang-android.png -->

### iPhone dan iPad (Safari)

1. Buka alamat aplikasi di Safari.
2. Ketuk tombol Bagikan.
3. Pilih "Tambah ke Layar Utama".

<!-- gambar: docs-publik/pasang-iphone.png -->

### Laptop (Chrome atau Edge)

1. Buka alamat aplikasi.
2. Klik ikon pasang di ujung kanan bilah alamat.
3. Klik Pasang.

<!-- gambar: docs-publik/pasang-laptop.png -->

## Fitur dan batasan

Fitur:

- Mengecilkan foto ke ukuran target (100 KB sampai 1 MB). Hasil dijaga di bawah target.
- Mengubah ukuran foto (piksel atau persen).
- Mengubah foto JPG atau PNG menjadi JPG, PNG, WebP, atau PDF. (WebP hanya sebagai hasil; file WebP tidak bisa dimasukkan.)
- Mengecilkan PDF, atau mengubah PDF menjadi gambar JPG atau PNG. Jika halamannya banyak, hasilnya berupa ZIP.
- Menggabung beberapa foto dan PDF menjadi satu PDF: sampai 20 file, total 200 halaman dan 100 MB.
- Bisa dipakai tanpa internet setelah dipasang.

Batasan:

- **Satu file per proses untuk kompres, ubah ukuran, dan konversi.** Hanya fitur Gabung yang menerima banyak file sekaligus (batasnya di atas).
- **Ukuran file masukan maksimal 50 MB.** Jenis yang diterima: JPG, PNG, dan PDF.
- **Batas ukuran foto yang dimasukkan** (dalam megapiksel, MP):
  - Laptop: 200 MP
  - Android: 64 MP
  - iPhone dan iPad: 50 MP
- **iPhone dan iPad membatasi kanvas sekitar 16,7 juta piksel.** Foto yang lebih besar dari itu, misalnya foto 48 MP, otomatis diperkecil agar bisa diproses (48 MP menjadi sekitar 4729×3547). Aplikasi memberi keterangan "Diperkecil agar bisa diproses di perangkat ini." Jika kamu sendiri memilih ukuran hasil yang terlalu besar, muncul pesan untuk mengecilkannya.
- **iPhone kadang menghapus simpanan offline** bila aplikasi lama tidak dibuka. Buka aplikasi sekali saat online untuk memulihkannya.

## Untuk pengembang

Kebutuhan: Node 22.18 atau lebih baru.

```powershell
npm ci               # pasang dependensi
npm run build        # build produksi
npm run preview      # jalankan hasil build secara lokal
npm test             # tes unit
npm run e2e          # tes end-to-end (Playwright)
npm run cek:dist     # periksa isi dist/ (CSP, _headers, dll.)
```

## Lisensi dan laporan masalah

Lisensi [MIT](LICENSE). Temukan masalah atau punya saran? Buka [GitHub Issues](https://github.com/devanoahmadd/kompres-foto-lokal/issues).

## In English

Kompres Foto Lokal ("Local Photo Compressor") compresses, resizes, and converts photos and PDFs entirely on your own device. Files are never uploaded. The page ships a Content Security Policy with `connect-src 'none'`, so the browser blocks network requests from the page. You can check this yourself: install the app, turn on airplane mode, and it still works. The site is built and deployed automatically from this repository, and the deploy is checked before it goes live. There are no accounts, ads, trackers, or history. Input photo limits are 200 MP on laptops, 64 MP on Android, and 50 MP on iPhone/iPad, where very large photos are downscaled automatically. The interface is in Indonesian. Licensed under MIT.
