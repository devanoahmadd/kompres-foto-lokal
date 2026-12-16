import { describe, expect, it } from 'vitest';
import {
  BATAS_FILE_GABUNG,
  BATAS_HALAMAN_GABUNG,
  BATAS_UKURAN_GABUNG,
  hapusItem,
  periksaBatasGabung,
  pindahItem,
  pindahKeIndeks,
  type ItemGabung,
} from './gabung';

const item = (id: number, o: Partial<ItemGabung> = {}): ItemGabung => ({
  id,
  nama: `f${id}.pdf`,
  jenis: 'pdf',
  file: new Blob(['x']),
  ukuran: 1000,
  halaman: 1,
  dimensi: { lebar: 595, tinggi: 842 },
  pratinjau: null,
  ...o,
});
const ids = (d: ItemGabung[]) => d.map((i) => i.id);

describe('gabung: daftar', () => {
  const d = [item(1), item(2), item(3)];
  it('pindahItem naik/turun; di ujung tidak berubah', () => {
    expect(ids(pindahItem(d, 2, -1))).toEqual([2, 1, 3]);
    expect(ids(pindahItem(d, 2, 1))).toEqual([1, 3, 2]);
    expect(pindahItem(d, 1, -1)).toBe(d);
    expect(pindahItem(d, 3, 1)).toBe(d);
    expect(pindahItem(d, 99, 1)).toBe(d);
  });
  it('hapusItem', () => {
    expect(ids(hapusItem(d, 2))).toEqual([1, 3]);
  });
});

describe('gabung: batas', () => {
  it('nilai batas', () => {
    expect([BATAS_FILE_GABUNG, BATAS_HALAMAN_GABUNG, BATAS_UKURAN_GABUNG]).toEqual([20, 200, 100 * 1024 * 1024]);
  });
  it('dalam batas → null', () => {
    expect(periksaBatasGabung(Array.from({ length: 20 }, (_, i) => item(i, { halaman: 10, ukuran: 5 * 1024 * 1024 })))).toBeNull();
  });
  it('21 file', () => {
    expect(periksaBatasGabung(Array.from({ length: 21 }, (_, i) => item(i)))).toBe('Maksimal 20 file');
  });
  it('lebih dari 200 halaman', () => {
    expect(periksaBatasGabung([item(1, { halaman: 150 }), item(2, { halaman: 51 })])).toBe('Total halaman melebihi 200');
  });
  it('lebih dari 100 MB', () => {
    expect(periksaBatasGabung([item(1, { ukuran: 60 * 1024 * 1024 }), item(2, { ukuran: 41 * 1024 * 1024 })])).toBe(
      'Total ukuran melebihi 100 MB',
    );
  });
});

describe('gabung: pindahKeIndeks (seret-lepas)', () => {
  const d = [item(1), item(2), item(3), item(4)];
  it('memindahkan item ke posisi tujuan', () => {
    expect(ids(pindahKeIndeks(d, 1, 2))).toEqual([2, 3, 1, 4]);
    expect(ids(pindahKeIndeks(d, 4, 0))).toEqual([4, 1, 2, 3]);
  });
  it('posisi sama atau id tak dikenal → daftar sama', () => {
    expect(pindahKeIndeks(d, 2, 1)).toBe(d);
    expect(pindahKeIndeks(d, 9, 0)).toBe(d);
  });
});
