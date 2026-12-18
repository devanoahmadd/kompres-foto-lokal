import { describe, expect, it } from 'vitest';
import type { Hasil } from './alur';
import { alurGabungReducer, teksStatusGabung, type StateGabung } from './alurGabung';
import type { ItemGabung } from './gabung';
import { tataGabungAwal } from './tataHalaman';

const item = (id: number, halaman = 1): ItemGabung => ({
  id,
  nama: `f${id}.pdf`,
  jenis: 'pdf',
  file: new Blob(['x']),
  ukuran: 1000,
  halaman,
  dimensi: { lebar: 595, tinggi: 842 },
  pratinjau: null,
});
const hasil: Hasil = {
  blob: new Blob(['p']),
  nama: 'gabungan.pdf',
  ukuran: 300 * 1024,
  dimensi: { lebar: 595, tinggi: 842 },
  format: 'pdf',
  kualitas: null,
  jumlahLangkah: 0,
  jumlahFile: 1,
  dpiTurun: false,
};
const kosong: StateGabung = { tahap: 'kosong' };
const r = alurGabungReducer;
const daftar = r(kosong, { type: 'tambah', item: [item(1, 2), item(2), item(3)] });
const ids = (s: StateGabung) => (s.tahap === 'kosong' ? [] : s.item.map((i) => i.id));

describe('alurGabungReducer', () => {
  it('tambah → daftar; opsi awal: hasil PDF, tanpa batas ukuran, mode teks', () => {
    expect(daftar.tahap).toBe('daftar');
    expect(ids(daftar)).toEqual([1, 2, 3]);
    if (daftar.tahap !== 'kosong') expect(daftar.opsi).toMatchObject({ format: 'pdf', targetKb: null, modeKompres: 'teks' });
  });

  it('pindah, pindahKe, hapus; hapus semua → kosong', () => {
    expect(ids(r(daftar, { type: 'pindah', id: 3, arah: -1 }))).toEqual([1, 3, 2]);
    expect(ids(r(daftar, { type: 'pindahKe', id: 1, ke: 2 }))).toEqual([2, 3, 1]);
    expect(ids(r(daftar, { type: 'hapus', id: 2 }))).toEqual([1, 3]);
    const satu = r(r(daftar, { type: 'hapus', id: 1 }), { type: 'hapus', id: 2 });
    expect(r(satu, { type: 'hapus', id: 3 }).tahap).toBe('kosong');
  });

  it('tambah melewati batas → ditolak dengan pesan, daftar lama tetap', () => {
    const s = r(daftar, { type: 'tambah', item: Array.from({ length: 18 }, (_, i) => item(10 + i)) });
    expect(ids(s)).toEqual([1, 2, 3]);
    expect(s.tahap !== 'kosong' && s.pesan).toBe('Maksimal 20 file');
  });

  it('selama memproses daftar dan opsi terkunci; respons basi diabaikan', () => {
    const p = r(daftar, { type: 'proses', id: 5 });
    expect(p.tahap).toBe('memproses');
    expect(r(p, { type: 'hapus', id: 1 })).toBe(p);
    expect(r(p, { type: 'ubahOpsi', opsi: { targetKb: 100 } })).toBe(p);
    expect(r(p, { type: 'selesai', id: 4, hasil })).toBe(p);
    const h = r(p, { type: 'halaman', id: 5, ke: 2, total: 3, satuan: 'file' });
    expect(h.tahap === 'memproses' && h.halaman).toEqual({ ke: 2, total: 3, satuan: 'file' });
    expect(r(p, { type: 'selesai', id: 5, hasil }).tahap).toBe('selesai');
    expect(r(p, { type: 'galat', id: 5, pesan: 'x.pdf: PDF rusak' }).tahap).toBe('galat');
  });

  it('mengubah daftar setelah selesai → kembali ke daftar (hasil lama dibuang)', () => {
    const s = r(r(daftar, { type: 'proses', id: 1 }), { type: 'selesai', id: 1, hasil });
    const u = r(s, { type: 'pindah', id: 2, arah: -1 });
    expect(u.tahap).toBe('daftar');
    expect('hasil' in u).toBe(false);
  });

  it('reset → kosong', () => {
    expect(r(daftar, { type: 'reset' })).toEqual(kosong);
  });
});

