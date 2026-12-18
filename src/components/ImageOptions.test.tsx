import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { opsiAwal, type OpsiGambar } from '../lib/alur';
import ImageOptions from './ImageOptions';
import { semuaLegendPunyaTanya } from '../test/legendUji';

const render = (o: Partial<OpsiGambar> = {}) =>
  renderToString(
    <ImageOptions
      opsi={{ ...opsiAwal('jpg'), ...o }}
      dimensiAsli={{ lebar: 4000, tinggi: 3000 }}
      nonaktif={false}
      onUbah={() => {}}
    />,
  );

describe('ImageOptions', () => {
  it('menampilkan pilihan format JPG, PNG, WebP, PDF', () => {
    const html = render();
    for (const f of ['JPG', 'PNG', 'WebP', 'PDF']) expect(html).toContain(`>${f}<`);
  });

  it('PNG tidak punya slider kualitas', () => {
    // Mode "Atur kualitas" (tanpa target): JPG punya slider, PNG tidak.
    expect(render({ format: 'jpg', targetKb: null })).toContain('Kualitas');
    expect(render({ format: 'png', targetKb: null })).not.toContain('Kualitas');
  });

  it('pratinjau dimensi hasil', () => {
    expect(render({ resize: { mode: 'persen', persen: 50 } })).toContain('2000 × 1500');
  });

  it('setiap input punya label', () => {
    const html = render({ resize: { mode: 'px', lebar: null, tinggi: null, kunciRasio: true } });
    const ids = [...html.matchAll(/<input[^>]*id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
  });
});

describe('ImageOptions: target ukuran', () => {
  it('tuas radio "Batasi ukuran" | "Atur kualitas", bukan centang', () => {
    const html = render({ targetKb: null });
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('Batasi ukuran file');
    expect(html).toMatch(/<div class="tuas" data-posisi="bebas">/);
    expect(html).toMatch(/<input type="radio"[^>]*\/><label[^>]*>Batasi ukuran<\/label>/);
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/><label[^>]*>Atur kualitas<\/label>/);
    expect(html).not.toContain('>200 KB<');
    expect(html).toContain('Kualitas');
  });

  it('animasi ganti isi hanya setelah tuas dipindah: render pertama (file baru dimuat) tanpa kelas isi-masuk', () => {
    // Panel opsi sudah punya animasi "naik" saat file dimuat; animasi ganti isi tidak boleh dobel.
    expect(render({ targetKb: 200 })).not.toContain('isi-masuk');
    expect(render({ targetKb: null })).not.toContain('isi-masuk');
    expect(render({ targetKb: 200 })).toContain('class="blok-target"');
  });

  it('tuas bentuk "Titik LED": tanpa gagang geser (flat), kedua tuas', () => {
    expect(render({ targetKb: 200 })).not.toContain('tuas-gagang');
    expect(render({ targetKb: null, resize: { mode: 'px', lebar: null, tinggi: null, kunciRasio: true } })).not.toContain('tuas-gagang');
  });

  it('target aktif: tuas di posisi "Batasi ukuran"', () => {
    const html = render({ targetKb: 200 });
    expect(html).toMatch(/<div class="tuas" data-posisi="target">/);
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/><label[^>]*>Batasi ukuran<\/label>/);
  });

  it('PNG: pilihan kedua "Ukuran asli" (tanpa slider kualitas)', () => {
    const html = render({ format: 'png', targetKb: null });
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/><label[^>]*>Ukuran asli<\/label>/);
    expect(html).not.toContain('Atur kualitas');
  });

  it('aktif 200 KB: preset 200 KB terpilih, slider target, kualitas disembunyikan', () => {
    const html = render({ targetKb: 200 });
    for (const p of ['100 KB', '200 KB', '300 KB', '500 KB', '1 MB']) expect(html).toContain(`>${p}<`);
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="200"/);
    expect(html).toContain('Target maksimum');
    expect(html).not.toContain('Kualitas');
  });

  it('nilai bebas 350 KB: tidak ada preset terpilih, layar angka menunjukkan 350 KB', () => {
    const html = render({ targetKb: 350 });
    expect(html).not.toMatch(/name="[^"]*-preset"[^>]*checked=""/);
    expect(html).toContain('aria-valuetext="350 KB"');
    expect(html).toContain('>350<');
  });

  it('target aktif: tombol preset di atas kenop dengan judul "Pilih target:"', () => {
    // renderToString: urutan dalam string = urutan dokumen.
    const html = render({ targetKb: 200 });
    const urutan = [
      html.indexOf('>Pilih target:<'),
      html.indexOf('>200 KB<'),
      html.indexOf('>Atau putar untuk angka lain:<'),
      html.indexOf('aria-label="Target maksimum"') >= 0 ? html.indexOf('aria-label="Target maksimum"') : html.indexOf('>Target maksimum<'),
    ];
    for (const i of urutan) expect(i).toBeGreaterThan(-1);
    expect([...urutan].sort((a, b) => a - b)).toEqual(urutan);
    const idJudul = html.match(/<p class="judul-kecil" id="([^"]+)">Pilih target:<\/p>/)?.[1];
    expect(idJudul).toBeTruthy();
    expect(html).toContain(`role="radiogroup" aria-labelledby="${idJudul}"`);
  });

  it('tidak memakai gaya pill/chip', () => {
    expect(render({ targetKb: 200 })).not.toContain('pilihan-chip');
    expect(render({ targetKb: 200 })).toContain('pilihan-fisik');
  });
});

