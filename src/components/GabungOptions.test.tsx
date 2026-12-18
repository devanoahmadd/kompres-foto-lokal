import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { opsiGabungAwal } from '../lib/alurGabung';
import type { OpsiPdf } from '../lib/pdf';
import { tataGabungAwal, type TataGabung } from '../lib/tataHalaman';
import GabungOptions from './GabungOptions';
import { semuaLegendPunyaTanya } from '../test/legendUji';

const render = (o: Partial<OpsiPdf> = {}, t: Partial<TataGabung> = {}, adaFoto = true) =>
  renderToString(
    <GabungOptions
      opsi={{ ...opsiGabungAwal(), ...o }}
      tata={{ ...tataGabungAwal(), ...t }}
      adaFoto={adaFoto}
      jumlahFile={3}
      halaman={5}
      ukuranTotal={3_000_000}
      nonaktif={false}
      onUbah={() => {}}
      onUbahTata={() => {}}
    />,
  );
const terpilih = (html: string, nilai: string) => new RegExp(`<input[^>]*checked=""[^>]*value="${nilai}"`).test(html);
const nonaktif = (html: string, legend: string) => new RegExp(`<fieldset[^>]*disabled=""[^>]*>\\s*<legend><span[^>]*>${legend}</span>`).test(html);

describe('GabungOptions', () => {
  it('menjelaskan hasil: 3 file → 1 PDF, 5 halaman', () => {
    expect(render()).toContain('3 file → 1 PDF, 5 halaman');
  });
  it('tanpa batas ukuran: tidak ada pilihan cara kompres maupun slider kualitas', () => {
    const html = render();
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/><label[^>]*>Tanpa batas<\/label>/);
    expect(html).toContain('>Batasi ukuran</label>');
    expect(html).not.toContain('Cara kompres');
    expect(html).not.toContain('Kualitas');
  });
  it('dengan batas ukuran: cara kompres + target file utuh', () => {
    const html = render({ targetKb: 500 });
    expect(html).toContain('>Cara kompres</span>');
    expect(html).toContain('Target maksimum file');
  });

  it('tata halaman: ukuran, arah, tepi foto, bookmark; bawaan Otomatis/Otomatis/Tanpa tepi/bookmark nyala', () => {
    const html = render();
    for (const l of ['Ukuran halaman', 'Arah', 'Tepi foto']) expect(html).toContain(`>${l}</span>`);
    for (const l of ['Otomatis', 'A4', 'F4', 'Letter', 'Ikuti asli', 'Tegak', 'Mendatar', 'Tanpa tepi', '1 cm', 'Bookmark per file']) expect(html).toContain(`>${l}</label>`);
    expect(terpilih(html, 'otomatis')).toBe(true);
    expect(terpilih(html, '0')).toBe(true);
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*checked=""/);
    expect(html).toContain('Halaman PDF tetap ukurannya; foto mengikuti ukuran PDF pertama (A4 bila tidak ada PDF).');
  });
  it('Ikuti asli: Arah dan Tepi foto dinonaktifkan', () => {
    const html = render({}, { ukuran: 'asli' });
    expect(nonaktif(html, 'Arah')).toBe(true);
    expect(nonaktif(html, 'Tepi foto')).toBe(true);
    expect(html).toContain('Halaman PDF disalin apa adanya; setiap foto jadi satu halaman seukuran fotonya.');
    expect(nonaktif(render(), 'Arah')).toBe(false);
  });
  it('ukuran tetap: teks bantu menyebut ukurannya dan bahwa isi tidak terpotong', () => {
    expect(render({}, { ukuran: 'f4' })).toContain('Semua halaman dijadikan F4; isi diperkecil supaya pas, tidak terpotong.');
  });

  it('Ikuti asli: Arah dan Tepi mati dengan keterangan cara mengaktifkannya', () => {
    const html = render({}, { ukuran: 'asli' });
    const id = /<fieldset[^>]*disabled=""[^>]*aria-describedby="([^"]+)"[^>]*>\s*<legend><span[^>]*>Arah/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}">Arah dan tepi mengikuti file asli. Pilih A4, F4, atau Letter untuk mengaturnya.</p>`);
  });
  it('semua file PDF: Tepi foto disembunyikan; di Otomatis Arah mati dengan keterangan, di A4 Arah aktif', () => {
    const html = render({}, {}, false);
    expect(html).not.toContain('>Tepi foto</span>');
    expect(nonaktif(html, 'Arah')).toBe(true);
    expect(html).toContain('Di Otomatis, halaman PDF memakai arah aslinya. Pilih A4, F4, atau Letter untuk mengaturnya.');
    const a4 = render({}, { ukuran: 'a4' }, false);
    expect(nonaktif(a4, 'Arah')).toBe(false);
    expect(a4).not.toContain('>Tepi foto</span>');
  });
  it('ada foto dan ukuran tetap: tanpa keterangan nonaktif', () => {
    expect(render({}, { ukuran: 'a4' })).not.toContain('untuk mengaturnya');
  });
});

describe('GabungOptions — panduan "?"', () => {
  it('ukuran halaman, arah, tepi foto, bookmark punya tombol ?, juga saat pilihan nonaktif', () => {
    const html = render({}, { ukuran: 'asli' });
    expect(semuaLegendPunyaTanya(html)).toBe(true);
    for (const j of ['Ukuran halaman', 'Arah', 'Tepi foto', 'Bookmark per file']) expect(html).toContain(`aria-label="Penjelasan ${j}"`);
  });
});
