import { expect, test } from '@playwright/test';
import { buatGambarUji, buatPdfHalaman, periksaStorageKosong, tungguSwMengontrol } from './bantu';

// Worker yang dimuat dari URL tidak mewarisi CSP <meta> dokumen; ia memakai header respons.
// Jadi CSP juga harus dikirim sebagai header HTTP untuk setiap respons, termasuk file JS.
test('CSP dikirim sebagai header HTTP, termasuk untuk file JS', async ({ request }) => {
  const html = await request.get('/');
  expect(html.headers()['content-security-policy']).toContain("connect-src 'none'");

  const body = await html.text();
  const js = body.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  expect(js, 'skrip utama di index.html').toBeDefined();
  const aset = await request.get(js ?? '');
  expect(aset.headers()['content-security-policy']).toContain("connect-src 'none'");
});

test('aplikasi tetap terbuka offline, tanpa request eksternal dan tanpa storage', async ({
  page,
  context,
  baseURL,
}) => {
  const requests: string[] = [];
  const galatCsp: string[] = [];
  context.on('request', (r) => requests.push(r.url()));
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) galatCsp.push(m.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kompres Foto Lokal');

  // Tunggu service worker aktif dan mengontrol halaman (precache selesai).
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect(page.getByText('Siap dipakai offline')).toBeVisible();

  const luar = requests.filter((u) => !u.startsWith(baseURL ?? '') && !u.startsWith('data:') && !u.startsWith('blob:'));
  expect(luar, 'request ke luar origin lokal').toEqual([]);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kompres Foto Lokal');
  await expect(page.getByRole('heading', { name: 'Taruh foto atau PDF di sini' })).toBeVisible();

  const storage = await page.evaluate(() => ({
    local: localStorage.length,
    session: sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });

  expect(galatCsp, 'pelanggaran CSP di console').toEqual([]);
});

test('offline: foto dan PDF diproses, tanpa request baru, tanpa storage; Object URL dicabut setelah reset', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await tungguSwMengontrol(page);
  const png = await buatGambarUji(page, 1600, 1000);
  const pdf = await buatPdfHalaman(context, 3);
  await context.setOffline(true);
  await page.reload();
  const requests: string[] = [];
  context.on('request', (r) => requests.push(r.url()));

  const muatDanProses = async (nama: string, mimeType: string, buffer: Buffer) => {
    await page.locator('input[type="file"]').setInputFiles({ name: nama, mimeType, buffer });
    await page.getByRole('button', { name: 'Proses' }).click();
    await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('link', { name: 'Unduh' })).toBeVisible();
    const urls = await page.evaluate(() => [...document.querySelectorAll('img')].map((e) => e.getAttribute('src') ?? ''));
    const blob = urls.filter((u) => u.startsWith('blob:'));
    expect(blob.length).toBeGreaterThan(1);
    const bisaDimuat = (daftar: string[]) =>
      page.evaluate(
        (d) =>
          Promise.all(
            d.map(
              (u) =>
                new Promise<boolean>((ok) => {
                  const img = new Image();
                  img.onload = () => ok(true);
                  img.onerror = () => ok(false);
                  img.src = u;
                }),
            ),
          ),
        daftar,
      );
    // Pembanding: sebelum reset URL masih bisa dimuat (img-src mengizinkan blob:).
    expect(await bisaDimuat(blob)).toEqual(blob.map(() => true));
    await page.getByRole('button', { name: 'Mulai lagi' }).click();
    await expect(page.locator('.bingkai')).toHaveCount(0);
    expect(await bisaDimuat(blob)).toEqual(blob.map(() => false));
  };

  await muatDanProses('uji.png', 'image/png', png);
  await muatDanProses('buku.pdf', 'application/pdf', pdf);

  const luar = requests.filter((u) => !u.startsWith(baseURL ?? '') && !u.startsWith('data:') && !u.startsWith('blob:'));
  expect(luar).toEqual([]);
  expect(await periksaStorageKosong(page)).toEqual({ local: 0, session: 0, idb: 0, cookie: '' });
});
