import { describe, expect, it } from 'vitest';
import { BATAS_MEGAPIKSEL, BATAS_UKURAN, deteksiJenis, periksaDimensiHasil, periksaFile } from './jenisFile';

const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

describe('deteksiJenis', () => {
  it('mengenali JPG, PNG, dan PDF dari byte awal', () => {
    expect(deteksiJenis(JPG)).toBe('jpg');
    expect(deteksiJenis(PNG)).toBe('png');
    expect(deteksiJenis(PDF)).toBe('pdf');
  });

  it('menolak jenis lain atau data kosong', () => {
    expect(deteksiJenis(GIF)).toBeNull();
    expect(deteksiJenis(new Uint8Array())).toBeNull();
    expect(deteksiJenis(new TextEncoder().encode('halo dunia'))).toBeNull();
  });
});

describe('periksaFile', () => {
  it('menolak file di atas 50 MB', () => {
    expect(BATAS_UKURAN).toBe(50 * 1024 * 1024);
    expect(periksaFile({ size: 51 * 1024 * 1024 }, JPG)).toEqual({
      ok: false,
      pesan: 'File terlalu besar (maks 50 MB)',
    });
  });

  it('menerima PDF', () => {
    expect(periksaFile({ size: 1000 }, PDF)).toEqual({ ok: true, jenis: 'pdf' });
  });

  it('menolak selain JPG/PNG', () => {
    expect(periksaFile({ size: 1000 }, GIF)).toEqual({ ok: false, pesan: 'Hanya JPG, PNG, atau PDF' });
  });

  it('menerima JPG dan PNG', () => {
    expect(periksaFile({ size: 1024 * 1024 }, JPG)).toEqual({ ok: true, jenis: 'jpg' });
    expect(periksaFile({ size: 10 }, PNG)).toEqual({ ok: true, jenis: 'png' });
  });
});

describe('periksaFile: batas megapiksel', () => {
  it('BATAS_MEGAPIKSEL adalah 200 MP', () => {
    expect(BATAS_MEGAPIKSEL).toBe(200_000_000);
  });

  it('menolak foto di atas 200 MP dari dimensi header', () => {
    expect(periksaFile({ size: 1000 }, PNG, { lebar: 15000, tinggi: 15000 })).toEqual({
      ok: false,
      pesan: 'Foto terlalu besar (maks 200 MP)',
    });
  });

  it('menerima foto ponsel 200 MP dan header yang tidak terbaca', () => {
    expect(periksaFile({ size: 1000 }, JPG, { lebar: 16320, tinggi: 12240 })).toEqual({ ok: true, jenis: 'jpg' });
    expect(periksaFile({ size: 1000 }, JPG, null)).toEqual({ ok: true, jenis: 'jpg' });
  });
});

describe('periksaFile: batas per perangkat', () => {
  it('foto 48 MP iPhone (8064×6048) diterima di ios', () => {
    expect(periksaFile({ size: 1000 }, JPG, { lebar: 8064, tinggi: 6048 }, 'ios')).toEqual({ ok: true, jenis: 'jpg' });
  });

  it('60 MP di ios ditolak dengan batas 50 MP', () => {
    expect(periksaFile({ size: 1000 }, JPG, { lebar: 10000, tinggi: 6000 }, 'ios')).toEqual({
      ok: false,
      pesan: 'Foto terlalu besar untuk perangkat ini (maks 50 MP)',
    });
  });

  it('di atas 64 MP di android ditolak dengan batas 64 MP', () => {
    expect(periksaFile({ size: 1000 }, JPG, { lebar: 10000, tinggi: 7000 }, 'android')).toEqual({
      ok: false,
      pesan: 'Foto terlalu besar untuk perangkat ini (maks 64 MP)',
    });
  });

  it('60 MP di desktop diterima', () => {
    expect(periksaFile({ size: 1000 }, JPG, { lebar: 10000, tinggi: 6000 }, 'desktop')).toEqual({ ok: true, jenis: 'jpg' });
  });
});

describe('periksaDimensiHasil', () => {
  const GAGAL = { ok: false, pesan: 'Ukuran hasil terlalu besar untuk perangkat ini. Kecilkan ukuran hasil.' };

  it('4096×4096 (tepat batas kanvas) lolos di ios', () => {
    expect(periksaDimensiHasil({ lebar: 4096, tinggi: 4096 }, 'ios')).toEqual({ ok: true });
  });

  it('4097×4096 gagal di ios', () => {
    expect(periksaDimensiHasil({ lebar: 4097, tinggi: 4096 }, 'ios')).toEqual(GAGAL);
  });

  it('apa pun lolos di desktop', () => {
    expect(periksaDimensiHasil({ lebar: 4097, tinggi: 4096 }, 'desktop')).toEqual({ ok: true });
    expect(periksaDimensiHasil({ lebar: 30000, tinggi: 30000 }, 'desktop')).toEqual({ ok: true });
  });
});
