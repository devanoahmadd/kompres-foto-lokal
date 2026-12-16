import { describe, expect, it } from 'vitest';
import { UKURAN_GAMBAR_MIN, keRgba, klasifikasiGambar, type InfoGambarPdf } from './gambarPdf';

const dasar: InfoGambarPdf = {
  filter: 'DCTDecode',
  colorSpace: 'DeviceRGB',
  bpc: 8,
  lebar: 1200,
  tinggi: 1600,
  ukuran: 300_000,
  imageMask: false,
  decode: false,
  prediktor: false,
  dipakaiSebagaiMask: false,
  maskWarna: false,
  matte: false,
  orientasiExif: false,
};

describe('klasifikasiGambar', () => {
  it('JPEG RGB/Gray 8 bit → jpeg', () => {
    expect(klasifikasiGambar(dasar)).toBe('jpeg');
    expect(klasifikasiGambar({ ...dasar, colorSpace: 'DeviceGray' })).toBe('jpeg');
  });

  it('Flate RGB/Gray 8 bit tanpa prediktor → flate-rgb / flate-gray', () => {
    expect(klasifikasiGambar({ ...dasar, filter: 'FlateDecode' })).toBe('flate-rgb');
    expect(klasifikasiGambar({ ...dasar, filter: 'FlateDecode', colorSpace: 'DeviceGray' })).toBe('flate-gray');
  });

  it.each<[string, Partial<InfoGambarPdf>]>([
    ['CMYK', { colorSpace: 'DeviceCMYK' }],
    ['Indexed', { colorSpace: 'Indexed' }],
    ['ruang warna tak dikenal', { colorSpace: null }],
    ['16 bit', { bpc: 16 }],
    ['1 bit', { bpc: 1 }],
    ['JPX', { filter: 'JPXDecode' }],
    ['JBIG2', { filter: 'JBIG2Decode' }],
    ['CCITT', { filter: 'CCITTFaxDecode' }],
    ['tanpa filter', { filter: null }],
    ['filter berantai', { filter: 'berantai' }],
    ['kecil', { ukuran: UKURAN_GAMBAR_MIN - 1 }],
    ['ImageMask', { imageMask: true }],
    ['array Decode', { decode: true }],
    ['Flate dengan prediktor', { filter: 'FlateDecode', prediktor: true }],
    ['dipakai sebagai SMask/Mask gambar lain', { dipakaiSebagaiMask: true }],
    ['Mask berbentuk array (color-key)', { maskWarna: true }],
    ['SMask dengan /Matte', { matte: true }],
    ['JPEG dengan orientasi EXIF', { orientasiExif: true }],
  ])('%s → lewati', (_nama, ubah) => {
    expect(klasifikasiGambar({ ...dasar, ...ubah })).toBe('lewati');
  });

  it('batas gambar kecil 10 KB', () => {
    expect(UKURAN_GAMBAR_MIN).toBe(10_240);
    expect(klasifikasiGambar({ ...dasar, ukuran: UKURAN_GAMBAR_MIN })).toBe('jpeg');
  });
});

describe('keRgba', () => {
  it('RGB → RGBA dengan alfa penuh', () => {
    expect([...keRgba(new Uint8Array([1, 2, 3, 4, 5, 6]), 3, 2, 1)]).toEqual([1, 2, 3, 255, 4, 5, 6, 255]);
  });
  it('Gray → RGBA', () => {
    expect([...keRgba(new Uint8Array([9, 200]), 1, 1, 2)]).toEqual([9, 9, 9, 255, 200, 200, 200, 255]);
  });
  it('data kurang dari lebar × tinggi × kanal → galat', () => {
    expect(() => keRgba(new Uint8Array(5), 3, 2, 1)).toThrow('Data gambar terpotong');
  });
});
