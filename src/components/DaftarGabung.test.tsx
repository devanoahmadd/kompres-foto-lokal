import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ItemGabung } from '../lib/gabung';
import DaftarGabung from './DaftarGabung';

const item = (id: number, nama: string, jenis: ItemGabung['jenis'], halaman = 1): ItemGabung => ({
  id,
  nama,
  jenis,
  file: new Blob(['x']),
  ukuran: 2048,
  halaman,
  dimensi: { lebar: 595, tinggi: 842 },
  pratinjau: null,
});

const render = (daftar: ItemGabung[], nonaktif = false) =>
  renderToString(
    <DaftarGabung item={daftar} nonaktif={nonaktif} onPindah={() => {}} onPindahKe={() => {}} onHapus={() => {}} onTambah={() => {}} />,
  );

describe('DaftarGabung', () => {
  const html = render([item(1, 'ktp.jpg', 'jpg'), item(2, 'ijazah.pdf', 'pdf', 3), item(3, 'foto.png', 'png')]);

  it('daftar berurutan (ol) berisi nama dan jumlah halaman', () => {
    expect(html).toContain('<ol');
    expect(html.indexOf('ktp.jpg')).toBeLessThan(html.indexOf('ijazah.pdf'));
    expect(html).toContain('3 halaman');
    expect(html).toContain('1 halaman');
  });

  it('tombol naik/turun/hapus menyebut nama file; ujung daftar nonaktif', () => {
    for (const n of ['ktp.jpg', 'ijazah.pdf', 'foto.png']) {
      expect(html).toContain(`aria-label="Hapus ${n}"`);
    }
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Naikkan ktp\.jpg"|<button[^>]*aria-label="Naikkan ktp\.jpg"[^>]*disabled=""/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Turunkan foto\.png"|<button[^>]*aria-label="Turunkan foto\.png"[^>]*disabled=""/);
    expect(html).toContain('aria-label="Turunkan ktp.jpg"');
  });

  it('kartu bisa diseret; tombol Tambah file menerima banyak file', () => {
    expect(html).toContain('draggable="true"');
    expect(html).toContain('>Tambah file<');
    expect(html).toMatch(/<input[^>]*multiple=""/);
  });

  it('nonaktif saat memproses: kartu tidak bisa diseret', () => {
    expect(render([item(1, 'a.pdf', 'pdf'), item(2, 'b.pdf', 'pdf')], true)).not.toContain('draggable="true"');
  });
});

describe('DaftarGabung — panduan "?"', () => {
  it('judul urutan punya tombol ? yang tetap aktif saat nonaktif', () => {
    const html = render([item(1, 'ktp.jpg', 'jpg')], true);
    expect(html).toMatch(/<h2[^>]*>Urutan halaman di PDF hasil<\/h2><button[^>]*aria-label="Penjelasan Urutan halaman"/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Penjelasan/);
  });
});
