import { describe, expect, it } from 'vitest';
import { pantauOffline, teksStatusOffline, type StatusOffline } from './statusOffline';

/** Menunggu callback promise yang sudah selesai dijalankan. */
const giliran = () => new Promise((r) => setTimeout(r, 0));

describe('pantauOffline', () => {
  it('browser tanpa service worker → tak-tersedia', () => {
    const status: StatusOffline[] = [];
    pantauOffline(undefined, (s) => status.push(s));
    expect(status).toEqual(['tak-tersedia']);
  });

  it('selama service worker belum siap tidak pernah melapor siap', async () => {
    const status: StatusOffline[] = [];
    pantauOffline({ ready: new Promise(() => {}) }, (s) => status.push(s));
    await giliran();
    expect(status).toEqual([]);
  });

  it('service worker siap → siap', async () => {
    const status: StatusOffline[] = [];
    pantauOffline({ ready: Promise.resolve({}) }, (s) => status.push(s));
    await giliran();
    expect(status).toEqual(['siap']);
  });

  it('setelah dihentikan tidak melapor lagi', async () => {
    const status: StatusOffline[] = [];
    const henti = pantauOffline({ ready: Promise.resolve({}) }, (s) => status.push(s));
    henti();
    await giliran();
    expect(status).toEqual([]);
  });
});

describe('teksStatusOffline', () => {
  it('tiap status punya kalimat yang berbeda', () => {
    expect(teksStatusOffline('menyiapkan')).toBe('Menyiapkan offline…');
    expect(teksStatusOffline('siap')).toBe('Siap dipakai offline');
    expect(teksStatusOffline('tak-tersedia')).toBe('Offline tidak tersedia di browser ini');
  });
});
