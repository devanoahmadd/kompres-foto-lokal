import { expect, test, type Page } from '@playwright/test';
import { buatGambarNoise, buatGambarUji, buatPdfHalaman, catatGulir } from './bantu';
import { rasioKontras } from '../src/lib/kontras';

test('kenop target: keyboard (panah, PageUp, Home/End) dan satuan terbaca', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  const kenop = page.getByRole('slider', { name: 'Target maksimum' });
  await expect(kenop).toHaveAttribute('aria-valuetext', '200 KB');
  await kenop.focus();
  await page.keyboard.press('ArrowRight');
  await expect(kenop).toHaveAttribute('aria-valuetext', '201 KB');
  await page.keyboard.press('End');
  await expect(kenop).toHaveAttribute('aria-valuetext', '1 MB');
  await expect(page.locator('.layar-digital-nilai')).toHaveText('1');
  await page.keyboard.press('Home');
  await expect(kenop).toHaveAttribute('aria-valuetext', '100 KB');
  await page.getByRole('button', { name: 'Tambah target' }).click();
  await expect(kenop).toHaveAttribute('aria-valuetext', '110 KB');
  await expect(page.locator('.layar-digital-nilai')).toHaveText('110');
});

test('kenop target: seret cakram searah jarum jam menaikkan nilai, tidak melompat di celah bawah', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  const kenop = page.getByRole('slider', { name: 'Target maksimum' });
  // Tunggu animasi masuk panel opsi selesai agar posisi kenop sudah tetap.
  await page.waitForFunction(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
  );
  // Tombol target kini di atas kenop: kenop bisa berada di bawah layar laptop, gulir dulu.
  await page.locator('.kenop-cakram').scrollIntoViewIfNeeded();
  const kotak = await page.locator('.kenop-cakram').boundingBox();
  if (!kotak) throw new Error('kenop tidak terlihat');
  const cx = kotak.x + kotak.width / 2;
  const cy = kotak.y + kotak.height / 2;
  await page.mouse.move(cx, cy - 40);
  await page.mouse.down();
  await page.mouse.move(cx + 40, cy, { steps: 5 });
  // 90° searah jarum jam dari atas ≈ 586 KB (skala log)
  const nilai = Number(await kenop.inputValue());
  expect(nilai).toBeGreaterThan(500);
  expect(nilai).toBeLessThan(700);
  // terus ke celah bawah lalu lewat ke sisi kiri: tetap 1 MB, tidak melompat ke 100 KB
  await page.mouse.move(cx + 5, cy + 40, { steps: 5 });
  await page.mouse.move(cx - 5, cy + 40, { steps: 3 });
  await page.mouse.up();
  await expect(kenop).toHaveAttribute('aria-valuetext', '1 MB');
});

test('kenop: roda tidak membajak scroll saat kenop belum dipegang; klik pusat tidak mengubah nilai', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  const kenop = page.getByRole('slider', { name: 'Target maksimum' });
  await page.waitForFunction(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
  );
  const kotak = await page.locator('.kenop-cakram').boundingBox();
  if (!kotak) throw new Error('kenop tidak terlihat');
  const cx = kotak.x + kotak.width / 2;
  const cy = kotak.y + kotak.height / 2;

  // Kursor lewat di atas kenop sambil menggulir: halaman tergulir, nilai tetap.
  await page.mouse.move(cx, cy);
  const yAwal = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(yAwal);
  await expect(kenop).toHaveValue('200');

  // Klik tepat di pusat: kenop dipegang (fokus), nilai tidak melompat.
  const k2 = await page.locator('.kenop-cakram').boundingBox();
  if (!k2) throw new Error('kenop tidak terlihat');
  await page.mouse.click(k2.x + k2.width / 2, k2.y + k2.height / 2);
  await expect(kenop).toHaveValue('200');
  await expect(kenop).toBeFocused();

  // Setelah dipegang: satu notch roda (100 px) ke atas = 2 langkah = +20 KB.
  await page.mouse.wheel(0, -100);
  await expect(kenop).toHaveValue('220');
});

/** Tekan Tab sampai elemen yang cocok mendapat fokus (maks 60 kali). */
async function tabKe(page: Page, cocok: (el: { tag: string; nama: string; tipe: string }) => boolean) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const el = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      const label = a?.id ? document.querySelector(`label[for="${a.id}"]`)?.textContent : null;
      return {
        tag: a?.tagName.toLowerCase() ?? '',
        nama: (a?.getAttribute('aria-label') ?? label ?? a?.textContent ?? '').trim(),
        tipe: a?.getAttribute('type') ?? '',
      };
    });
    if (cocok(el)) return;
  }
  throw new Error('elemen tidak tercapai dengan Tab');
}

