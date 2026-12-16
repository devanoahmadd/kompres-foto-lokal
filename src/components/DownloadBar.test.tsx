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
    expect(html).not.toContain('Pasti di bawah target');
  });

  it('target tak tercapai: peringatan + tombol coba mode pasti; hasil tetap bisa diunduh', () => {
    const peringatan = 'Hasil 300 KB, masih di atas 100 KB. Teks tetap bisa dipilih.';
    const html = renderToString(<DownloadBar hasil={{ ...hasil, peringatan }} url="blob:x" onReset={() => {}} onCobaPasti={() => {}} />);
    expect(html).toContain(peringatan);
    expect(html).toContain('Coba dengan &quot;Pasti di bawah target&quot;');
    expect(html).toContain('>Unduh<');
  });
});
