import { describe, expect, it, vi } from 'vitest';
import { bacaInfo } from './bacaInfo';

const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const png = (lebar: number, tinggi: number) =>
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...be32(13), 0x49, 0x48, 0x44, 0x52, ...be32(lebar), ...be32(tinggi), 8, 6, 0, 0, 0]);

describe('bacaInfo', () => {
  it('membaca dimensi dari header tanpa decode', async () => {
    const ambil = vi.fn();
    const r = await bacaInfo(new File([png(300, 200)], 'a.png'), ambil);
    expect(r).toMatchObject({ ok: true, info: { nama: 'a.png', jenis: 'png', dimensi: { lebar: 300, tinggi: 200 } } });
    expect(ambil).not.toHaveBeenCalled();
  });

  it('menolak foto di atas 200 MP sebelum decode', async () => {
    const ambil = vi.fn();
    const r = await bacaInfo(new File([png(15000, 15000)], 'b.png'), ambil);
    expect(r).toEqual({ ok: false, pesan: 'Foto terlalu besar (maks 200 MP)' });
    expect(ambil).not.toHaveBeenCalled();
  });

  it('header tak terbaca → dimensi dari worker; pesan galat diteruskan', async () => {
    const jpegTerpotong = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])], 'c.jpg');
    expect(await bacaInfo(jpegTerpotong, async () => ({ lebar: 10, tinggi: 20 }))).toMatchObject({
      ok: true,
      info: { dimensi: { lebar: 10, tinggi: 20 } },
    });
    expect(await bacaInfo(jpegTerpotong, async () => 'File rusak atau tidak bisa dibaca')).toEqual({
      ok: false,
      pesan: 'File rusak atau tidak bisa dibaca',
    });
  });

  it('dimensi dari worker juga dicek terhadap batas 200 MP', async () => {
    const jpegTerpotong = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])], 'd.jpg');
    expect(await bacaInfo(jpegTerpotong, async () => ({ lebar: 15000, tinggi: 15000 }))).toEqual({
      ok: false,
      pesan: 'Foto terlalu besar (maks 200 MP)',
    });
  });

  it('PDF: info halaman dari worker PDF; dimensi preview dari ukuran halaman 1', async () => {
    const pratinjau = new Blob(['p']);
    const ambilPdf = vi.fn(async () => ({ halaman: 10, ukuranPt: { lebar: 595.3, tinggi: 841.9 }, pratinjau }));
    const r = await bacaInfo(new File(['%PDF-1.7\n'], 'scan.pdf'), vi.fn(), ambilPdf);
    expect(r).toMatchObject({
      ok: true,
      info: { jenis: 'pdf', nama: 'scan.pdf', halaman: 10, pratinjau, dimensi: { lebar: 595, tinggi: 842 } },
    });
  });

  it('PDF: pesan galat dari worker diteruskan', async () => {
    const r = await bacaInfo(new File(['%PDF-1.7\n'], 'kunci.pdf'), vi.fn(), async () => 'PDF ini dikunci kata sandi. Buka kuncinya dulu, lalu coba lagi.');
    expect(r).toEqual({ ok: false, pesan: 'PDF ini dikunci kata sandi. Buka kuncinya dulu, lalu coba lagi.' });
  });

  it('PDF lebih dari 200 halaman ditolak saat dimuat', async () => {
    const ambilPdf = vi.fn(async () => ({ halaman: 201, ukuranPt: { lebar: 595, tinggi: 842 }, pratinjau: new Blob(['p']) }));
    const r = await bacaInfo(new File(['%PDF-1.7\n'], 'tebal.pdf'), vi.fn(), ambilPdf);
    expect(r).toEqual({ ok: false, pesan: 'PDF terlalu banyak halaman (maks 200)' });
  });
});
