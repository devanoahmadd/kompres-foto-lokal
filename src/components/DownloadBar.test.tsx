import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Hasil } from '../lib/alur';
import DownloadBar from './DownloadBar';

const hasil: Hasil = {
  blob: new Blob(['x']),
  nama: 'scan-kompres.pdf',
  ukuran: 300 * 1024,
  dimensi: { lebar: 595, tinggi: 842 },
  format: 'pdf',
  kualitas: null,
  jumlahLangkah: 0,
  jumlahFile: 1,
  dpiTurun: false,
};

describe('DownloadBar', () => {
  it('tanpa peringatan: unduh dan mulai lagi saja', () => {
    const html = renderToString(<DownloadBar hasil={hasil} url="blob:x" onReset={() => {}} onCobaPasti={() => {}} />);
    expect(html).toContain('>Unduh<');
    expect(html).not.toContain('Utamakan ukuran');
  });

  it('target tak tercapai: peringatan + tombol coba mode pasti; hasil tetap bisa diunduh', () => {
    const peringatan = 'Hasil 300 KB, masih di atas 100 KB. Tulisan tetap tajam dan bisa disalin.';
    const html = renderToString(<DownloadBar hasil={{ ...hasil, peringatan }} url="blob:x" onReset={() => {}} onCobaPasti={() => {}} />);
    expect(html).toContain(peringatan);
    expect(html).toContain('Coba dengan &quot;Utamakan ukuran&quot;');
    expect(html).toContain('>Unduh<');
  });
});

describe('DownloadBar: tanda selesai dan Ubah pilihan', () => {
  it('tanpa peringatan: "✓ Selesai" dan Unduh menyala sekali', () => {
    const html = renderToString(<DownloadBar hasil={hasil} url="blob:x" onReset={() => {}} />);
    expect(html).toContain('<p class="unduh-selesai">✓ Selesai</p>');
    expect(html).toMatch(/<a class="[^"]*menyala-sekali[^"]*"[^>]*>Unduh<\/a>/);
  });

  it('dengan peringatan: tanpa "✓ Selesai" dan tanpa nyala, peringatan tetap', () => {
    const peringatan = 'Hasil 300 KB, masih di atas 100 KB. Tulisan tetap tajam dan bisa disalin.';
    const html = renderToString(<DownloadBar hasil={{ ...hasil, peringatan }} url="blob:x" onReset={() => {}} onCobaPasti={() => {}} />);
    expect(html).not.toContain('✓ Selesai');
    expect(html).not.toContain('menyala-sekali');
    expect(html).toContain(peringatan);
    expect(html).toContain('Coba dengan &quot;Utamakan ukuran&quot;');
  });

  it('belum ada hasil: tanpa "✓ Selesai" dan tanpa Ubah pilihan', () => {
    const html = renderToString(<DownloadBar hasil={null} url={null} onReset={() => {}} onUbahPilihan={() => {}} />);
    expect(html).not.toContain('✓ Selesai');
    expect(html).not.toContain('Ubah pilihan');
  });

  it('tombol "Ubah pilihan ↓" memanggil onUbahPilihan; tidak ada bila prop kosong', () => {
    let dipanggil = 0;
    // DownloadBar dipanggil sebagai fungsi di dalam render (hook useId tetap sah) untuk mengambil pohon elemennya.
    let el: unknown = null;
    function Ambil() {
      el = DownloadBar({ hasil, url: 'blob:x', onReset: () => {}, onUbahPilihan: () => dipanggil++ });
      return null;
    }
    renderToString(<Ambil />);
    const html = renderToString(<DownloadBar hasil={hasil} url="blob:x" onReset={() => {}} onUbahPilihan={() => {}} />);
    expect(html).toMatch(/<button type="button" class="tombol tombol-sekunder tombol-ubah-pilihan">Ubah pilihan ↓<\/button>/);
    // Cari elemen tombol di pohon React lalu panggil onClick-nya (tanpa DOM).
    const cari = (n: unknown): { props: { onClick: () => void } } | null => {
      if (!n || typeof n !== 'object') return null;
      if (Array.isArray(n)) {
        for (const x of n) {
          const r = cari(x);
          if (r) return r;
        }
        return null;
      }
      const p = (n as { props?: { className?: string; children?: unknown; onClick?: () => void } }).props;
      if (p?.className?.includes('tombol-ubah-pilihan') && p.onClick) return n as { props: { onClick: () => void } };
      return cari(p?.children);
    };
    cari(el)?.props.onClick();
    expect(dipanggil).toBe(1);
    expect(renderToString(<DownloadBar hasil={hasil} url="blob:x" onReset={() => {}} />)).not.toContain('Ubah pilihan');
  });
});
