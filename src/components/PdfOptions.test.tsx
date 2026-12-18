import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { opsiPdfAwal, type OpsiPdf } from '../lib/pdf';
import PdfOptions from './PdfOptions';
import { semuaLegendPunyaTanya } from '../test/legendUji';

const render = (o: Partial<OpsiPdf> = {}, halaman = 10) =>
  renderToString(<PdfOptions opsi={{ ...opsiPdfAwal(), ...o }} halaman={halaman} nonaktif={false} onUbah={() => {}} />);

describe('PdfOptions', () => {
  it('format JPG/PNG dan 5 pilihan DPI; DPI 150 terpilih', () => {
    const html = render();
    for (const f of ['JPG', 'PNG']) expect(html).toContain(`>${f}<`);
    expect(html).not.toContain('>WebP<');
    for (const d of [72, 96, 150, 200, 300]) expect(html).toContain(`>${d}<`);
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="150"/);
  });

  it('banyak halaman → info ZIP; satu halaman → satu file', () => {
    expect(render({}, 10)).toContain('10 halaman → ZIP berisi 10 file');
    expect(render({}, 1)).toContain('1 halaman → 1 file');
  });

  it('target ukuran per halaman memakai kontrol yang sama', () => {
    const html = render({ targetKb: 200 });
    expect(html).toContain('Target maksimum per halaman');
    expect(html).not.toContain('Kualitas');
    expect(render({ format: 'png' })).not.toContain('Kualitas');
  });

  it('tombol fisik, bukan pill; setiap input berlabel', () => {
    const html = render({ targetKb: 200 });
    expect(html).toContain('pilihan-fisik');
    expect(html).not.toContain('pilihan-chip');
    const ids = [...html.matchAll(/<input[^>]*id="([^"]+)"/g)].map((m) => m[1]);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
  });
});

describe('PdfOptions: panel instrumen', () => {
  const html = renderToString(<PdfOptions opsi={opsiPdfAwal()} halaman={3} nonaktif={false} onUbah={() => {}} />);
  it('grup format berjudul "Ubah ke"', () => {
    expect(html).toContain('>Ubah ke</span>');
  });
  it('DPI terpilih tampil di layar digital', () => {
    expect(html).toContain('class="layar-digital"');
    expect(html).toContain('>150<');
    expect(html).toContain('>DPI<');
  });
  it('grup DPI dinamai dari judulnya, bukan dari tombol ?', () => {
    const id = /<span id="([^"]+)">Resolusi \(DPI\)<\/span>/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`aria-labelledby="${id}"`);
  });
});

