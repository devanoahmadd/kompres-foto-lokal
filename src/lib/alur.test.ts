import { describe, expect, it } from 'vitest';
import { opsiPdfAwal } from './pdf';
import { alurReducer, opsiAwal, type Hasil, type InfoFile, type StateAlur } from './alur';

const info = (nama = 'a.jpg'): InfoFile => ({
  file: new Blob(['x']),
  nama,
  ukuran: 4_000_000,
  jenis: 'jpg',
  dimensi: { lebar: 4000, tinggi: 3000 },
});

const hasil: Hasil = {
  blob: new Blob(['y']),
  nama: 'a-kompres.jpg',
  ukuran: 1_000_000,
  dimensi: { lebar: 2000, tinggi: 1500 },
  format: 'jpg',
  kualitas: 0.85,
  jumlahLangkah: 0,
  jumlahFile: 1,
  dpiTurun: false,
};

const kosong: StateAlur = { tahap: 'kosong' };
const dimuat = alurReducer(kosong, { type: 'muat', info: info() });
const memproses = alurReducer(dimuat, { type: 'proses', id: 7 });
if (memproses.tahap === 'kosong') throw new Error('tidak terduga');
const idAktif = memproses.idProses;

describe('opsiAwal', () => {
  it('format mengikuti file asli, kualitas 0,85, resize 100%', () => {
    expect(opsiAwal('png')).toEqual({ format: 'png', kualitas: 0.85, resize: { mode: 'persen', persen: 100 }, targetKb: null });
    expect(opsiAwal('jpg').format).toBe('jpg');
  });

  it('bawaan ukuran file: JPG dibatasi 200 KB; PNG ukuran asli (tanpa batas) agar dimensi tidak diperkecil diam-diam', () => {
    expect(opsiAwal('jpg').targetKb).toBe(200);
    expect(opsiAwal('png').targetKb).toBeNull();
  });

  it('JPG yang sudah ≤ 200 KB: bawaan "Atur kualitas" (target tidak boleh membuat file lebih besar dari asli)', () => {
    expect(opsiAwal('jpg', 90 * 1024).targetKb).toBeNull();
    expect(opsiAwal('jpg', 200 * 1024).targetKb).toBeNull();
    expect(opsiAwal('jpg', 200 * 1024 + 1).targetKb).toBe(200);
    expect(opsiAwal('png', 5_000_000).targetKb).toBeNull();
  });

  it('muat JPG kecil → tanpa target; muat JPG besar → target 200 KB', () => {
    const kecil = alurReducer(kosong, { type: 'muat', info: { ...info(), ukuran: 80 * 1024 } });
    const besar = alurReducer(kosong, { type: 'muat', info: { ...info(), ukuran: 4_000_000 } });
    if (kecil.tahap === 'kosong' || besar.tahap === 'kosong') throw new Error('tidak terduga');
    expect(kecil.opsi.targetKb).toBeNull();
    expect(besar.opsi.targetKb).toBe(200);
  });

  it('ganti format ke PNG → target dilepas (PNG bawaan ukuran asli); format lain tidak mengubah target', () => {
    const png = alurReducer(dimuat, { type: 'ubahOpsi', opsi: { format: 'png' } });
    if (png.tahap === 'kosong') throw new Error('tidak terduga');
    expect(png.opsi.targetKb).toBeNull();
    const webp = alurReducer(dimuat, { type: 'ubahOpsi', opsi: { format: 'webp' } });
    if (webp.tahap === 'kosong') throw new Error('tidak terduga');
    expect(webp.opsi.targetKb).toBe(200);
    // Target dipilih sendiri saat sudah PNG tetap dipertahankan.
    const pngTarget = alurReducer(png, { type: 'ubahOpsi', opsi: { targetKb: 500 } });
    const ulang = alurReducer(pngTarget, { type: 'ubahOpsi', opsi: { format: 'png' } });
    if (ulang.tahap === 'kosong') throw new Error('tidak terduga');
    expect(ulang.opsi.targetKb).toBe(500);
  });

  it('lewat PNG lalu kembali ke format lossy (misal panah JPG→PNG→WebP) → target semula kembali', () => {
    const png = alurReducer(dimuat, { type: 'ubahOpsi', opsi: { format: 'png' } });
    const webp = alurReducer(png, { type: 'ubahOpsi', opsi: { format: 'webp' } });
    if (webp.tahap === 'kosong') throw new Error('tidak terduga');
    expect(webp.opsi.targetKb).toBe(200);
    // Pengguna memilih sendiri "Ukuran asli"/"Atur kualitas" saat PNG → pilihannya dihormati.
    const pngBebas = alurReducer(png, { type: 'ubahOpsi', opsi: { targetKb: null } });
    const jpg = alurReducer(pngBebas, { type: 'ubahOpsi', opsi: { format: 'jpg' } });
    if (jpg.tahap === 'kosong') throw new Error('tidak terduga');
    expect(jpg.opsi.targetKb).toBeNull();
  });
});