test('alur penuh hanya dengan keyboard: pilih file, opsi, kenop, Proses, Unduh, Mulai lagi', async ({ page }) => {
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 1200, 900, 'image/jpeg', 0.95);
  await tabKe(page, (e) => e.tipe === 'file');
  // Chromium headless kadang tidak memunculkan file chooser dari satu tekanan; Spasi juga tombol
  // aktivasi asli input file, jadi dicoba sebagai cadangan (keduanya tetap murni keyboard).
  let pemilih = page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null);
  await page.keyboard.press('Enter');
  let dialog = await pemilih;
  if (!dialog) {
    pemilih = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
    await page.keyboard.press('Space');
    dialog = await pemilih;
  }
  if (!dialog) throw new Error('file chooser tidak terbuka dari keyboard');
  await dialog.setFiles({ name: 'kunci.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await expect(page.getByRole('heading', { name: 'Opsi gambar' })).toBeVisible();

  // Format WebP lewat panah di grup radio.
  await tabKe(page, (e) => e.nama === 'JPG');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'WebP' })).toBeChecked();

  // Foto JPG: "Batasi ukuran" sudah terpilih bawaan; langsung ke kenop dengan keyboard.
  await expect(page.getByRole('radio', { name: 'Batasi ukuran' })).toBeChecked();
  await tabKe(page, (e) => e.nama === 'Target maksimum');
  await page.keyboard.press('End');
  await expect(page.getByRole('slider', { name: 'Target maksimum' })).toHaveAttribute('aria-valuetext', '1 MB');

  await tabKe(page, (e) => e.nama === 'Proses');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });

  await tabKe(page, (e) => e.nama === 'Unduh');
  const unduh = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await unduh).suggestedFilename()).toBe('kunci-kompres-1mb.webp');

  await tabKe(page, (e) => e.nama === 'Mulai lagi');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Taruh foto atau PDF di sini' })).toBeVisible();
});

test.describe('prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('tidak ada animasi berjalan: kosong, dimuat, memproses PDF, selesai', async ({ page, context }) => {
    const berjalan = () =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a as CSSAnimation).animationName ?? '?'));
    await page.goto('/');
    await page.locator('.bagian-drop').hover();
    expect(await berjalan()).toEqual([]);
    const pdf = await buatPdfHalaman(context, 6);
    await page.locator('input[type="file"]').setInputFiles({ name: 'buku.pdf', mimeType: 'application/pdf', buffer: pdf });
    await expect(page.getByRole('heading', { name: 'Opsi PDF' })).toBeVisible();
    expect(await berjalan()).toEqual([]);
    await page.getByRole('radio', { name: '300' }).check();
    await page.getByRole('button', { name: 'Proses' }).click();
    await expect(page.locator('.layar-proses')).toBeVisible();
    expect(await berjalan()).toEqual([]);
    await expect(page.getByText(/^Selesai: 6 halaman/)).toBeVisible({ timeout: 60_000 });
    expect(await berjalan()).toEqual([]);
  });
});

