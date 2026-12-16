import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rasioKontras } from '../lib/kontras';

const baca = (nama: string) => readFileSync(new URL(`./${nama}`, import.meta.url), 'utf8');

const TOKEN: Record<string, string> = {
  '--meja': '#EDEDEA',
  '--kertas': '#FFFFFF',
  '--layar': '#191918',
  '--tinta': '#121212',
  '--sinyal': '#FF5A1F',
  '--sorot': '#FFE9DF',
  '--teks-2': '#3D3D3A',
  '--teks-3': '#5E5E5A',
  '--garis': '#DEDED9',
  '--layar-teks': '#F2F2EF',
  '--layar-garis': '#2C2C2A',
  '--font-judul': "'Space Grotesk'",
  '--font-teks': "'Inter'",
  '--font-angka': "'JetBrains Mono'",
  '--radius-panel': '16px',
  '--radius-kartu': '12px',
  '--d-tekan': '120ms',
  '--d-pilih': '200ms',
  '--d-drop': '320ms',
  '--d-panel': '420ms',
  '--d-bar': '900ms',
  '--d-pindai': '1100ms',
  '--ease-masuk': 'cubic-bezier(.2,.8,.2,1)',
  '--ease-pegas': 'cubic-bezier(.34,1.56,.64,1)',
  '--tuts': '#F4F4F1',
  '--tuts-bayang': '#A8A8A2',
  '--led-hijau': '#2BB673',
  '--mati-latar': '#DEDED9',
  '--mati-teks': '#4A4A46',
};

describe('token desain', () => {
  const tokens = baca('tokens.css');
  const global = baca('global.css');

  it.each(Object.entries(TOKEN))('%s bernilai %s', (nama, nilai) => {
    const baris = tokens.split('\n').find((b) => b.trim().startsWith(`${nama}:`));
    expect(baris, `${nama} tidak ada`).toBeDefined();
    expect(baris).toContain(nilai);
  });

  it('global.css menghormati prefers-reduced-motion', () => {
    expect(global).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('tidak ada URL http di CSS', () => {
    expect(tokens + global).not.toMatch(/https?:\/\//);
  });

  // Pasangan teks/latar yang dipakai kontrol; semuanya wajib ≥ 4,5:1 (CLAUDE.md).
  it.each([
    ['teks tuts tidak aktif', '--tinta', '--tuts'],
    ['tombol tidak aktif (Proses mati)', '--mati-teks', '--mati-latar'],
    ['teks tombol Proses', '--tinta', '--sinyal'],
    ['keterangan di panel kertas', '--teks-3', '--kertas'],
    ['teks di layar gelap', '--layar-teks', '--layar'],
    ['angka oranye di layar gelap', '--sinyal', '--layar'],
    ['istilah tersorot di panduan', '--tinta', '--sorot'],
    ['keterangan istilah tersorot', '--teks-2', '--sorot'],
  ])('kontras %s ≥ 4,5', (_n, a, b) => {
    expect(rasioKontras(TOKEN[a] ?? '', TOKEN[b] ?? '')).toBeGreaterThanOrEqual(4.5);
  });
});