describe('alurReducer', () => {
  it('muat → dimuat dengan opsi awal', () => {
    expect(dimuat).toMatchObject({ tahap: 'dimuat', opsi: opsiAwal('jpg') });
  });

  it('proses → memproses dengan id dari pemanggil', () => {
    expect(memproses.tahap).toBe('memproses');
    expect(idAktif).toBe(7);
  });

  it('selesai dengan id cocok → selesai + hasil', () => {
    expect(alurReducer(memproses, { type: 'selesai', id: idAktif, hasil })).toMatchObject({ tahap: 'selesai', hasil });
  });

  it('selesai dengan id usang → diabaikan', () => {
    expect(alurReducer(memproses, { type: 'selesai', id: idAktif - 1, hasil })).toBe(memproses);
  });

  it('galat dengan id cocok → galat + pesan', () => {
    expect(alurReducer(memproses, { type: 'galat', id: idAktif, pesan: 'rusak' })).toMatchObject({
      tahap: 'galat',
      pesan: 'rusak',
    });
  });

  it('ubahOpsi saat memproses → diabaikan', () => {
    expect(alurReducer(memproses, { type: 'ubahOpsi', opsi: { format: 'png' } })).toBe(memproses);
  });

  it('ubahOpsi saat selesai → tetap selesai dengan hasil lama', () => {
    const selesai = alurReducer(memproses, { type: 'selesai', id: idAktif, hasil });
    const s = alurReducer(selesai, { type: 'ubahOpsi', opsi: { format: 'webp' } });
    expect(s).toMatchObject({ tahap: 'selesai', hasil, opsi: { format: 'webp' } });
  });

  it('proses dari selesai atau galat → memproses', () => {
    const selesai = alurReducer(memproses, { type: 'selesai', id: idAktif, hasil });
    const galat = alurReducer(memproses, { type: 'galat', id: idAktif, pesan: 'x' });
    expect(alurReducer(selesai, { type: 'proses', id: 8 }).tahap).toBe('memproses');
    expect(alurReducer(galat, { type: 'proses', id: 8 }).tahap).toBe('memproses');
  });

  it('proses saat kosong atau memproses → diabaikan', () => {
    expect(alurReducer(kosong, { type: 'proses', id: 8 })).toBe(kosong);
    expect(alurReducer(memproses, { type: 'proses', id: 8 })).toBe(memproses);
  });

  it('muat saat memproses → file baru, hasil lama akan diabaikan', () => {
    const baru = alurReducer(memproses, { type: 'muat', info: info('b.jpg') });
    expect(baru).toMatchObject({ tahap: 'dimuat', info: { nama: 'b.jpg' } });
    expect(alurReducer(baru, { type: 'selesai', id: idAktif, hasil })).toBe(baru);
  });

  it('hasil yang tiba setelah reset diabaikan', () => {
    const reset = alurReducer(memproses, { type: 'reset' });
    expect(alurReducer(reset, { type: 'selesai', id: idAktif, hasil })).toBe(reset);
  });

  it('reset → kosong', () => {
    expect(alurReducer(memproses, { type: 'reset' })).toEqual({ tahap: 'kosong' });
  });

  it('tolak → kosong dengan pesan', () => {
    expect(alurReducer(dimuat, { type: 'tolak', pesan: 'Hanya JPG, PNG, atau PDF' })).toEqual({
      tahap: 'kosong',
      pesan: 'Hanya JPG, PNG, atau PDF',
    });
  });
});

