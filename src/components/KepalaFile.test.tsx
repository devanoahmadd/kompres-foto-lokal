import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import KepalaFile from './KepalaFile';

describe('KepalaFile', () => {
  it('nama, ukuran, keterangan, dan LED status', () => {
    const html = renderToString(<KepalaFile nama="senja.jpg" ukuran={3 * 1024 * 1024} keterangan="4000 × 3000" status="memproses" />);
    expect(html).toContain('senja.jpg');
    expect(html).toContain('3 MB');
    expect(html).toContain('4000 × 3000');
    expect(html).toContain('class="led led-memproses"');
  });
});