test.describe('ponsel 375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('tanpa scroll horizontal di setiap tahap; area kerja di atas opsi', async ({ page }) => {
    const lebarLebih = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.goto('/');
    expect(await lebarLebih()).toBe(0);
    const png = await buatGambarUji(page, 3000, 2000);
    await page.locator('input[type="file"]').setInputFiles({ name: 'foto-dengan-nama-yang-sangat-panjang-sekali.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
    expect(await lebarLebih()).toBe(0);
    const kerja = await page.getByRole('region', { name: 'Area kerja' }).boundingBox();
    const opsi = await page.getByRole('complementary', { name: 'Opsi' }).boundingBox();
    expect(kerja && opsi && kerja.y < opsi.y).toBe(true);
    await page.getByRole('button', { name: 'Proses' }).click();
    await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
    expect(await lebarLebih()).toBe(0);
  });

  test('Proses menggulir ke area hasil', async ({ page }) => {
    await page.goto('/');
    const png = await buatGambarUji(page, 800, 600);
    await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
    const proses = page.getByRole('button', { name: 'Proses' });
    await proses.scrollIntoViewIfNeeded();
    const kerja = page.getByRole('region', { name: 'Area kerja' });
    await expect(kerja).not.toBeInViewport({ ratio: 0.5 });
    const gulirArea = await catatGulir(page);
    await proses.click();
    await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
    // Gulir pertama ke awal area kerja (judul file, preview), bukan hanya ekornya.
    expect((await gulirArea())[0]).toBe('start');
    await expect(kerja).toBeInViewport();
    await expect(kerja).toBeFocused();
    await expect(page.getByRole('link', { name: 'Unduh' })).toBeInViewport({ ratio: 1 });
  });

  test('gulir pertama terhenti (mis. layar disentuh) → tetap sampai ke hasil saat selesai', async ({ page }) => {
    await page.goto('/');
    const png = await buatGambarUji(page, 800, 600);
    await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
    const proses = page.getByRole('button', { name: 'Proses' });
    await proses.scrollIntoViewIfNeeded();
    // Sentuhan saat gulir halus menghentikannya tanpa pemberitahuan: tiru dengan membuang gulir pertama.
    await page.evaluate(() => {
      const asli = Element.prototype.scrollIntoView;
      let sudah = false;
      Element.prototype.scrollIntoView = function (arg) {
        if (!sudah) {
          sudah = true;
          return;
        }
        asli.call(this, arg);
      };
    });
    await proses.click();
    await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('link', { name: 'Unduh' })).toBeInViewport({ ratio: 1 });
  });

  // Layar HP kecil: area hasil lebih tinggi dari layar, jadi yang harus terlihat adalah bar unduh.
  for (const kasus of ['foto', 'gabung'] as const) {
    test(`360×640, ${kasus}: tombol Unduh utuh di layar setelah selesai`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.goto('/');
      const png = await buatGambarUji(page, 1200, 1600);
      const berkas = (name: string) => ({ name, mimeType: 'image/png', buffer: png });
      await page.locator('input[type="file"]').setInputFiles(kasus === 'foto' ? [berkas('a.png')] : [berkas('a.png'), berkas('b.png')]);
      await page.getByRole('button', { name: 'Proses' }).click();
      const unduh = page.getByRole('link', { name: 'Unduh' });
      await expect(unduh).toBeVisible({ timeout: 60_000 });
      await expect(unduh).toBeInViewport({ ratio: 1 });
      // Pratinjau yang termuat belakangan tidak boleh mendorong tombol keluar layar lagi.
      await page.waitForTimeout(1500);
      await expect(unduh).toBeInViewport({ ratio: 1 });
    });
  }

  test('selesai: "✓ Selesai", lalu "Ubah pilihan ↓" kembali ke opsi', async ({ page }) => {
    await page.goto('/');
    const png = await buatGambarUji(page, 800, 600);
    await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('button', { name: 'Proses' }).click();
    await expect(page.getByText('✓ Selesai')).toBeVisible({ timeout: 60_000 });
    const ubah = page.getByRole('button', { name: 'Ubah pilihan ↓' });
    await expect(ubah).toBeVisible();
    await ubah.click();
    await expect(page.getByRole('complementary', { name: 'Opsi' })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Proses' })).toBeInViewport();
  });

  test('tombol target 3 + 2 per baris, tinggi ≥ 44 px', async ({ page }) => {
    await page.goto('/');
    const png = await buatGambarUji(page, 800, 600);
    await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
    await page.waitForFunction(() =>
      (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
    );
    const kotak = await page.locator('.pilihan-preset > span').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    );
    expect(kotak).toHaveLength(5);
    for (const k of kotak) expect(k.h).toBeGreaterThanOrEqual(44);
    const [a, b, c, d, e] = kotak;
    if (!a || !b || !c || !d || !e) throw new Error('tombol target kurang');
    for (const k of [b, c]) expect(Math.abs(k.y - a.y)).toBeLessThan(1);
    expect(Math.abs(e.y - d.y)).toBeLessThan(1);
    expect(d.y).toBeGreaterThan(a.y);
    // Baris kedua di tengah: sela kiri dan kanan sama.
    const kiri = d.x - a.x;
    const kanan = c.x + c.w - (e.x + e.w);
    expect(Math.abs(kiri - kanan)).toBeLessThan(2);
    // Urutan: judul "Pilih target:" → tombol → "Atau putar untuk angka lain:" → kenop.
    const yJudul = (await page.getByText('Pilih target:').boundingBox())!.y;
    const yPutar = (await page.getByText('Atau putar untuk angka lain:').boundingBox())!.y;
    const yKenop = (await page.locator('.kenop').boundingBox())!.y;
    expect(yJudul).toBeLessThan(a.y);
    expect(d.y).toBeLessThan(yPutar);
    expect(yPutar).toBeLessThan(yKenop);
  });
});

