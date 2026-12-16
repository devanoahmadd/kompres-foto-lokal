import { describe, expect, it } from 'vitest';
import { rasioKontras } from './kontras';

describe('rasioKontras (WCAG 2.x)', () => {
  it('hitam di atas putih = 21', () => {
    expect(rasioKontras('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
  it('simetris dan 1 untuk warna sama', () => {
    expect(rasioKontras('#FF5A1F', '#121212')).toBeCloseTo(rasioKontras('#121212', '#FF5A1F'), 10);
    expect(rasioKontras('#777777', '#777777')).toBe(1);
  });
});
