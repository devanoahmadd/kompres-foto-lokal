import { describe, expect, it } from 'vitest';
import { labelTarget, lebarPilihan, namaGabung, namaGambar, namaHalaman, namaPdf } from './namaHasil';
import { sesuaikanResize } from './perangkat';

describe('labelTarget', () => {
  it('huruf kecil tanpa spasi; kelipatan 1024 KB jadi mb', () => {
    expect(labelTarget(100)).toBe('100kb');
    expect(labelTarget(350)).toBe('350kb');
    expect(labelTarget(1024)).toBe('1mb');
  });
});

describe('namaGambar', () => {
  it('dengan target → kompres + target, apa pun format dan ukurannya', () => {
    expect(namaGambar('KTP.jpg', 'jpg', 'jpg', { targetKb: 200, lebarBaru: null })).toBe('KTP-kompres-200kb.jpg');
    expect(namaGambar('KTP.jpg', 'jpg', 'webp', { targetKb: 1024, lebarBaru: 1200 })).toBe('KTP-kompres-1mb.webp');
  });
  it('tanpa target: format berubah → konversi; ukuran piksel berubah → Npx; selain itu → kompres', () => {
    expect(namaGambar('KTP.jpg', 'jpg', 'png', { targetKb: null, lebarBaru: null })).toBe('KTP-konversi.png');
    expect(namaGambar('KTP.jpg', 'jpg', 'pdf', { targetKb: null, lebarBaru: 1200 })).toBe('KTP-konversi.pdf');
    expect(namaGambar('KTP.jpg', 'jpg', 'jpg', { targetKb: null, lebarBaru: 1200 })).toBe('KTP-1200px.jpg');
    expect(namaGambar('IMG 001.JPG', 'jpg', 'jpg', { targetKb: null, lebarBaru: null })).toBe('IMG 001-kompres.jpg');
  });
  it('akhiran lama tidak berlipat; nama tanpa ekstensi; titik di tengah nama tetap', () => {
    expect(namaGambar('KTP-kompres-200kb.jpg', 'jpg', 'jpg', { targetKb: 100, lebarBaru: null })).toBe('KTP-kompres-100kb.jpg');
    expect(namaGambar('KTP-1200px-konversi.png', 'png', 'jpg', { targetKb: null, lebarBaru: null })).toBe('KTP-konversi.jpg');
    expect(namaGambar('foto', 'jpg', 'jpg', { targetKb: null, lebarBaru: null })).toBe('foto-kompres.jpg');
    expect(namaGambar('a.b.png', 'png', 'jpg', { targetKb: null, lebarBaru: null })).toBe('a.b-konversi.jpg');
  });
  it('karakter terlarang Windows diganti tanda hubung; huruf non-Latin dan spasi tetap', () => {
    expect(namaGambar('Ijazah: SMA é/2020?.jpg', 'jpg', 'jpg', { targetKb: null, lebarBaru: null })).toBe('Ijazah- SMA é-2020--kompres.jpg');
  });
});

describe('namaPdf', () => {
  it('kompres PDF: target hanya ditulis bila tercapai', () => {
    expect(namaPdf('scan.pdf', 'pdf', 200)).toBe('scan-kompres-200kb.pdf');
    expect(namaPdf('scan.pdf', 'pdf', null)).toBe('scan-kompres.pdf');
  });
  it('PDF ke banyak gambar → ZIP "gambar", dengan target per halaman bila ada', () => {
    expect(namaPdf('scan.pdf', 'zip', null)).toBe('scan-gambar.zip');
    expect(namaPdf('scan.pdf', 'zip', 200)).toBe('scan-gambar-200kb.zip');
  });
});

describe('namaGabung', () => {
  it('nama file pertama + gabung; dikompres + target bila tercapai', () => {
    expect(namaGabung('KTP.jpg', { dikompres: false, targetKb: null })).toBe('KTP-gabung.pdf');
    expect(namaGabung('KTP.jpg', { dikompres: true, targetKb: 100 })).toBe('KTP-gabung-kompres-100kb.pdf');
    expect(namaGabung('KTP-gabung.pdf', { dikompres: true, targetKb: null })).toBe('KTP-gabung-kompres.pdf');
  });
  it('nama pertama kosong (mis. ".pdf") → "dokumen"', () => {
    expect(namaGabung('.pdf', { dikompres: false, targetKb: null })).toBe('dokumen-gabung.pdf');
  });
});

describe('namaHalaman', () => {
  it('nomor 1-based, lebar angka mengikuti jumlah halaman', () => {
    expect(namaHalaman('scan.pdf', 3, 10, 'jpg')).toBe('scan-hal-03.jpg');
    expect(namaHalaman('scan.pdf', 10, 10, 'png')).toBe('scan-hal-10.png');
    expect(namaHalaman('scan.pdf', 7, 120, 'jpg')).toBe('scan-hal-007.jpg');
    expect(namaHalaman('scan.pdf', 1, 1, 'jpg')).toBe('scan-hal-1.jpg');
  });
});

describe('lebarPilihan: akhiran nama mencerminkan pilihan pengguna', () => {
  const asli = { lebar: 8064, tinggi: 6048 };

  it('ukuran asli → null; dimensi dipilih → lebar pilihan', () => {
    expect(lebarPilihan(asli, { mode: 'persen', persen: 100 })).toBeNull();
    expect(lebarPilihan(asli, { mode: 'px', lebar: null, tinggi: null, kunciRasio: true })).toBeNull();
    expect(lebarPilihan(asli, { mode: 'px', lebar: 1200, tinggi: null, kunciRasio: true })).toBe(1200);
    expect(lebarPilihan(asli, { mode: 'persen', persen: 50 })).toBe(4032);
  });

  it('iPhone 48 MP diperkecil otomatis di ios, tanpa target, format sama → "-kompres", bukan "-4729px"', () => {
    const resizePengguna = { mode: 'persen', persen: 100 } as const;
    const s = sesuaikanResize(asli, resizePengguna, 'ios');
    expect(s.ok && s.diperkecil).toBe(true);
    const nama = namaGambar('foto.jpg', 'jpg', 'jpg', { targetKb: null, lebarBaru: lebarPilihan(asli, resizePengguna) });
    expect(nama).toBe('foto-kompres.jpg');
  });
});
