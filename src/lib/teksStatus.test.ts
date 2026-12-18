import { describe, expect, it } from 'vitest';
import { alurReducer, type Hasil, type InfoFile, type StateAlur } from './alur';
import { teksStatus } from './teksStatus';

const infoPdf: InfoFile = {
  file: new Blob(['%PDF']),
  nama: 'scan.pdf',
  ukuran: 2 * 1024 * 1024,
  jenis: 'pdf',
  dimensi: { lebar: 595, tinggi: 842 },
  halaman: 10,
  pratinjau: new Blob(['p']),
};
const hasilZip: Hasil = {
  blob: new Blob(['z']),
  nama: 'scan-kompres.zip',
  ukuran: 4 * 1024 * 1024,
  dimensi: { lebar: 1240, tinggi: 1754 },
  format: 'jpg',
  kualitas: null,
  jumlahLangkah: 0,
  jumlahFile: 10,
  dpiTurun: false,
};

const selesai = (h: Hasil): StateAlur => {
  const p = alurReducer(alurReducer({ tahap: 'kosong' }, { type: 'muat', info: infoPdf }), { type: 'proses', id: 1 });
  return alurReducer(p, { type: 'selesai', id: 1, hasil: h });
};

describe('teksStatus', () => {
  it('PDF dimuat menyebut jumlah halaman', () => {
    expect(teksStatus(alurReducer({ tahap: 'kosong' }, { type: 'muat', info: infoPdf }), null)).toBe(
      'scan.pdf dimuat (10 halaman). Atur opsi lalu tekan Proses.',
    );
  });

  it('PDF selesai: jumlah halaman, nama file, ukuran', () => {
    expect(teksStatus(selesai(hasilZip), null)).toBe('Selesai: 10 halaman → scan-kompres.zip (4 MB)');
  });

  it('DPI diturunkan diberi catatan', () => {
    expect(teksStatus(selesai({ ...hasilZip, dpiTurun: true }), null)).toBe(
      'Selesai: 10 halaman → scan-kompres.zip (4 MB). DPI diturunkan untuk halaman yang terlalu besar.',
    );
  });

  it('memproses PDF menyebut halaman', () => {
    const p = alurReducer(alurReducer({ tahap: 'kosong' }, { type: 'muat', info: infoPdf }), { type: 'proses', id: 1 });
    expect(teksStatus(alurReducer(p, { type: 'halaman', id: 1, ke: 3, total: 10 }), null)).toBe('Memproses halaman 3 dari 10…');
  });

  it('PDF panjang: status (aria-live) hanya berubah tiap 10 halaman', () => {
    const p = alurReducer(
      alurReducer({ tahap: 'kosong' }, { type: 'muat', info: { ...infoPdf, halaman: 45 } }),
      { type: 'proses', id: 1 },
    );
    const pada = (ke: number) => teksStatus(alurReducer(p, { type: 'halaman', id: 1, ke, total: 45 }), null);
    expect(pada(1)).toBe('Memproses 45 halaman…');
    expect(pada(9)).toBe('Memproses 45 halaman…');
    expect(pada(10)).toBe('Memproses halaman 10 dari 45…');
    expect(pada(19)).toBe('Memproses halaman 10 dari 45…');
    expect(pada(40)).toBe('Memproses halaman 40 dari 45…');
    expect(pada(45)).toBe('Memproses halaman 40 dari 45…');
  });
});

describe('teksStatus: kompres PDF', () => {
  const hasilPdf: Hasil = { ...hasilZip, nama: 'scan-kompres.pdf', ukuran: 300 * 1024, format: 'pdf', jumlahFile: 1 };
  it('selesai: ukuran asli → hasil', () => {
    expect(teksStatus(selesai(hasilPdf), null)).toBe('Selesai: 2 MB → 300 KB (scan-kompres.pdf)');
  });
  it('target tak tercapai: peringatan ikut dibacakan', () => {
    const peringatan = 'Hasil 300 KB, masih di atas 100 KB. Tulisan tetap tajam dan bisa disalin.';
    expect(teksStatus(selesai({ ...hasilPdf, peringatan }), null)).toBe(`Selesai: 2 MB → 300 KB (scan-kompres.pdf). ${peringatan}`);
  });
});

describe('teksStatus: foto diperkecil agar muat di perangkat', () => {
  const infoFoto: InfoFile = {
    file: new Blob(['x']),
    nama: 'iphone.jpg',
    ukuran: 4 * 1024 * 1024,
    jenis: 'jpg',
    dimensi: { lebar: 8064, tinggi: 6048 },
  };
  const hasilFoto: Hasil = { ...hasilZip, nama: 'iphone-kompres.jpg', ukuran: 1024 * 1024, dimensi: { lebar: 4729, tinggi: 3547 }, jumlahFile: 1 };
  const selesaiFoto = (h: Hasil): StateAlur => {
    const p = alurReducer(alurReducer({ tahap: 'kosong' }, { type: 'muat', info: infoFoto }), { type: 'proses', id: 1 });
    return alurReducer(p, { type: 'selesai', id: 1, hasil: h });
  };

  it('tanpa pengecilan: teks biasa', () => {
    expect(teksStatus(selesaiFoto(hasilFoto), null)).toBe('Selesai: 4 MB → 1 MB');
  });

  it('diperkecil: keterangan ditambahkan', () => {
    expect(teksStatus(selesaiFoto({ ...hasilFoto, diperkecil: true }), null)).toBe(
      'Selesai: 4 MB → 1 MB. Diperkecil agar bisa diproses di perangkat ini.',
    );
  });

  it('diperkecil dengan target ukuran: keterangan setelah langkah', () => {
    expect(teksStatus(selesaiFoto({ ...hasilFoto, diperkecil: true, kualitas: 0.8, jumlahLangkah: 3 }), null)).toBe(
      'Selesai: 4 MB → 1 MB (kualitas 0,80, 3 langkah). Diperkecil agar bisa diproses di perangkat ini.',
    );
  });
});