test('kontras teks tombol: Proses mati, tuts, dan keterangan ≥ 4,5', async ({ page }) => {
  await page.goto('/');
  const warna = (sel: string) =>
    page.locator(sel).first().evaluate((el) => {
      const s = getComputedStyle(el);
      const hex = (c: string) => '#' + (c.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
      let latar = s.backgroundColor;
      for (let p: Element | null = el; p && /rgba\(0, 0, 0, 0\)|transparent/.test(latar); p = p.parentElement) latar = getComputedStyle(p).backgroundColor;
      return { teks: hex(s.color), latar: hex(latar) };
    });
  const proses = await warna('.tombol-proses');
  expect(await page.getByRole('button', { name: 'Proses' })).toBeDisabled();
  expect(rasioKontras(proses.teks, proses.latar)).toBeGreaterThanOrEqual(4.5);
  const ket = await warna('.opsi-kosong p');
  expect(rasioKontras(ket.teks, ket.latar)).toBeGreaterThanOrEqual(4.5);
  const drop = await warna('.drop-bantuan');
  expect(rasioKontras(drop.teks, drop.latar)).toBeGreaterThanOrEqual(4.5);

  const png = await buatGambarUji(page, 400, 300);
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  const tuts = await warna('.pilihan-fisik input:not(:checked) + label');
  expect(rasioKontras(tuts.teks, tuts.latar)).toBeGreaterThanOrEqual(4.5);
  // Tuas "Titik LED": teks pilihan yang tidak aktif tetap terbaca.
  const tuas = await warna('.tuas input:not(:checked) + label');
  expect(rasioKontras(tuas.teks, tuas.latar)).toBeGreaterThanOrEqual(4.5);
});

test('kenop: sorotan pembaca layar seukuran kenop, bukan titik 1 px', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  const slider = await page.getByRole('slider', { name: 'Target maksimum' }).boundingBox();
  const kenop = await page.locator('.kenop').boundingBox();
  expect(slider && kenop).toBeTruthy();
  expect(slider!.width).toBeGreaterThanOrEqual(kenop!.width * 0.9);
  expect(slider!.height).toBeGreaterThanOrEqual(kenop!.height * 0.9);
});

test('laptop: "✓ Selesai" tampil, "Ubah pilihan ↓" tersembunyi', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText('✓ Selesai')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Ubah pilihan ↓' })).toBeHidden();
});

test('laptop: Proses tidak menggulir halaman', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  // Halaman sudah digulir (tombol Proses di layar, area kerja sebagian di atas layar).
  const proses = page.getByRole('button', { name: 'Proses' });
  await proses.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const yAwal = await page.evaluate(() => window.scrollY);
  await proses.click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(yAwal);
});

/** Gaya lingkaran (::before) label tuas. */
const lingkaran = (page: Page, sel: string) =>
  page.locator(sel).first().evaluate((el) => {
    const s = getComputedStyle(el, '::before');
    return { lebarGaris: parseFloat(s.borderTopWidth), warnaGaris: s.borderTopColor };
  });

test('tuas titik LED: mode Kontras Tinggi tetap menandai pilihan aktif (garis lebih tebal)', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  const png = await buatGambarUji(page, 400, 300);
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  const aktif = await lingkaran(page, '.tuas input:checked + label');
  const tidak = await lingkaran(page, '.tuas input:not(:checked) + label');
  expect(aktif.lebarGaris).toBeGreaterThanOrEqual(tidak.lebarGaris + 2);
});

test('tuas titik LED: saat opsi dikunci (memproses), pilihan tak aktif tampak mati', async ({ page }) => {
  await page.goto('/');
  const png = await buatGambarUji(page, 400, 300);
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  const sel = '.tuas input:not(:checked) + label';
  const normal = await lingkaran(page, sel);
  // Fieldset dikunci seperti saat memproses (atribut disabled yang sama dipasang React).
  await page.locator('.tuas').first().evaluate((el) => el.closest('fieldset')?.setAttribute('disabled', ''));
  // Warna garis bertransisi 200 ms: tunggu sampai berubah.
  await expect.poll(async () => (await lingkaran(page, sel)).warnaGaris).not.toBe(normal.warnaGaris);
});
