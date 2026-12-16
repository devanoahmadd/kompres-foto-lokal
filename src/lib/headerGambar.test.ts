import { describe, expect, it } from 'vitest';
import { butuhRotasi, ukuranDariHeader } from './headerGambar';

const be16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];

function png(lebar: number, tinggi: number, ...chunk: number[][]) {
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...be32(13), 0x49, 0x48, 0x44, 0x52, ...be32(lebar), ...be32(tinggi), 8, 6, 0, 0, 0, 0, 0, 0, 0,
    ...chunk.flat(),
  ]);
}

/** Chunk PNG (CRC diisi nol: parser tidak memeriksanya). */
const chunkPng = (nama: string, isi: number[]) => [...be32(isi.length), ...[...nama].map((c) => c.charCodeAt(0)), ...isi, 0, 0, 0, 0];

/** Segmen JPEG: marker + panjang (termasuk 2 byte panjang) + isi. */
const segmen = (marker: number, isi: number[]) => [0xff, marker, ...be16(isi.length + 2), ...isi];
const sof = (marker: number, lebar: number, tinggi: number) => segmen(marker, [8, ...be16(tinggi), ...be16(lebar), 3, 1, 0x22, 0]);

/** APP1 Exif dengan satu tag Orientation, little- atau big-endian. */
function app1Orientasi(nilai: number, endian: 'II' | 'MM') {
  const u16 = (n: number) => (endian === 'II' ? [n & 0xff, n >> 8] : be16(n));
  const u32 = (n: number) => (endian === 'II' ? [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, n >>> 24] : be32(n));
  const tiff = [
    ...(endian === 'II' ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8),
    ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(nilai), 0, 0, ...u32(0),
  ];
  return segmen(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]);
}

const jpeg = (...bagian: number[][]) => new Uint8Array([0xff, 0xd8, ...bagian.flat()]);

describe('ukuranDariHeader', () => {
  it('PNG: membaca IHDR', () => {
    expect(ukuranDariHeader(png(4000, 3000))).toEqual({ lebar: 4000, tinggi: 3000 });
  });

  it('JPEG: melewati APP1 besar lalu membaca SOF0', () => {
    const app1Besar = segmen(0xe1, new Array(64_000).fill(0));
    expect(ukuranDariHeader(jpeg(app1Besar, sof(0xc0, 1920, 1080)))).toEqual({ lebar: 1920, tinggi: 1080 });
  });

  it('JPEG: DHT (C4) bukan SOF; SOF2 progresif dibaca', () => {
    expect(ukuranDariHeader(jpeg(segmen(0xc4, [0, 1, 2]), sof(0xc2, 800, 600)))).toEqual({ lebar: 800, tinggi: 600 });
  });

  it.each(['II', 'MM'] as const)('JPEG: Orientation 6 (%s) menukar lebar dan tinggi', (endian) => {
    expect(ukuranDariHeader(jpeg(app1Orientasi(6, endian), sof(0xc0, 4000, 3000)))).toEqual({ lebar: 3000, tinggi: 4000 });
  });

  it('JPEG: Orientation 1 tidak menukar', () => {
    expect(ukuranDariHeader(jpeg(app1Orientasi(1, 'II'), sof(0xc0, 4000, 3000)))).toEqual({ lebar: 4000, tinggi: 3000 });
  });

  it('PNG dengan chunk eXIf → null (orientasi diserahkan ke decode di worker)', () => {
    expect(ukuranDariHeader(png(400, 200, chunkPng('eXIf', [0x4d, 0x4d, 0, 42]), chunkPng('IDAT', [1])))).toBeNull();
  });

  it('PNG tanpa eXIf sebelum IDAT → dimensi IHDR', () => {
    expect(ukuranDariHeader(png(400, 200, chunkPng('pHYs', [0, 0, 0, 0, 0, 0, 0, 0, 0]), chunkPng('IDAT', [1])))).toEqual({
      lebar: 400,
      tinggi: 200,
    });
  });

  it('data terpotong atau tidak dikenal → null', () => {
    expect(ukuranDariHeader(png(10, 10).slice(0, 20))).toBeNull();
    expect(ukuranDariHeader(jpeg(segmen(0xe1, new Array(100).fill(0))).slice(0, 50))).toBeNull();
    expect(ukuranDariHeader(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe('butuhRotasi (gambar yang tidak boleh ditanam mentah ke PDF)', () => {
  it('JPEG dengan Orientation selain 1 → true', () => {
    expect(butuhRotasi(jpeg(app1Orientasi(6, 'II'), sof(0xc0, 40, 30)))).toBe(true);
    expect(butuhRotasi(jpeg(app1Orientasi(3, 'MM'), sof(0xc0, 40, 30)))).toBe(true);
  });
  it('JPEG tanpa EXIF atau Orientation 1 → false', () => {
    expect(butuhRotasi(jpeg(sof(0xc0, 40, 30)))).toBe(false);
    expect(butuhRotasi(jpeg(app1Orientasi(1, 'II'), sof(0xc0, 40, 30)))).toBe(false);
  });
  it('PNG dengan eXIf → true; tanpa → false', () => {
    expect(butuhRotasi(png(4, 2, chunkPng('eXIf', [0x4d, 0x4d, 0, 42]), chunkPng('IDAT', [1])))).toBe(true);
    expect(butuhRotasi(png(4, 2, chunkPng('IDAT', [1])))).toBe(false);
  });
});
