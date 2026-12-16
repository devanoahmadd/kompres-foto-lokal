import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Langkah } from '../lib/targetUkuran';
import LayarProses from './LayarProses';

const l = (kualitas: number | null, ukuran: number, lolos: boolean, lebar = 4000): Langkah => ({
  kualitas,
  dimensi: { lebar, tinggi: 3000 },
  ukuran,
  lolos,
});

describe('LayarProses', () => {
  it('menampilkan log langkah: kualitas, ukuran, dan tanda lolos/gagal', () => {
    const html = renderToString(<LayarProses log={[l(0.92, 412 * 1024, false), l(0.486, 150 * 1024, true)]} target={200 * 1024} />);
    expect(html).toContain('kualitas 0,92 → 412 KB ✗');
    expect(html).toContain('kualitas 0,49 → 150 KB ✓');
  });

  it('PNG menampilkan dimensi, bukan kualitas', () => {
    const html = renderToString(<LayarProses log={[l(null, 300 * 1024, false, 3600)]} target={100 * 1024} />);
    expect(html).toContain('3600 × 3000 → 300 KB ✗');
  });

  it('hanya 6 baris terakhir yang tampil', () => {
    const log = Array.from({ length: 9 }, (_, i) => l(0.1 + i / 100, (i + 1) * 1024, false));
    const html = renderToString(<LayarProses log={log} target={100} />);
    expect(html).not.toContain('→ 3 KB');
    expect(html).toContain('→ 4 KB');
    expect(html).toContain('→ 9 KB');
  });

  it('punya progressbar dengan teks yang bisa dibacakan', () => {
    const html = renderToString(<LayarProses log={[l(0.92, 1, false)]} target={200 * 1024} />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuetext="Langkah 1, mencari hasil di bawah 200 KB"');
  });

  it('tanpa target: hanya status memproses', () => {
    const html = renderToString(<LayarProses log={[]} target={null} />);
    expect(html).toContain('Memproses');
    expect(html).toContain('role="progressbar"');
  });

  it('Gabung: tahap gabung menghitung file; awal tahap kompres tanpa angka', () => {
    expect(renderToString(<LayarProses log={[]} target={null} halaman={{ ke: 2, total: 5, satuan: 'file' }} />)).toContain('File 2 dari 5');
    const kompres = renderToString(<LayarProses log={[]} target={null} halaman={{ ke: 0, total: 4, satuan: 'halaman' }} />);
    expect(kompres).toContain('Mengompres hasil gabungan');
    expect(kompres).not.toContain('0 dari 4');
  });

  it('PDF: menampilkan "Halaman 3 dari 10" dan progres bernilai', () => {
    const html = renderToString(<LayarProses log={[]} target={null} halaman={{ ke: 3, total: 10 }} />);
    expect(html).toContain('Halaman 3 dari 10');
    expect(html).toMatch(/aria-valuenow="3"/);
    expect(html).toMatch(/aria-valuemax="10"/);
  });
});
