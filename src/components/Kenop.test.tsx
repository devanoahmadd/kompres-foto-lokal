import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Kenop from './Kenop';

const render = (nilai = 200) => renderToString(<Kenop nilai={nilai} label="Target maksimum" nonaktif={false} onUbah={() => {}} />);

describe('Kenop', () => {
  it('slider asli tetap ada: berlabel, rentang 100–1024, satuan terbaca', () => {
    const html = render(200);
    const id = /<input[^>]*type="range"[^>]*id="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`for="${id}"`);
    expect(html).toContain('Target maksimum');
    expect(html).toMatch(/min="100"/);
    expect(html).toMatch(/max="1024"/);
    expect(html).toContain('aria-valuetext="200 KB"');
    expect(render(1024)).toContain('aria-valuetext="1 MB"');
  });

  it('41 garis skala; yang menyala sesuai nilai', () => {
    const html = render(100);
    expect(html.match(/<line/g)).toHaveLength(41);
    expect(html.match(/class="skala nyala"/g)).toHaveLength(1);
    expect(render(1024).match(/class="skala nyala"/g)).toHaveLength(41);
  });

  it('label preset di sekeliling dan tombol − / + berlabel', () => {
    const html = render();
    for (const l of ['100', '200', '300', '500', '1M']) expect(html).toContain(`>${l}</text>`);
    expect(html).toContain('aria-label="Kurangi target"');
    expect(html).toContain('aria-label="Tambah target"');
  });

  it('cakram diputar sesuai sudut nilai', () => {
    expect(render(100)).toContain('rotate(-135deg)');
    expect(render(1024)).toContain('rotate(135deg)');
  });
});

describe('Kenop — angka skala tidak terpotong', () => {
  it('setiap angka preset berada di dalam kotak 240×240 dengan ruang setengah tinggi huruf (≥ 6)', () => {
    const html = renderToString(<Kenop nilai={200} label="Target" nonaktif={false} onUbah={() => {}} />);
    const posisi = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(posisi).toHaveLength(5);
    for (const [x, y] of posisi) {
      expect(y).toBeGreaterThanOrEqual(6);
      expect(y).toBeLessThanOrEqual(234);
      expect(x).toBeGreaterThanOrEqual(12);
      expect(x).toBeLessThanOrEqual(228);
    }
  });
});