describe('PdfOptions: kompres PDF', () => {
  const pdf = (o: Partial<OpsiPdf> = {}, halaman = 3) =>
    renderToString(
      <PdfOptions opsi={{ ...opsiPdfAwal(), format: 'pdf', ...o }} halaman={halaman} ukuranAsli={2_000_000} nonaktif={false} onUbah={() => {}} />,
    );

  it('"Ubah ke" punya pilihan PDF; info jadi 1 PDF', () => {
    expect(render()).toContain('>PDF<');
    expect(pdf()).toContain('3 halaman → 1 PDF lebih kecil');
  });

  it('kalimat soal target di penjelas hanya muncul bila "Batasi ukuran" aktif', () => {
    expect(pdf({ targetKb: 200 })).toContain('Ukurannya belum tentu di bawah target.');
    const penjelas = (html: string) => /id="[^"]*-mode-bantu">([^<]*)</.exec(html)?.[1] ?? '';
    const tanpaTeks = penjelas(pdf({ targetKb: null }));
    expect(tanpaTeks).toBe('Tulisan tetap tajam dan bisa disalin. Cocok untuk CV atau dokumen digital.');
    expect(tanpaTeks).not.toContain('target');
    expect(pdf({ targetKb: 200, modeKompres: 'raster' })).toContain('jadi hasilnya pasti di bawah target.');
    const tanpa = pdf({ targetKb: null, modeKompres: 'raster' });
    expect(tanpa).toContain('Setiap halaman dijadikan gambar.');
    expect(penjelas(tanpa)).not.toContain('target');
  });

  it('dua cara kompres sebagai radio titik LED berpenjelas; "Utamakan teks" terpilih awal', () => {
    const html = pdf();
    expect(html).toMatch(/<div class="tuas"><span><input[^>]*value="teks"/);
    expect(html).toContain('Tulisan tetap tajam dan bisa disalin.');
    expect(html).toContain('>Cara kompres</span>');
    expect(html).toContain('>Utamakan teks<');
    expect(html).toContain('>Utamakan ukuran<');
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="teks"/);
    const id = /<fieldset[^>]*aria-describedby="([^"]+)"[^>]*>\s*<legend><span[^>]*>Cara kompres/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}"`);
  });

  it('pilihan warna (Warna / Abu-abu / Dokumen hitam-putih) hanya untuk mode raster', () => {
    expect(pdf()).not.toContain('>Abu-abu<');
    const html = pdf({ modeKompres: 'raster' });
    expect(html).toMatch(/>Warna<\/span><button/);
    for (const l of ['Warna', 'Abu-abu', 'Dokumen hitam-putih']) expect(html).toContain(`>${l}</label>`);
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*checked=""[^>]*value="warna"/);
    expect(html).not.toContain('Teks paling tajam');
  });

  it('Dokumen hitam-putih terpilih → keterangan tampil dan terhubung ke pilihan', () => {
    const html = pdf({ modeKompres: 'raster', warna: 'dokumen' });
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="dokumen"/);
    expect(html).toContain('Teks paling tajam dan file paling kecil. Foto (mis. wajah di KTP) jadi hitam-putih kasar.');
    const id = /<fieldset[^>]*aria-describedby="([^"]+)"[^>]*>\s*<legend><span[^>]*>Warna/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}"`);
  });

  it('DPI hanya untuk raster tanpa target; target memakai label file utuh', () => {
    expect(pdf()).not.toContain('Resolusi (DPI)');
    expect(pdf({ modeKompres: 'raster' })).toContain('Resolusi (DPI)');
    expect(pdf({ modeKompres: 'raster', targetKb: 100 })).not.toContain('Resolusi (DPI)');
    const html = pdf({ targetKb: 100 });
    expect(html).toContain('Target maksimum file');
    expect(html).not.toContain('per halaman');
  });

  it('kualitas tersedia untuk kompres tanpa target', () => {
    expect(pdf()).toContain('Kualitas');
  });
});

describe('PdfOptions — panduan "?"', () => {
  it('setiap pilihan punya tombol ?, termasuk mode kompres dan warna', () => {
    expect(semuaLegendPunyaTanya(render())).toBe(true);
    const kompres = render({ format: 'pdf', modeKompres: 'raster', targetKb: 200 });
    expect(semuaLegendPunyaTanya(kompres)).toBe(true);
    for (const j of ['Ubah ke', 'Cara kompres', 'Warna', 'Ukuran file']) expect(kompres).toContain(`aria-label="Penjelasan ${j}"`);
    expect(render()).toContain('aria-label="Penjelasan Resolusi (DPI)"');
  });

  it('keterangan DPI yang dobel dengan "?" dihapus', () => {
    expect(render()).not.toContain('150 cukup untuk dibaca di layar');
  });
});

describe('PdfOptions — "?" Warna tetap aktif', () => {
  it('fieldset Warna tidak bersarang di fieldset Cara kompres (agar ? di legend-nya tidak ikut nonaktif)', () => {
    const html = renderToString(
      <PdfOptions opsi={{ ...opsiPdfAwal(), format: 'pdf', modeKompres: 'raster' }} halaman={1} nonaktif onUbah={() => {}} />,
    );
    const id = /<span id="([^"]+)">Warna<\/span>/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`</fieldset><fieldset disabled="" aria-labelledby="${id}"`);
  });
});
