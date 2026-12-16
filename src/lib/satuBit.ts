/**
 * Hitam-putih murni (1 bit per piksel) untuk mode "Dokumen hitam-putih": teks tajam, file sangat kecil.
 * Murni (tanpa DOM) supaya bisa dites; worker yang menyediakan piksel abu-abu dan deflate.
 */

/**
 * Ambang Otsu: nilai abu-abu yang paling baik memisahkan dua kelompok (tinta dan kertas) dalam histogram
 * 256 tingkat. Piksel ≤ ambang jadi hitam. Per halaman, jadi scan yang gelap/pucat tetap terbaca.
 */
export function ambangOtsu(hist: Uint32Array): number {
  let total = 0;
  let jumlah = 0;
  for (let v = 0; v < 256; v++) {
    const n = hist[v] ?? 0;
    total += n;
    jumlah += v * n;
  }
  if (total === 0) return 127;
  let bobotBawah = 0;
  let jumlahBawah = 0;
  let terbaik = 0;
  let ambang = 127;
  for (let t = 0; t < 256; t++) {
    const n = hist[t] ?? 0;
    bobotBawah += n;
    if (bobotBawah === 0) continue;
    const bobotAtas = total - bobotBawah;
    if (bobotAtas === 0) break;
    jumlahBawah += t * n;
    const rataBawah = jumlahBawah / bobotBawah;
    const rataAtas = (jumlah - jumlahBawah) / bobotAtas;
    const antarKelas = bobotBawah * bobotAtas * (rataBawah - rataAtas) ** 2;
    if (antarKelas > terbaik) {
      terbaik = antarKelas;
      ambang = t;
    }
  }
  return ambang;
}

/**
 * Piksel abu-abu (1 byte per piksel) → bit sesuai DeviceGray 1 bpc: 1 = putih (> ambang), 0 = hitam.
 * Setiap baris dibulatkan ke byte penuh (sisa bit 0), bit paling kiri = piksel pertama.
 */
export function kemas1Bit(abu: Uint8Array, lebar: number, tinggi: number, ambang: number): Uint8Array {
  const perBaris = Math.ceil(lebar / 8);
  const hasil = new Uint8Array(perBaris * tinggi);
  for (let y = 0; y < tinggi; y++) {
    const awal = y * lebar;
    const keluar = y * perBaris;
    for (let x = 0; x < lebar; x++) {
      if ((abu[awal + x] ?? 0) > ambang) {
        const i = keluar + (x >> 3);
        hasil[i] = (hasil[i] ?? 0) | (0x80 >> (x & 7));
      }
    }
  }
  return hasil;
}

/** Luma ≥ nilai ini dianggap tepi/kertas putih murni dan tidak ikut menentukan ambang. */
const PUTIH_TEPI = 250;

/** Deflate format zlib (= FlateDecode PDF) dengan CompressionStream bawaan browser: tanpa library. */
export async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const aliran = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(aliran).arrayBuffer());
}

/**
 * Piksel RGBA halaman (latar sudah putih) → hitam-putih 1 bit yang sudah di-deflate, siap jadi stream
 * DeviceGray 1 bpc FlateDecode. Ambang Otsu dihitung per halaman dari luma (BT.601), tanpa piksel putih
 * murni: tepi putih (mis. foto di halaman A4) membentuk kelompok ketiga yang membuat Otsu memisahkan
 * tepi dari kertas, sehingga kertas scan ikut hitam.
 */
export async function dokumen1Bit(rgba: Uint8ClampedArray, lebar: number, tinggi: number): Promise<Uint8Array> {
  const n = lebar * tinggi;
  const abu = new Uint8Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const y = Math.round(0.299 * (rgba[o] ?? 0) + 0.587 * (rgba[o + 1] ?? 0) + 0.114 * (rgba[o + 2] ?? 0));
    abu[i] = y;
    if (y < PUTIH_TEPI) hist[y] = (hist[y] ?? 0) + 1;
  }
  return deflate(kemas1Bit(abu, lebar, tinggi, ambangOtsu(hist)));
}
