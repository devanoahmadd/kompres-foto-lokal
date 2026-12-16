import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PanduanLaci from './PanduanLaci';

const render = (sorot: Parameters<typeof PanduanLaci>[0]['sorot'] = null) =>
  renderToString(<PanduanLaci terbuka sorot={sorot} onTutup={() => {}} />);

describe('PanduanLaci', () => {
  it('dialog berjudul Panduan dengan 4 langkah dan tombol Tutup', () => {
    const html = render();
    expect(html).toMatch(/<dialog[^>]*class="laci-panduan"/);
    expect(html).toContain('>Panduan</h2>');
    expect(html.match(/<li>/g)).toHaveLength(4);
    expect(html).toContain('Tekan <strong>Proses</strong>.');
    expect(html).toContain('>Tutup</button>');
  });

  it('12 istilah di bawah 3 kelompok', () => {
    const html = render();
    expect(html.match(/id="istilah-/g)).toHaveLength(12);
    for (const k of ['Foto', 'PDF', 'Gabung (beberapa file jadi satu PDF)']) expect(html).toContain(`>${k}</h3>`);
  });

  it('istilah yang diminta disorot; tanpa sorot tidak ada yang disorot', () => {
    expect(render('dpi')).toMatch(/id="istilah-dpi"[^>]*class="istilah sorot"|class="istilah sorot"[^>]*id="istilah-dpi"/);
    expect(render()).not.toContain('sorot"');
  });

  it('info berisi tombol: judul Pasang di perangkat ini dan tombol Pasang aplikasi', () => {
    const html = renderToString(
      <PanduanLaci terbuka sorot={null} onTutup={() => {}} info={{ tombol: true, langkah: ['Tekan **Pasang aplikasi**. Selesai.'] }} pasang={async () => {}} />,
    );
    expect(html).toContain('>Pasang di perangkat ini</h3>');
    expect(html).toContain('>Pasang aplikasi</button>');
    expect(html).toContain('<strong>Pasang aplikasi</strong>');
  });

  it('info tanpa tombol: langkah tampil, tombol tidak', () => {
    const html = renderToString(
      <PanduanLaci terbuka sorot={null} onTutup={() => {}} info={{ tombol: false, langkah: ['Buka situs ini di **Safari**.'] }} />,
    );
    expect(html).toContain('>Pasang di perangkat ini</h3>');
    expect(html).toContain('<strong>Safari</strong>');
    expect(html).not.toContain('>Pasang aplikasi</button>');
  });

  it('info null atau tidak ada (sudah terpasang): judul tidak ada', () => {
    expect(renderToString(<PanduanLaci terbuka sorot={null} onTutup={() => {}} info={null} />)).not.toContain('Pasang di perangkat ini');
    expect(render()).not.toContain('Pasang di perangkat ini');
  });

  it('tertutup: dialog kosong (teks panduan tidak ikut dibaca halaman)', () => {
    const html = renderToString(<PanduanLaci terbuka={false} sorot={null} onTutup={() => {}} />);
    expect(html).not.toContain('Panduan');
  });
});
