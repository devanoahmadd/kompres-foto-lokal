import { afterEach, describe, expect, it, vi } from 'vitest';
import { gulirKe, gulirKeHasil, kurangiGerak, tataBertumpuk, terlihat } from './gulir';

/** Elemen palsu: vitest berjalan tanpa DOM, cukup bagian yang dipakai gulir.ts. */
function elemen(top: number, height = 0) {
  const el = {
    getBoundingClientRect: () => ({ top, height }),
    scrollIntoView: vi.fn(),
    focus: vi.fn(),
  };
  return el as unknown as HTMLElement & { scrollIntoView: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> };
}

function layar(tinggi: number, kurangi = false) {
  vi.stubGlobal('innerHeight', tinggi);
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: kurangi && q.includes('prefers-reduced-motion: reduce') }));
}

afterEach(() => vi.unstubAllGlobals());

describe('kurangiGerak', () => {
  it('aman bila matchMedia tidak ada', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(kurangiGerak()).toBe(false);
  });

  it('mengikuti prefers-reduced-motion', () => {
    layar(800, true);
    expect(kurangiGerak()).toBe(true);
    layar(800, false);
    expect(kurangiGerak()).toBe(false);
  });
});

describe('tataBertumpuk', () => {
  it('true hanya di layar ≤ 900 px (area kerja di atas opsi); aman tanpa matchMedia', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(max-width: 900px)' }));
    expect(tataBertumpuk()).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(tataBertumpuk()).toBe(false);
    vi.stubGlobal('matchMedia', undefined);
    expect(tataBertumpuk()).toBe(false);
  });
});

describe('terlihat', () => {
  it('atas elemen di layar dengan sisa ≥ 120 px → terlihat', () => {
    layar(800);
    expect(terlihat(elemen(0))).toBe(true);
    expect(terlihat(elemen(680))).toBe(true);
  });

  it('di bawah layar, terlalu dekat tepi bawah, atau di atas layar → tidak terlihat', () => {
    layar(800);
    expect(terlihat(elemen(900))).toBe(false);
    expect(terlihat(elemen(700))).toBe(false);
    expect(terlihat(elemen(-50))).toBe(false);
  });
});

describe('gulirKeHasil', () => {
  it('area hasil muat di layar → sejajarkan awalnya', () => {
    layar(800);
    const el = elemen(1500, 800);
    gulirKeHasil(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('lebih tinggi dari layar → sejajarkan ujung bawahnya agar bar unduh terlihat', () => {
    layar(640);
    const el = elemen(0, 950);
    gulirKeHasil(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'end' });
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe('gulirKe', () => {
  it('hanyaBilaTakTerlihat dan sudah terlihat → tidak menggulir, tidak memindah fokus', () => {
    layar(800);
    const el = elemen(100);
    expect(gulirKe(el, { hanyaBilaTakTerlihat: true })).toBe(false);
    expect(el.scrollIntoView).not.toHaveBeenCalled();
    expect(el.focus).not.toHaveBeenCalled();
  });

  it('di luar layar → gulir halus ke awal elemen lalu fokus tanpa gulir kedua', () => {
    layar(800);
    const el = elemen(1500);
    expect(gulirKe(el, { hanyaBilaTakTerlihat: true })).toBe(true);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('reduced-motion → lompat (behavior auto)', () => {
    layar(800, true);
    const el = elemen(1500);
    gulirKe(el);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('tanpa opsi → selalu menggulir walau terlihat', () => {
    layar(800);
    const el = elemen(100);
    expect(gulirKe(el)).toBe(true);
    expect(el.scrollIntoView).toHaveBeenCalled();
  });
});
