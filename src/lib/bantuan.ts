/** Teks panduan "?" dan laci Bantuan. Satu sumber untuk keduanya; `**…**` = tebal. */

export type KunciBantuan =
  | 'format'
  | 'ukuranFile'
  | 'ubahUkuran'
  | 'ubahKe'
  | 'caraKompres'
  | 'warna'
  | 'dpi'
  | 'urutan'
  | 'ukuranHalaman'
  | 'arah'
  | 'tepiFoto'
  | 'bookmark';

export type EntriBantuan = { judul: string; kelompok: 'foto' | 'pdf' | 'gabung'; teks: string };

export const TEKS_BANTUAN: Record<KunciBantuan, EntriBantuan> = {
  format: {
    judul: 'Format hasil',
    kelompok: 'foto',
    teks: 'Jenis file hasilnya. Pilih **JPG** untuk foto biasa, paling umum dan bisa dibuka di mana saja. Pilih **PNG** kalau gambarnya berisi tulisan atau logo dan harus tetap tajam (tapi filenya lebih besar). **WebP** lebih kecil dari JPG, tapi ada aplikasi lama yang belum bisa membukanya. Pilih **PDF** kalau diminta mengunggah dalam bentuk PDF.',
  },
  ukuranFile: {
    judul: 'Ukuran file',
    kelompok: 'foto',
    teks: 'Seberapa besar file hasilnya. Kalau ada geseran **Kualitas**, geser ke kiri supaya file lebih kecil; gambar sedikit kurang halus. Kalau ada aturan ukuran (misalnya "maks 200 KB" atau "maks 500 KB"), pilih **Batasi ukuran** lalu pilih angkanya; kualitas dicari otomatis. Mau mengatur sendiri? Pilih **Atur kualitas**.',
  },
  ubahUkuran: {
    judul: 'Ubah ukuran',
    kelompok: 'foto',
    teks: 'Mengubah lebar dan tinggi foto. Foto dari HP biasanya sangat besar; mengecilkannya ke **50%** sudah cukup untuk WhatsApp atau email. Pakai **Piksel** kalau diminta ukuran pasti, misalnya 600 × 800. Biarkan **Kunci rasio** menyala supaya foto tidak gepeng.',
  },
  ubahKe: {
    judul: 'Ubah ke',
    kelompok: 'pdf',
    teks: 'Bentuk file hasilnya. Pilih **PDF** kalau hanya ingin PDF-nya lebih kecil. Pilih **JPG** atau **PNG** kalau butuh gambar per halaman, misalnya untuk formulir yang hanya menerima foto. Kalau PDF-nya lebih dari satu halaman, gambarnya dikumpulkan dalam satu file ZIP.',
  },
  caraKompres: {
    judul: 'Cara kompres',
    kelompok: 'pdf',
    teks: 'Cara aplikasi mengecilkan PDF. Pilih **Utamakan kualitas** untuk CV atau dokumen yang tulisannya masih perlu disalin; ukurannya belum tentu sekecil yang diminta. Pilih **Utamakan ukuran** untuk scan KTP, ijazah, atau formulir yang punya batas ukuran unggah: hasilnya pasti di bawah target.',
  },
  warna: {
    judul: 'Warna',
    kelompok: 'pdf',
    teks: 'Warna hasil PDF. **Warna** untuk dokumen berwarna. **Abu-abu** sedikit lebih kecil. **Dokumen hitam-putih** membuat tulisan paling tajam dan file paling kecil, tapi foto di dalamnya (misalnya wajah di KTP) jadi kasar.',
  },
  dpi: {
    judul: 'Resolusi (DPI)',
    kelompok: 'pdf',
    teks: 'Ketajaman gambar. Makin besar angkanya, gambar makin tajam, tapi filenya juga makin besar. **150** sudah cukup untuk WhatsApp, email, dan dibaca di layar. Pilih **300** kalau mau dicetak.',
  },
  urutan: {
    judul: 'Urutan halaman',
    kelompok: 'gabung',
    teks: 'Urutan file di PDF hasil, dari atas ke bawah. Pakai tombol panah untuk memindahkan file, atau tombol hapus untuk membuangnya.',
  },
  ukuranHalaman: {
    judul: 'Ukuran halaman',
    kelompok: 'gabung',
    teks: 'Ukuran kertas di PDF hasil. **Otomatis** memilih sendiri. Pilih **A4** untuk kebanyakan keperluan, **F4** kalau diminta kertas folio, **Letter** untuk keperluan luar negeri, atau **Ikuti asli** supaya tiap halaman tetap seukuran file aslinya.',
  },
  arah: {
    judul: 'Arah',
    kelompok: 'gabung',
    teks: 'Posisi kertas. **Tegak** seperti buku, **Mendatar** seperti layar TV. **Otomatis** menyesuaikan dengan bentuk tiap foto.',
  },
  tepiFoto: {
    judul: 'Tepi foto',
    kelompok: 'gabung',
    teks: 'Jarak kosong di sekeliling foto pada halaman. Pakai tepi kalau hasilnya mau dicetak supaya foto tidak terpotong printer.',
  },
  bookmark: {
    judul: 'Bookmark per file',
    kelompok: 'gabung',
    teks: 'Daftar isi di samping PDF, satu baris untuk tiap file yang digabung. Memudahkan pembaca melompat ke file tertentu. Biarkan menyala kalau tidak yakin.',
  },
};

export const KELOMPOK_JUDUL: Record<EntriBantuan['kelompok'], string> = {
  foto: 'Foto',
  pdf: 'PDF',
  gabung: 'Gabung (beberapa file jadi satu PDF)',
};

export const LANGKAH_PANDUAN: readonly string[] = [
  'Taruh foto atau PDF di area kiri (atau tekan Pilih file). Beberapa file sekaligus akan digabung jadi satu PDF.',
  'Atur pilihan di panel kanan. Tekan "?" kalau bingung.',
  'Tekan **Proses**.',
  'Tekan **Unduh**. Semua dikerjakan di perangkatmu sendiri; file tidak dikirim ke mana pun.',
];

/** Memecah teks bertanda `**…**` menjadi bagian biasa dan tebal (bagian kosong dibuang). */
export function pecahTebal(teks: string): Array<{ tebal: boolean; isi: string }> {
  return teks
    .split('**')
    .map((isi, i) => ({ tebal: i % 2 === 1, isi }))
    .filter((b) => b.isi !== '');
}
