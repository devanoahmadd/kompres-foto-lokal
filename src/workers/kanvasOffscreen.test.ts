import { afterEach, describe, expect, it, vi } from 'vitest';
import { PESAN_TERLALU_BESAR } from '../lib/perangkat';
import { kanvas2d, kanvasDariBitmap } from './kanvasOffscreen';

afterEach(() => vi.unstubAllGlobals());

describe('galat kanvas', () => {
  it('OffscreenCanvas ada tetapi konstruktor melempar → pesan terlalu besar', () => {
    vi.stubGlobal('OffscreenCanvas', function () {
      throw new Error('batas kanvas');
    });
    expect(() => kanvas2d({ lebar: 10, tinggi: 10 })).toThrow(PESAN_TERLALU_BESAR);
  });

  it('OffscreenCanvas ada tetapi konteks null → pesan terlalu besar', () => {
    vi.stubGlobal('OffscreenCanvas', function () {
      return { getContext: () => null };
    });
    expect(() => kanvas2d({ lebar: 10, tinggi: 10 })).toThrow(PESAN_TERLALU_BESAR);
  });

  it('tanpa OffscreenCanvas → pesan lama "Canvas tidak tersedia"', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    expect(() => kanvas2d({ lebar: 10, tinggi: 10 })).toThrow('Canvas tidak tersedia di browser ini');
    const bitmap = { width: 10, height: 10 } as ImageBitmap;
    expect(() => kanvasDariBitmap(bitmap)).toThrow('Canvas tidak tersedia di browser ini');
  });
});
