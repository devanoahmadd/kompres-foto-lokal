import { describe, expect, it } from 'vitest';
import type { OpsiGambar } from '../lib/alur';
import type { Dimensi } from '../lib/dimensi';
import { opsiDecode, prosesGambar, type Kanvas } from './prosesGambar';

type Catatan = { dimensi?: Dimensi; latar?: string | null; mime?: string; kualitas?: number | undefined };

function kanvasPalsu(catatan: Catatan, tipeKeluar?: string) {
  return (d: Dimensi): Kanvas => {
    catatan.dimensi = d;
    return {
      gambar: (_s, _d, latar) => {
        catatan.latar = latar;
      },
      encode: async (mime, kualitas) => {
        catatan.mime = mime;
        catatan.kualitas = kualitas;
        return new Blob(['data'], { type: tipeKeluar ?? mime });
      },
    };
  };
}

const bitmap = { width: 4000, height: 3000 } as ImageBitmap;
const opsi = (o: Partial<OpsiGambar>): OpsiGambar => ({
  format: 'jpg',
  kualitas: 0.85,
  resize: { mode: 'persen', persen: 50 },
  targetKb: null,
  ...o,
});

describe('prosesGambar', () => {
  it('memakai dimensi dari hitungDimensi', async () => {
    const c: Catatan = {};
    const r = await prosesGambar(bitmap, opsi({}), kanvasPalsu(c));
    expect(c.dimensi).toEqual({ lebar: 2000, tinggi: 1500 });
    expect(r.dimensi).toEqual({ lebar: 2000, tinggi: 1500 });
  });

  it('JPG: image/jpeg dengan kualitas dan latar putih', async () => {
    const c: Catatan = {};
    await prosesGambar(bitmap, opsi({ format: 'jpg', kualitas: 0.7 }), kanvasPalsu(c));
    expect(c).toMatchObject({ mime: 'image/jpeg', kualitas: 0.7, latar: '#FFFFFF' });
  });

  it('PNG: tanpa kualitas dan tanpa latar', async () => {
    const c: Catatan = {};
    await prosesGambar(bitmap, opsi({ format: 'png' }), kanvasPalsu(c));
    expect(c.mime).toBe('image/png');
    expect(c.kualitas).toBeUndefined();
    expect(c.latar).toBeNull();
  });

  it('WebP: dengan kualitas, tanpa latar', async () => {
    const c: Catatan = {};
    await prosesGambar(bitmap, opsi({ format: 'webp', kualitas: 0.6 }), kanvasPalsu(c));
    expect(c).toMatchObject({ mime: 'image/webp', kualitas: 0.6, latar: null });
  });

  it('galat jelas bila browser tidak mendukung format', async () => {
    await expect(prosesGambar(bitmap, opsi({ format: 'webp' }), kanvasPalsu({}, 'image/png'))).rejects.toThrow(
      'Format WEBP tidak didukung browser ini',
    );
  });
});

describe('decode hemat memori', () => {
  it('prosesGambar memakai dimensiAsli bila bitmap sudah di-decode lebih kecil', async () => {
    const c: Catatan = {};
    const kecil = { width: 2000, height: 1500 } as ImageBitmap;
    const r = await prosesGambar(kecil, opsi({}), kanvasPalsu(c), { lebar: 4000, tinggi: 3000 });
    expect(r.dimensi).toEqual({ lebar: 2000, tinggi: 1500 });
  });

  it('opsiDecode meminta decode langsung ke ukuran hasil bila lebih kecil', () => {
    expect(opsiDecode({ lebar: 4000, tinggi: 3000 }, { mode: 'persen', persen: 50 })).toEqual({
      imageOrientation: 'from-image',
      resizeWidth: 2000,
      resizeHeight: 1500,
      resizeQuality: 'high',
    });
    expect(opsiDecode({ lebar: 4000, tinggi: 3000 }, { mode: 'persen', persen: 100 })).toEqual({ imageOrientation: 'from-image' });
  });
});

