import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { Dimensi } from '../lib/dimensi';
import { opsiPdfAwal, type OpsiPdf } from '../lib/pdf';
import type { Langkah } from '../lib/targetUkuran';
import { amankanDokumen, prosesPdf, type AlatPdf, type DokumenPdf } from './prosesPdf';

const A4: Dimensi = { lebar: 595, tinggi: 842 };

function dokumen(jumlah: number, ukuran: Dimensi = A4): DokumenPdf & { dirender: { n: number; dimensi: Dimensi }[] } {
  const dirender: { n: number; dimensi: Dimensi }[] = [];
  return {
    jumlahHalaman: jumlah,
    dirender,
    ukuranHalaman: async () => ukuran,
    render: async (n, s) => {
      dirender.push({ n, dimensi: s.dimensi });
      return { width: s.dimensi.lebar, height: s.dimensi.tinggi, close() {} } as unknown as ImageBitmap;
    },
  };
}

function alat(catat: { opsi?: OpsiPdf; progres: [number, number][] } = { progres: [] }): AlatPdf {
  return {
    prosesHalaman: async (bitmap, opsi, onLangkah) => {
      const l: Langkah = { kualitas: 0.5, dimensi: { lebar: bitmap.width, tinggi: bitmap.height }, ukuran: 10, lolos: true };
      onLangkah?.(l);
      const mime = opsi.format === 'png' ? 'image/png' : 'image/jpeg';
      return { blob: new Blob([`hal-${bitmap.width}`], { type: mime }), dimensi: l.dimensi, kualitas: 0.5, langkah: 1 };
    },
    onProgres: (h, total) => catat.progres.push([h, total]),
  };
}

describe('prosesPdf', () => {
  it('1 halaman → satu gambar bernama x-hal-1.jpg pada DPI pilihan', async () => {
    const dok = dokumen(1);
    const r = await prosesPdf(dok, 'x.pdf', opsiPdfAwal(), alat());
    expect(r.nama).toBe('x-hal-1.jpg');
    expect(r.jumlah).toBe(1);
    expect(r.blob.type).toBe('image/jpeg');
    expect(dok.dirender[0]?.dimensi).toEqual({ lebar: 1240, tinggi: 1754 });
    expect(r.dpiTurun).toBe(false);
    expect(r.pratinjau).toBe(r.blob);
    expect(r.dimensi).toEqual({ lebar: 1240, tinggi: 1754 });
  });

  it('3 halaman → ZIP berisi 3 entri berurutan; progres per halaman', async () => {
    const catat = { progres: [] as [number, number][] };
    const r = await prosesPdf(dokumen(3), 'scan.pdf', { ...opsiPdfAwal(), format: 'png' }, alat(catat));
    expect(r.nama).toBe('scan-gambar.zip');
    expect(r.blob.type).toBe('application/zip');
    expect(r.jumlah).toBe(3);
    const zip = await JSZip.loadAsync(await r.blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['scan-hal-1.png', 'scan-hal-2.png', 'scan-hal-3.png']);
    expect(catat.progres.filter(([, t]) => t === 3).map(([h]) => h)).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(r.pratinjau.type).toBe('image/png');
    expect(r.dimensi).toEqual({ lebar: 1240, tinggi: 1754 });
  });

  it('lebih dari 200 halaman → galat batas', async () => {
    await expect(prosesPdf(dokumen(201), 'x.pdf', opsiPdfAwal(), alat())).rejects.toThrow('PDF terlalu banyak halaman (maks 200)');
  });

  it('opsi kualitas dan target diteruskan ke tiap halaman, tanpa resize', async () => {
    let diterima: unknown = null;
    const a = alat();
    const r = await prosesPdf(dokumen(1), 'x.pdf', { ...opsiPdfAwal(), targetKb: 100, kualitas: 0.6 }, {
      ...a,
      prosesHalaman: (b, o, l) => ((diterima = o), a.prosesHalaman(b, o, l)),
    });
    expect(diterima).toEqual({ format: 'jpg', kualitas: 0.6, targetKb: 100, resize: { mode: 'persen', persen: 100 } });
    expect(r.jumlah).toBe(1);
  });

  it('halaman raksasa: DPI diturunkan dan dilaporkan', async () => {
    const r = await prosesPdf(dokumen(1, { lebar: 2384, tinggi: 3370 }), 'a0.pdf', { ...opsiPdfAwal(), dpi: 300 }, alat());
    expect(r.dpiTurun).toBe(true);
  });

  it('ios: halaman yang melebihi batas kanvas pada DPI terpilih → pesan jelas, tanpa render', async () => {
    // A3 (842×1191 pt) pada 300 DPI = 3508×4963 ≈ 17,4 MP > 16.777.216 piksel kanvas iOS.
    const dok = dokumen(1, { lebar: 842, tinggi: 1191 });
    await expect(prosesPdf(dok, 'a3.pdf', { ...opsiPdfAwal(), dpi: 300 }, alat(), 'ios')).rejects.toThrow(
      /^Ukuran hasil terlalu besar untuk perangkat ini\. Kecilkan ukuran hasil\.$/,
    );
    expect(dok.dirender).toEqual([]);
  });

  it('ios: halaman yang muat tetap diproses; desktop tidak berubah', async () => {
    expect((await prosesPdf(dokumen(1), 'x.pdf', { ...opsiPdfAwal(), dpi: 300 }, alat(), 'ios')).jumlah).toBe(1);
    const a3 = { lebar: 842, tinggi: 1191 };
    expect((await prosesPdf(dokumen(1, a3), 'a3.pdf', { ...opsiPdfAwal(), dpi: 300 }, alat(), 'desktop')).jumlah).toBe(1);
  });
});

describe('amankanDokumen', () => {
  it('galat pdf.js dari getPage/render dipetakan ke pesan pengguna', async () => {
    const rusak: DokumenPdf = {
      jumlahHalaman: 1,
      ukuranHalaman: async () => {
        throw new Error('Invalid page request.');
      },
      render: async () => {
        throw Object.assign(new Error('Bad FCHECK in flate stream'), { name: 'FormatError' });
      },
    };
    const aman = amankanDokumen(rusak);
    await expect(aman.ukuranHalaman(1)).rejects.toThrow(/^PDF rusak atau tidak bisa dibaca$/);
    await expect(aman.render(1, { skala: 1, dpiNyata: 72, dimensi: A4 })).rejects.toThrow(/^PDF rusak atau tidak bisa dibaca$/);
  });

  it('dokumen tanpa halaman → pesan jelas', () => {
    expect(() => amankanDokumen(dokumen(0))).toThrow('PDF tidak punya halaman');
  });
});

describe('pakaiKanvasRender', () => {
  it('tanpa target ukuran: bitmap halaman langsung dipakai untuk encode (tanpa kanvas kedua)', async () => {
    const { pakaiKanvasRender } = await import('./prosesPdf');
    expect(pakaiKanvasRender({ ...opsiPdfAwal(), targetKb: null })).toBe(true);
    // Dengan target, dimensi bisa diperkecil sehingga bitmap sumber masih dibutuhkan.
    expect(pakaiKanvasRender({ ...opsiPdfAwal(), targetKb: 200 })).toBe(false);
  });
});
