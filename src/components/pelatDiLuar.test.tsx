import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { opsiPdfAwal } from '../lib/pdf';
import { opsiAwal } from '../lib/alur';
import { opsiGabungAwal } from '../lib/alurGabung';
import { tataGabungAwal } from '../lib/tataHalaman';
import type { KunciBantuan } from '../lib/bantuan';
import { BantuanContext } from './konteksBantuan';
import { nilaiUji } from '../test/bantuanUji';
import PdfOptions from './PdfOptions';
import ImageOptions from './ImageOptions';
import GabungOptions from './GabungOptions';

const dengan = (terbuka: KunciBantuan, isi: ReactNode) =>
  renderToString(<BantuanContext value={nilaiUji(terbuka)}>{isi}</BantuanContext>);

/** Pelat (dan tautan "Selengkapnya") tidak boleh berada di dalam fieldset yang bisa nonaktif. */
const diLuarFieldset = (html: string) => {
  const i = html.indexOf('class="pelat-bantuan"');
  expect(i).toBeGreaterThan(-1);
  const sebelum = html.slice(0, i);
  return (sebelum.match(/<fieldset/g) ?? []).length === (sebelum.match(/<\/fieldset>/g) ?? []).length;
};

describe('pelat berada di luar fieldset (Selengkapnya tetap aktif saat nonaktif)', () => {
  const pdf = (k: KunciBantuan, o = {}) =>
    dengan(k, <PdfOptions opsi={{ ...opsiPdfAwal(), ...o }} halaman={1} nonaktif onUbah={() => {}} />);
  it('PDF: Ubah ke, DPI, Ukuran file, Cara kompres, Warna', () => {
    expect(diLuarFieldset(pdf('ubahKe'))).toBe(true);
    expect(diLuarFieldset(pdf('dpi'))).toBe(true);
    expect(diLuarFieldset(pdf('ukuranFile'))).toBe(true);
    const raster = { format: 'pdf', modeKompres: 'raster' } as const;
    expect(diLuarFieldset(pdf('caraKompres', raster))).toBe(true);
    expect(diLuarFieldset(pdf('warna', raster))).toBe(true);
  });
  it('Foto: Format hasil, Ubah ukuran', () => {
    const img = (k: KunciBantuan) =>
      dengan(k, <ImageOptions opsi={opsiAwal('jpg')} dimensiAsli={{ lebar: 400, tinggi: 300 }} nonaktif onUbah={() => {}} />);
    expect(diLuarFieldset(img('format'))).toBe(true);
    expect(diLuarFieldset(img('ubahUkuran'))).toBe(true);
  });
  it('Gabung: Ukuran halaman, Arah, Tepi foto', () => {
    const g = (k: KunciBantuan) =>
      dengan(
        k,
        <GabungOptions opsi={opsiGabungAwal()} tata={{ ...tataGabungAwal(), ukuran: 'asli' }} adaFoto jumlahFile={2} halaman={2} ukuranTotal={1000} nonaktif={false} onUbah={() => {}} onUbahTata={() => {}} />,
      );
    for (const k of ['ukuranHalaman', 'arah', 'tepiFoto'] as const) expect(diLuarFieldset(g(k))).toBe(true);
  });
});