describe('alurReducer: progres', () => {
  const langkah = { kualitas: 0.92, dimensi: { lebar: 4000, tinggi: 3000 }, ukuran: 500_000, lolos: false };

  it('proses memulai log kosong; progres dengan id cocok menambah log', () => {
    expect(memproses).toMatchObject({ tahap: 'memproses', log: [] });
    const s1 = alurReducer(memproses, { type: 'progres', id: idAktif, langkah });
    const s2 = alurReducer(s1, { type: 'progres', id: idAktif, langkah: { ...langkah, lolos: true } });
    expect(s2).toMatchObject({ tahap: 'memproses', log: [langkah, { ...langkah, lolos: true }] });
  });

  it('progres dengan id usang atau di luar memproses diabaikan', () => {
    expect(alurReducer(memproses, { type: 'progres', id: idAktif + 1, langkah })).toBe(memproses);
    expect(alurReducer(dimuat, { type: 'progres', id: idAktif, langkah })).toBe(dimuat);
    const selesai = alurReducer(memproses, { type: 'selesai', id: idAktif, hasil });
    expect(alurReducer(selesai, { type: 'progres', id: idAktif, langkah })).toBe(selesai);
  });
});

describe('alur PDF', () => {
  const infoPdf: InfoFile = {
    file: new Blob(['%PDF']),
    nama: 'scan.pdf',
    ukuran: 2_000_000,
    jenis: 'pdf',
    dimensi: { lebar: 595, tinggi: 842 },
    halaman: 10,
    pratinjau: new Blob(['p']),
  };

  it('memuat PDF memberi opsi PDF awal (DPI 150, JPG)', () => {
    const s = alurReducer(kosong, { type: 'muat', info: infoPdf });
    expect(s).toMatchObject({ tahap: 'dimuat', opsiPdf: opsiPdfAwal() });
  });

  it('ubahOpsiPdf mengubah opsi PDF', () => {
    const s = alurReducer(alurReducer(kosong, { type: 'muat', info: infoPdf }), { type: 'ubahOpsiPdf', opsi: { dpi: 300, format: 'png' } });
    expect(s).toMatchObject({ opsiPdf: { dpi: 300, format: 'png' } });
  });

  it('progres halaman dicatat; progres basi diabaikan', () => {
    const p = alurReducer(alurReducer(kosong, { type: 'muat', info: infoPdf }), { type: 'proses', id: 3 });
    expect(p).toMatchObject({ halaman: null });
    const h = alurReducer(p, { type: 'halaman', id: 3, ke: 4, total: 10 });
    expect(h).toMatchObject({ halaman: { ke: 4, total: 10 } });
    expect(alurReducer(h, { type: 'halaman', id: 2, ke: 9, total: 10 })).toBe(h);
  });

  it('langkah pencarian mulai dari nol tiap halaman; satu aksi membawa halaman + langkah', () => {
    const p = alurReducer(alurReducer(kosong, { type: 'muat', info: infoPdf }), { type: 'proses', id: 5 });
    const l = (ukuran: number) => ({ kualitas: 0.5, dimensi: { lebar: 10, tinggi: 10 }, ukuran, lolos: false });
    let s = alurReducer(p, { type: 'halaman', id: 5, ke: 1, total: 3, langkah: l(1) });
    s = alurReducer(s, { type: 'halaman', id: 5, ke: 1, total: 3, langkah: l(2) });
    expect(s).toMatchObject({ halaman: { ke: 1 }, log: [{ ukuran: 1 }, { ukuran: 2 }] });
    s = alurReducer(s, { type: 'halaman', id: 5, ke: 2, total: 3 });
    expect(s).toMatchObject({ halaman: { ke: 2 }, log: [] });
    s = alurReducer(s, { type: 'halaman', id: 5, ke: 2, total: 3, langkah: l(3) });
    expect(s).toMatchObject({ log: [{ ukuran: 3 }] });
  });
});
