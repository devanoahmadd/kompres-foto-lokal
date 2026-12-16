import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DropZone from './DropZone';

const render = (p: Partial<Parameters<typeof DropZone>[0]> = {}) =>
  renderToString(<DropZone onFiles={() => {}} nonaktif={false} {...p} />);

describe('DropZone', () => {
  it('punya input file dengan jenis yang diterima dan label', () => {
    const html = render();
    expect(html).toContain('type="file"');
    expect(html).toContain('accept="image/jpeg,image/png,application/pdf"');
    expect(html).toContain('Taruh foto atau PDF di sini');
    expect(html).toContain('JPG, PNG, atau PDF, maksimal 50 MB.');
    expect(html).toMatch(/<label[^>]*for="/);
  });

  it('menampilkan pesan galat bila ada', () => {
    expect(render({ pesan: 'Hanya JPG, PNG, atau PDF' })).toContain('Hanya JPG, PNG, atau PDF');
  });

  it('nonaktif → input disabled', () => {
    expect(render({ nonaktif: true })).toMatch(/<input[^>]*disabled/);
  });

  it('bingkai bidik: 4 sudut dan garis semut, hiasan saja', () => {
    const html = renderToString(<DropZone onFiles={() => {}} nonaktif={false} />);
    expect(html.match(/class="sudut-bidik[^"]*"/g)).toHaveLength(4);
    expect(html).toMatch(/<svg[^>]*class="garis-semut"[^>]*aria-hidden="true"/);
  });

  it('selama membaca: tombol Batal tampil dan input file nonaktif', () => {
    const html = renderToString(<DropZone onFiles={() => {}} nonaktif onBatal={() => {}} />);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Batal<\/button>/);
    expect(html).toMatch(/<input[^>]*type="file"[^>]*disabled=""/);
    expect(renderToString(<DropZone onFiles={() => {}} nonaktif={false} onBatal={() => {}} />)).not.toContain('>Batal<');
  });
});

describe('DropZone: banyak file', () => {
  it('input menerima banyak file; bantuan menjelaskan gabung', () => {
    const html = render();
    expect(html).toMatch(/<input[^>]*multiple=""/);
    expect(html).toContain('Beberapa file sekaligus digabung jadi satu PDF.');
  });
});
