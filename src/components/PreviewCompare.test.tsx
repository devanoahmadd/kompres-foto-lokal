import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { labelPerubahan } from '../lib/labelPerubahan';
import PreviewCompare from './PreviewCompare';

const props = {
  asliUrl: 'blob:asli',
  hasilUrl: 'blob:hasil',
  dimensiAsli: { lebar: 4000, tinggi: 3000 },
  ukuranAsli: 4 * 1024 * 1024,
  ukuranHasil: 1024 * 1024,
  dimensiHasil: { lebar: 2000, tinggi: 1500 },
};

describe('labelPerubahan', () => {
  it('mengecil → persen negatif', () => {
    expect(labelPerubahan(4_000_000, 1_000_000)).toBe('-75%');
  });

  it('membesar → ditandai lebih besar', () => {
    expect(labelPerubahan(100_000, 112_000)).toBe('+12% lebih besar');
  });

  it('sama → 0%', () => {
    expect(labelPerubahan(1000, 1000)).toBe('0%');
  });
});

describe('PreviewCompare', () => {
  const html = renderToString(<PreviewCompare {...props} />);

  it('bingkai mengikuti rasio foto asli', () => {
    expect(html).toContain('aspect-ratio:4000 / 3000');
  });

  it('penggeser berlabel', () => {
    expect(html).toContain('type="range"');
    expect(html).toContain('Geser untuk membandingkan');
  });

  it('menampilkan ukuran kedua sisi dan perubahan', () => {
    expect(html).toContain('4 MB');
    expect(html).toContain('1 MB');
    expect(html).toContain('-75%');
  });

  it('tanpa hasil → hanya foto asli', () => {
    const h = renderToString(<PreviewCompare {...props} hasilUrl={null} ukuranHasil={null} dimensiHasil={null} />);
    expect(h).not.toContain('blob:hasil');
    expect(h).not.toContain('type="range"');
  });
});

describe('PreviewCompare: PDF', () => {
  it('keterangan halaman menggantikan dimensi; teks alt menyebut halaman 1', () => {
    const html = renderToString(
      <PreviewCompare {...props} keteranganAsli="10 halaman" keteranganHasil="ZIP, 10 file" altAsli="Halaman 1 PDF asli" altHasil="Halaman 1 hasil" />,
    );
    expect(html).toContain('10 halaman');
    expect(html).toContain('ZIP, 10 file');
    expect(html).toContain('alt="Halaman 1 PDF asli"');
    expect(html).toContain('alt="Halaman 1 hasil"');
    expect(html).not.toContain('4000 × 3000');
  });
});

describe('PreviewCompare: animasi area kerja', () => {
  it('garis pindai saat memproses', () => {
    expect(renderToString(<PreviewCompare {...props} hasilUrl={null} ukuranHasil={null} dimensiHasil={null} memindai />)).toContain('class="garis-pindai"');
    expect(renderToString(<PreviewCompare {...props} />)).not.toContain('garis-pindai');
  });

  it('bar ukuran: asli penuh, hasil sesuai rasio', () => {
    const html = renderToString(<PreviewCompare {...props} />);
    expect(html).toMatch(/class="bar-ukuran asli"[^>]*style="[^"]*--isi:1/);
    expect(html).toMatch(/class="bar-ukuran hasil"[^>]*style="[^"]*--isi:0.25/);
  });
});

describe('PreviewCompare: struktur daftar valid', () => {
  it('di dalam <dl> hanya ada div berisi dt/dd (bar ukuran di dalam dd)', () => {
    const html = renderToString(<PreviewCompare {...props} />);
    const dl = /<dl[^>]*>([\s\S]*)<\/dl>/.exec(html)?.[1] ?? '';
    const anakDiv = [...dl.matchAll(/<div>([\s\S]*?)<\/div>/g)].map((m) => m[1] ?? '');
    expect(anakDiv.length).toBeGreaterThan(0);
    for (const isi of anakDiv) expect(isi.replace(/<(dt|dd)[^>]*>[\s\S]*?<\/\1>/g, '')).toBe('');
  });
});

describe('PreviewCompare: angka hasil menghitung turun', () => {
  it('angka hasil yang dibaca pembaca layar selalu nilai akhir', () => {
    const html = renderToString(<PreviewCompare {...props} />);
    const dd = /<dt>Hasil<\/dt><dd class="angka sinyal">([\s\S]*?)<\/dd>/.exec(html)?.[1] ?? '';
    // Teks untuk pembaca layar: nilai akhir. Angka berjalan disembunyikan dari pembaca layar.
    expect(dd).toContain('<span class="visual-tersembunyi">1 MB</span>');
    expect(dd).toMatch(/<span aria-hidden="true"[^>]*>[^<]+<\/span>/);
    expect(dd.replace(/<span aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')).not.toMatch(/>[^<]*4 MB/);
  });
});
