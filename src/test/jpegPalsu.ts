/**
 * JPEG palsu untuk tes di Node: header SOI + SOF0 yang sah (cukup bagi pdf-lib untuk membaca
 * dimensi), lalu byte nol sampai ukuran yang diminta. Tidak bisa didekode sebagai gambar.
 */
export function jpegPalsu(lebar: number, tinggi: number, ukuran: number): Uint8Array {
  const kepala = [
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08,
    (tinggi >> 8) & 0xff, tinggi & 0xff, (lebar >> 8) & 0xff, lebar & 0xff,
    0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ];
  const isi = new Uint8Array(Math.max(ukuran, kepala.length + 2));
  isi.set(kepala);
  isi.set([0xff, 0xd9], isi.length - 2);
  return isi;
}
