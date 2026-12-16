import { describe, expect, it } from 'vitest';
import {
  BATAS_MEGAPIKSEL_MASUK,
  BATAS_PIKSEL_KANVAS,
  PESAN_DIPERKECIL,
  deteksiPerangkat,
  dimensiMuatKanvas,
  sesuaikanResize,
} from './perangkat';

const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const UA_LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UA_CROS = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

describe('deteksiPerangkat', () => {
  it('tablet Android mode situs desktop (Linux x86_64 + sentuh) → android', () => {
    expect(deteksiPerangkat({ userAgent: UA_LINUX, maxTouchPoints: 5 })).toBe('android');
  });

  it('Linux tanpa layar sentuh → desktop', () => {
    expect(deteksiPerangkat({ userAgent: UA_LINUX, maxTouchPoints: 0 })).toBe('desktop');
  });

  it('ChromeOS dengan layar sentuh → desktop', () => {
    expect(deteksiPerangkat({ userAgent: UA_CROS, maxTouchPoints: 5 })).toBe('desktop');
  });

  it('iPhone Safari → ios', () => {
    expect(deteksiPerangkat({ userAgent: UA_IPHONE, maxTouchPoints: 5 })).toBe('ios');
  });

  it('iPadOS (UA Mac + layar sentuh) → ios', () => {
    expect(deteksiPerangkat({ userAgent: UA_MAC, maxTouchPoints: 5, platform: 'MacIntel' })).toBe('ios');
  });

  it('Mac tanpa layar sentuh → desktop', () => {
    expect(deteksiPerangkat({ userAgent: UA_MAC, maxTouchPoints: 0, platform: 'MacIntel' })).toBe('desktop');
  });

  it('Android Chrome → android', () => {
    expect(deteksiPerangkat({ userAgent: UA_ANDROID, maxTouchPoints: 5 })).toBe('android');
  });

  it('Windows Chrome → desktop', () => {
    expect(deteksiPerangkat({ userAgent: UA_WINDOWS, maxTouchPoints: 0, platform: 'Win32' })).toBe('desktop');
  });
});

describe('batas per perangkat', () => {
  it('nilai batas sesuai rencana', () => {
    expect(BATAS_MEGAPIKSEL_MASUK).toEqual({ desktop: 200_000_000, android: 64_000_000, ios: 50_000_000 });
    expect(BATAS_PIKSEL_KANVAS).toEqual({ desktop: Infinity, android: 64_000_000, ios: 16_777_216 });
  });
});

describe('dimensiMuatKanvas', () => {
  it('48 MP iPhone di ios → diperkecil proporsional, luas ≤ batas, sisi bulat', () => {
    const d = dimensiMuatKanvas({ lebar: 8064, tinggi: 6048 }, 'ios');
    expect(d).not.toBeNull();
    if (!d) return;
    expect(Number.isInteger(d.lebar)).toBe(true);
    expect(Number.isInteger(d.tinggi)).toBe(true);
    expect(d.lebar * d.tinggi).toBeLessThanOrEqual(16_777_216);
    // Rasio terjaga: tinggi yang diharapkan dari lebar berselisih ≤ 1 px.
    expect(Math.abs(d.tinggi - (d.lebar * 6048) / 8064)).toBeLessThanOrEqual(1);
    expect(d).toEqual({ lebar: 4729, tinggi: 3547 });
  });

  it('4096×4096 di ios sudah muat → null', () => {
    expect(dimensiMuatKanvas({ lebar: 4096, tinggi: 4096 }, 'ios')).toBeNull();
  });

  it('apa pun di desktop → null', () => {
    expect(dimensiMuatKanvas({ lebar: 8064, tinggi: 6048 }, 'desktop')).toBeNull();
    expect(dimensiMuatKanvas({ lebar: 20000, tinggi: 10000 }, 'desktop')).toBeNull();
  });

  it('android: di bawah 64 MP → null, di atasnya diperkecil', () => {
    expect(dimensiMuatKanvas({ lebar: 8064, tinggi: 6048 }, 'android')).toBeNull();
    const d = dimensiMuatKanvas({ lebar: 10000, tinggi: 8000 }, 'android');
    expect(d && d.lebar * d.tinggi).toBeLessThanOrEqual(64_000_000);
  });

  it('bentuk ekstrem tetap tidak pernah melebihi batas', () => {
    for (const asli of [{ lebar: 16383, tinggi: 1025 }, { lebar: 5001, tinggi: 4999 }, { lebar: 7, tinggi: 3_000_000 }]) {
      const d = dimensiMuatKanvas(asli, 'ios');
      expect(d).not.toBeNull();
      if (d) expect(d.lebar * d.tinggi).toBeLessThanOrEqual(16_777_216);
    }
  });
});

describe('sesuaikanResize', () => {
  const asli48 = { lebar: 8064, tinggi: 6048 };
  const ukuranAsli = { mode: 'persen', persen: 100 } as const;

  it('ios + ukuran asli + foto 48 MP → diperkecil lewat opsi px', () => {
    expect(sesuaikanResize(asli48, ukuranAsli, 'ios')).toEqual({
      ok: true,
      resize: { mode: 'px', lebar: 4729, tinggi: 3547, kunciRasio: false },
      diperkecil: true,
    });
  });

  it('ios + px tanpa angka (ukuran asli) → juga diperkecil', () => {
    const r = sesuaikanResize(asli48, { mode: 'px', lebar: null, tinggi: null, kunciRasio: true }, 'ios');
    expect(r.ok && r.diperkecil).toBe(true);
  });

  it('ios + pengguna memilih dimensi yang melebihi batas → pesan, tidak diperkecil diam-diam', () => {
    expect(sesuaikanResize(asli48, { mode: 'persen', persen: 90 }, 'ios')).toEqual({
      ok: false,
      pesan: 'Ukuran hasil terlalu besar untuk perangkat ini. Kecilkan ukuran hasil.',
    });
    expect(sesuaikanResize(asli48, { mode: 'px', lebar: 6000, tinggi: null, kunciRasio: true }, 'ios').ok).toBe(false);
  });

  it('ios + pengguna memilih dimensi yang muat → tidak diubah', () => {
    const resize = { mode: 'px', lebar: 4000, tinggi: null, kunciRasio: true } as const;
    expect(sesuaikanResize(asli48, resize, 'ios')).toEqual({ ok: true, resize, diperkecil: false });
  });

  it('desktop dan android tidak berubah perilakunya', () => {
    expect(sesuaikanResize(asli48, ukuranAsli, 'desktop')).toEqual({ ok: true, resize: ukuranAsli, diperkecil: false });
    expect(sesuaikanResize(asli48, ukuranAsli, 'android')).toEqual({ ok: true, resize: ukuranAsli, diperkecil: false });
  });

  it('teks keterangan pengecilan', () => {
    expect(PESAN_DIPERKECIL).toBe('Diperkecil agar bisa diproses di perangkat ini.');
  });
});
