import { describe, expect, it } from 'vitest';
import { formatBytes } from './formatBytes';

describe('formatBytes', () => {
  it('menampilkan byte di bawah 1 KB', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
  });

  it('menampilkan KB sebagai bilangan bulat', () => {
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(288_768)).toBe('282 KB');
  });

  it('menampilkan MB dengan satu desimal dan koma', () => {
    expect(formatBytes(4_100_000)).toBe('3,9 MB');
    expect(formatBytes(1_048_576)).toBe('1 MB');
  });

  it('menolak nilai negatif atau bukan angka', () => {
    expect(() => formatBytes(-1)).toThrow(RangeError);
    expect(() => formatBytes(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatBytes: dibulatkan ke bawah', () => {
  it('ukuran yang di bawah batas tidak pernah tampil sama dengan batas', () => {
    expect(formatBytes(102_399)).toBe('99 KB');
    expect(formatBytes(102_400 + 511)).toBe('100 KB');
    expect(formatBytes(1_048_575)).toBe('1023 KB');
    expect(formatBytes(4_089_000)).toBe('3,8 MB');
  });
});
