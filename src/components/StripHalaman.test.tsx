import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import StripHalaman from './StripHalaman';

describe('StripHalaman', () => {
  it('satu ubin per halaman: selesai, aktif, menunggu', () => {
    const html = renderToString(<StripHalaman total={3} ke={2} selesai={false} />);
    expect(html.match(/class="ubin selesai"/g)).toHaveLength(1);
    expect(html.match(/class="ubin aktif"/g)).toHaveLength(1);
    expect(html.match(/class="ubin"/g)).toHaveLength(1);
  });

  it('lebih dari 12 halaman: 12 ubin + sisa "+N"', () => {
    const html = renderToString(<StripHalaman total={30} ke={1} selesai={false} />);
    expect(html.match(/class="ubin[^"]*"/g)).toHaveLength(12);
    expect(html).toContain('>+18<');
  });

  it('proses selesai: semua ubin selesai', () => {
    const html = renderToString(<StripHalaman total={5} ke={null} selesai />);
    expect(html.match(/class="ubin selesai"/g)).toHaveLength(5);
  });

  it('hiasan saja: disembunyikan dari pembaca layar', () => {
    expect(renderToString(<StripHalaman total={5} ke={1} selesai={false} />)).toMatch(/^<div[^>]*aria-hidden="true"/);
  });
});