describe('teksStatusGabung', () => {
  it('daftar menyebut jumlah file dan halaman; kurang dari 2 file diminta tambah', () => {
    expect(teksStatusGabung(daftar)).toBe('3 file siap digabung (4 halaman). Atur urutan lalu tekan Proses.');
    expect(teksStatusGabung(r(r(daftar, { type: 'hapus', id: 1 }), { type: 'hapus', id: 2 }))).toBe('Tambahkan minimal 2 file');
  });
  it('pesan penolakan didahulukan', () => {
    expect(teksStatusGabung(r(daftar, { type: 'tambah', item: Array.from({ length: 18 }, (_, i) => item(10 + i)) }))).toBe(
      'Maksimal 20 file',
    );
  });
  it('memproses, selesai, peringatan, galat', () => {
    const p = r(daftar, { type: 'proses', id: 1 });
    expect(teksStatusGabung(p)).toBe('Menggabungkan…');
    expect(teksStatusGabung(r(p, { type: 'halaman', id: 1, ke: 2, total: 3, satuan: 'file' }))).toBe('Menggabungkan file 2 dari 3…');
    expect(teksStatusGabung(r(p, { type: 'halaman', id: 1, ke: 0, total: 4, satuan: 'halaman' }))).toBe('Mengompres hasil gabungan…');
    expect(teksStatusGabung(r(p, { type: 'halaman', id: 1, ke: 3, total: 4, satuan: 'halaman' }))).toBe('Mengompres halaman 3 dari 4…');
    expect(teksStatusGabung(r(p, { type: 'selesai', id: 1, hasil }))).toBe('Selesai: 3 file → gabungan.pdf (300 KB)');
    const peringatan = 'Hasil 300 KB, masih di atas 100 KB. Tulisan tetap tajam dan bisa disalin.';
    expect(teksStatusGabung(r(p, { type: 'selesai', id: 1, hasil: { ...hasil, peringatan } }))).toBe(
      `Selesai: 3 file → gabungan.pdf (300 KB). ${peringatan}`,
    );
    expect(teksStatusGabung(r(p, { type: 'galat', id: 1, pesan: 'x.pdf: PDF rusak' }))).toBe('x.pdf: PDF rusak');
  });

});

describe('alurGabung: tata halaman', () => {
  it('daftar baru memakai tata bawaan; ubahTata mengubah sebagian', () => {
    expect(daftar.tahap !== 'kosong' && daftar.tata).toEqual(tataGabungAwal());
    const s = r(daftar, { type: 'ubahTata', tata: { ukuran: 'a4', tepiCm: 1 } });
    expect(s.tahap !== 'kosong' && s.tata).toEqual({ ...tataGabungAwal(), ukuran: 'a4', tepiCm: 1 });
  });
  it('tata tetap saat daftar berubah, terkunci saat memproses, kembali bawaan setelah reset', () => {
    const s = r(daftar, { type: 'ubahTata', tata: { ukuran: 'letter' } });
    const dihapus = r(s, { type: 'hapus', id: 3 });
    expect(dihapus.tahap !== 'kosong' && dihapus.tata.ukuran).toBe('letter');
    const proses = r(s, { type: 'proses', id: 7 });
    expect(r(proses, { type: 'ubahTata', tata: { ukuran: 'a4' } })).toBe(proses);
    const baru = r(r(s, { type: 'reset' }), { type: 'tambah', item: [item(1), item(2)] });
    expect(baru.tahap !== 'kosong' && baru.tata).toEqual(tataGabungAwal());
  });
});

describe('gabungPeringatan', () => {
  it('tanpa peringatan → undefined; beberapa → satu kalimat berurutan', async () => {
    const { gabungPeringatan } = await import('./alurGabung');
    expect(gabungPeringatan([])).toBeUndefined();
    expect(gabungPeringatan(['Isian formulir di a.pdf mungkin tidak terbawa.', 'Hasil 300 KB, masih di atas 100 KB.'])).toBe(
      'Isian formulir di a.pdf mungkin tidak terbawa. Hasil 300 KB, masih di atas 100 KB.',
    );
  });
});