describe('ImageOptions: format PDF', () => {
  it('PDF punya slider kualitas (isinya JPEG) dan penjelasan singkat', () => {
    const html = render({ format: 'pdf', targetKb: null });
    expect(html).toContain('Kualitas');
    expect(html).toContain('Satu halaman seukuran foto.');
  });
});

describe('ImageOptions: kenop dan layar digital', () => {
  it('target aktif: kenop, layar digital, dan "hemat X%" dari ukuran asli', () => {
    const html = renderToString(
      <ImageOptions
        opsi={{ ...opsiAwal('jpg'), targetKb: 200 }}
        dimensiAsli={{ lebar: 4000, tinggi: 3000 }}
        ukuranAsli={1000 * 1024}
        nonaktif={false}
        onUbah={() => {}}
      />,
    );
    expect(html).toContain('class="kenop"');
    expect(html).toContain('class="layar-digital"');
    expect(html).toContain('hemat 80%');
    expect(html).toMatch(/aria-describedby="[^"]+"/);
  });
});

describe('ImageOptions: panel instrumen ubah ukuran', () => {
  it('tuas Persen/Piksel tetap radio asli, berlabel', () => {
    const html = render();
    expect(html).toContain('class="tuas"');
    expect(html.match(/type="radio"[^>]*name="[^"]*-mode"/g)).toHaveLength(2);
  });

  it('mode persen: tombol preset 100/75/50/25 %, yang aktif menyala', () => {
    const html = render({ resize: { mode: 'persen', persen: 50 } });
    for (const p of [100, 75, 50, 25]) expect(html).toContain(`>${p}%</label>`);
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="50"/);
  });

  it('bingkai pratinjau mengecil sesuai skala hasil', () => {
    const html = render({ resize: { mode: 'persen', persen: 50 } });
    expect(html).toMatch(/class="bingkai-skala-isi"[^>]*style="transform:scale\(0.5, 0.5\)"/);
  });

  it('tombol kunci rasio di mode piksel', () => {
    const html = render({ resize: { mode: 'px', lebar: null, tinggi: null, kunciRasio: true } });
    expect(html).toContain('class="tuts-kunci"');
    expect(html).toContain('Kunci rasio');
  });

  it('grup format dijelaskan lewat aria-describedby', () => {
    const html = render({ format: 'pdf' });
    const id = /<fieldset[^>]*aria-describedby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}"`);
  });
});

describe('ImageOptions — panduan "?"', () => {
  it('setiap pilihan punya tombol ?, tetap aktif saat panel nonaktif', () => {
    expect(semuaLegendPunyaTanya(render())).toBe(true);
    const mati = renderToString(
      <ImageOptions opsi={opsiAwal('jpg')} dimensiAsli={{ lebar: 4000, tinggi: 3000 }} nonaktif onUbah={() => {}} />,
    );
    expect(semuaLegendPunyaTanya(mati)).toBe(true);
    for (const j of ['Format hasil', 'Ukuran file', 'Ubah ukuran']) expect(render()).toContain(`aria-label="Penjelasan ${j}"`);
  });
});