describe('prosesGambar dengan target ukuran', () => {
  /** Kanvas palsu: ukuran hasil = lebar × tinggi × kualitas / 10 byte. */
  const kanvasUkuran = (dipakai: Dimensi[]) => (d: Dimensi): Kanvas => ({
    gambar: () => {},
    encode: async (mime, q) => {
      dipakai.push(d);
      return new Blob([new Uint8Array(Math.round((d.lebar * d.tinggi * (q ?? 1)) / 10))], { type: mime });
    },
  });

  it('JPG target 200 KB: hasil di bawah 204800 byte dan setiap langkah dilaporkan', async () => {
    const langkah: number[] = [];
    const r = await prosesGambar(bitmap, opsi({ targetKb: 200 }), kanvasUkuran([]), undefined, (l) => langkah.push(l.ukuran));
    expect(r.blob.size).toBeLessThan(200 * 1024);
    expect(r.kualitas).not.toBeNull();
    expect(langkah.length).toBe(r.langkah);
    expect(langkah.length).toBeGreaterThan(1);
  });

  it('PNG target: dimensi diperkecil, kualitas null', async () => {
    const r = await prosesGambar(bitmap, opsi({ format: 'png', targetKb: 100 }), kanvasUkuran([]));
    expect(r.blob.size).toBeLessThan(100 * 1024);
    expect(r.kualitas).toBeNull();
    expect(r.dimensi.lebar).toBeLessThan(2000);
  });

  it('tanpa target: perilaku lama, kualitas dari opsi dan 0 langkah', async () => {
    const r = await prosesGambar(bitmap, opsi({ kualitas: 0.6 }), kanvasUkuran([]));
    expect(r).toMatchObject({ kualitas: 0.6, langkah: 0 });
  });
});

// JPEG 1×1 valid (baseline) agar pdf-lib bisa membaca header SOF-nya.
const JPEG_1PX = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  ),
  (c) => c.charCodeAt(0),
);

/** Kanvas palsu yang mengembalikan JPEG valid; ukurannya diperbesar sesuai kualitas agar target bisa diuji. */
function kanvasJpeg(catatan: Catatan) {
  return (d: Dimensi): Kanvas => {
    catatan.dimensi = d;
    return {
      gambar: (_s, _d, latar) => {
        catatan.latar = latar;
      },
      encode: async (mime, kualitas) => {
        catatan.mime = mime;
        const isi = new Uint8Array(Math.round((kualitas ?? 1) * 400_000) + JPEG_1PX.length);
        isi.set(JPEG_1PX);
        return new Blob([isi], { type: mime });
      },
    };
  };
}

describe('prosesGambar: gambar → PDF', () => {
  it('PDF berisi satu halaman JPEG berlatar putih, ukuran halaman 0,75 × piksel', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const c: Catatan = {};
    const r = await prosesGambar(bitmap, opsi({ format: 'pdf' }), kanvasJpeg(c));
    expect(c.mime).toBe('image/jpeg');
    expect(c.latar).toBe('#FFFFFF');
    expect(r.blob.type).toBe('application/pdf');
    const bytes = new Uint8Array(await r.blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 1500, height: 1125 });
    expect(r.pratinjau?.type).toBe('image/jpeg');
  });

  it('target ukuran diukur pada file PDF akhir', async () => {
    const r = await prosesGambar(bitmap, opsi({ format: 'pdf', targetKb: 200 }), kanvasJpeg({}));
    expect(r.blob.type).toBe('application/pdf');
    expect(r.blob.size).toBeLessThan(200 * 1024);
    expect(r.kualitas).not.toBeNull();
  });
});

describe('prosesGambar: PDF tanpa metadata', () => {
  it('tidak menulis Producer/Creator/tanggal', async () => {
    const r = await prosesGambar(bitmap, opsi({ format: 'pdf' }), kanvasJpeg({}));
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.load(await r.blob.arrayBuffer(), { updateMetadata: false });
    expect([pdf.getProducer(), pdf.getCreator(), pdf.getCreationDate()]).toEqual([undefined, undefined, undefined]);
  });
});

describe('prosesGambar: kanvas dilepas', () => {
  it('kanvas lama dilepas saat dimensi berganti, dan kanvas terakhir dilepas di akhir', async () => {
    const dibuat: Dimensi[] = [];
    const dilepas: Dimensi[] = [];
    const buat = (d: Dimensi): Kanvas => {
      dibuat.push(d);
      return {
        gambar: () => {},
        encode: async (mime, q) => new Blob([new Uint8Array(Math.round((d.lebar * d.tinggi * (q ?? 1)) / 10))], { type: mime }),
        lepas: () => dilepas.push(d),
      };
    };
    await prosesGambar(bitmap, opsi({ format: 'png', targetKb: 100 }), buat);
    expect(dibuat.length).toBeGreaterThan(1);
    expect(dilepas).toEqual(dibuat);
  });

  it('kanvas tetap dilepas bila encode gagal', async () => {
    let lepas = 0;
    const buat = (): Kanvas => ({
      gambar: () => {},
      encode: async () => new Blob(['x'], { type: 'image/png' }),
      lepas: () => lepas++,
    });
    await expect(prosesGambar(bitmap, opsi({ format: 'webp' }), buat)).rejects.toThrow('WEBP');
    expect(lepas).toBe(1);
  });
});
