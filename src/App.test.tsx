import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  const html = renderToString(<App />);

  it('punya satu judul utama', () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('Kompres Foto Lokal');
  });

  it('tahap kosong: hanya DropZone yang tampil', () => {
    expect(html).toContain('Taruh foto atau PDF di sini');
    expect(html).not.toContain('Opsi gambar');
    expect(html).not.toContain('Unduh');
  });

  it('tahap kosong: tombol Proses nonaktif', () => {
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Proses<\/button>/);
  });

  it('punya wilayah status untuk pembaca layar', () => {
    expect(html).toContain('aria-live="polite"');
  });

  it('kepala: sebelum service worker siap, tidak mengaku sudah bisa offline', () => {
    expect(html).toContain('Menyiapkan offline…');
    expect(html).not.toContain('Siap dipakai offline');
    expect(html).toContain('file tidak pernah keluar dari perangkat ini');
    expect(html).not.toContain('laptop ini');
    expect(html).toContain('class="led-hidup menunggu"');
  });

  it('panel opsi kosong menjelaskan opsi foto dan PDF', () => {
    expect(html).toContain('Foto: target ukuran, dimensi, format');
    expect(html).toContain('PDF: kompres, atau ubah ke JPG/PNG');
  });

  it('area kerja lebih dulu dari panel opsi (urutan baca dan tampilan ponsel)', () => {
    expect(html.indexOf('aria-label="Area kerja"')).toBeGreaterThan(-1);
    expect(html.indexOf('aria-label="Area kerja"')).toBeLessThan(html.indexOf('aria-label="Opsi"'));
  });
});

describe('App — Bantuan', () => {
  const html = renderToString(<App />);
  it('kepala punya tombol Bantuan yang membuka laci panduan', () => {
    expect(html).toMatch(/<header class="kepala">[\s\S]*<button[^>]*class="tombol-bantuan"[^>]*>[\s\S]*Bantuan<\/button>[\s\S]*<\/header>/);
    expect(html).toMatch(/<dialog[^>]*class="laci-panduan"/);
  });
});
