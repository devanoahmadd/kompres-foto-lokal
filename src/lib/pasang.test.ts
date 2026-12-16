import { describe, expect, it } from 'vitest';
import { caraPasang, sedangTerpasang } from './pasang';

describe('caraPasang', () => {
  it('sudah terpasang: null', () => {
    expect(caraPasang({ perangkat: 'android', bisaPrompt: true, terpasang: true })).toBeNull();
  });

  it('iOS: 3 langkah Safari tanpa tombol', () => {
    expect(caraPasang({ perangkat: 'ios', bisaPrompt: false, terpasang: false })).toEqual({
      tombol: false,
      langkah: [
        'Buka situs ini di **Safari**.',
        'Ketuk tombol **Bagikan** (kotak dengan panah ke atas).',
        'Pilih **Tambah ke Layar Utama**, lalu **Tambah**.',
      ],
    });
  });

  it('Android tanpa prompt: 2 langkah menu Chrome', () => {
    expect(caraPasang({ perangkat: 'android', bisaPrompt: false, terpasang: false })).toEqual({
      tombol: false,
      langkah: ['Buka menu **⋮** di Chrome.', 'Pilih **Instal aplikasi** atau **Tambahkan ke layar utama**.'],
    });
  });

  it('Android dengan prompt: tombol dan satu langkah', () => {
    expect(caraPasang({ perangkat: 'android', bisaPrompt: true, terpasang: false })).toEqual({
      tombol: true,
      langkah: ['Tekan **Pasang aplikasi**. Setelah terpasang, aplikasi bisa dibuka tanpa internet.'],
    });
  });

  it('desktop tanpa prompt: 1 langkah ikon bilah alamat', () => {
    const r = caraPasang({ perangkat: 'desktop', bisaPrompt: false, terpasang: false });
    expect(r?.tombol).toBe(false);
    expect(r?.langkah).toEqual(['Klik ikon **pasang** di ujung kanan bilah alamat Chrome atau Edge.']);
  });

  it('desktop dengan prompt: tombol', () => {
    expect(caraPasang({ perangkat: 'desktop', bisaPrompt: true, terpasang: false })?.tombol).toBe(true);
  });
});

describe('sedangTerpasang', () => {
  it('standalone media atau navigator.standalone iOS', () => {
    expect(sedangTerpasang({ standaloneMedia: true })).toBe(true);
    expect(sedangTerpasang({ standaloneMedia: false, navigatorStandalone: true })).toBe(true);
  });
  it('browser biasa: false', () => {
    expect(sedangTerpasang({ standaloneMedia: false })).toBe(false);
    expect(sedangTerpasang({ standaloneMedia: false, navigatorStandalone: false })).toBe(false);
  });
});
