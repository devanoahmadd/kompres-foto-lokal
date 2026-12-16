import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { KunciBantuan } from '../lib/bantuan';
import { opsiPdfAwal } from '../lib/pdf';
import { nilaiUji } from '../test/bantuanUji';
import { BantuanContext } from './konteksBantuan';
import PdfOptions from './PdfOptions';
import PelatBantuan from './PelatBantuan';
import TombolTanya from './TombolTanya';
import { usePanduan } from './usePanduan';

function Contoh() {
  const p = usePanduan('dpi');
  return (
    <>
      <TombolTanya panduan={p} />
      <PelatBantuan panduan={p} />
    </>
  );
}

const render = (terbuka: KunciBantuan | null) =>
  renderToString(
    <BantuanContext value={nilaiUji(terbuka)}>
      <Contoh />
    </BantuanContext>,
  );

describe('TombolTanya + PelatBantuan', () => {
  it('tertutup: tombol ? berlabel, tanpa pelat dan tanpa aria-controls', () => {
    const html = render(null);
    expect(html).toMatch(/<button[^>]*aria-label="Penjelasan Resolusi \(DPI\)"/);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('aria-controls');
    expect(html).not.toContain('Selengkapnya di panduan');
  });

  it('terbuka: aria-controls menunjuk pelat yang ada, berisi teks tebal dan tautan panduan', () => {
    const html = render('dpi');
    expect(html).toContain('aria-expanded="true"');
    const id = /aria-controls="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`<div class="pelat-bantuan" id="${id}"`);
    expect(html).toContain('<strong>150</strong>');
    expect(html).toContain('Selengkapnya di panduan');
  });

  it('pelat lain yang terbuka tidak menampilkan pelat ini', () => {
    expect(render('arah')).not.toContain('pelat-bantuan');
  });

  it('tanpa provider tetap bisa dirender (tertutup)', () => {
    expect(renderToString(<Contoh />)).toContain('aria-expanded="false"');
  });

  it('panel yang sama dirender dua kali: semua penanda tetap unik', () => {
    const html = renderToString(
      <BantuanContext value={nilaiUji('dpi')}>
        <PdfOptions opsi={opsiPdfAwal()} halaman={1} nonaktif={false} onUbah={() => {}} />
        <PdfOptions opsi={opsiPdfAwal()} halaman={1} nonaktif={false} onUbah={() => {}} />
      </BantuanContext>,
    );
    const id = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(id.length).toBeGreaterThan(10);
    expect(new Set(id).size).toBe(id.length);
  });
});
