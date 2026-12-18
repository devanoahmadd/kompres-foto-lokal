import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LayarDigital from './LayarDigital';

describe('LayarDigital', () => {
  it('angka, satuan, dan angka bayangan "888" yang disembunyikan dari pembaca layar', () => {
    const html = renderToString(<LayarDigital angka="200" satuan="KB" />);
    expect(html).toContain('>200<');
    expect(html).toContain('>KB<');
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>888<\/span>/);
  });

  it('bayangan sepanjang angka (minimal 3 digit)', () => {
    expect(renderToString(<LayarDigital angka="1024" satuan="KB" />)).toContain('>8888<');
  });

  it('meter 10 bar menyala sesuai rasio, dengan catatan', () => {
    const html = renderToString(<LayarDigital angka="200" satuan="KB" meter={0.3} catatan="hemat 70%" />);
    expect(html.match(/class="meter-bar nyala"/g)).toHaveLength(3);
    expect(html.match(/class="meter-bar"/g)).toHaveLength(7);
    expect(html).toContain('hemat 70%');
  });

  it('setiap bar meter membawa urutannya (--i) untuk nyala berurutan dari kiri', () => {
    const html = renderToString(<LayarDigital angka="200" satuan="KB" meter={0.3} />);
    for (let i = 0; i < 10; i++) expect(html).toContain(`style="--i:${i}"`);
  });
});
