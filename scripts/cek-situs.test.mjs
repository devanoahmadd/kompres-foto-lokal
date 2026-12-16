import { describe, expect, it } from 'vitest';
import { CSP_PRODUKSI } from '../vite-plugins/csp.ts';
import { buatHeaders } from '../vite-plugins/headersCloudflare.ts';
import { nilaiCekSitus } from './cek-situs.mjs';

const HTML = '<!doctype html><html><head></head><body><div id="root"></div></body></html>';

/** Hasil pengambilan situs yang sempurna; tiap tes mengubah satu bagian. */
const sempurna = () => ({
  htmlSitus: HTML,
  htmlDist: HTML,
  cspIndex: CSP_PRODUKSI,
  cspWorker: CSP_PRODUKSI,
  cspSw: null,
  tipeSw: 'application/javascript',
  isiHeadersSitus: null,
  isiHeadersDist: buatHeaders(),
});

describe('nilaiCekSitus', () => {
  it('masukan sempurna → tanpa masalah', () => {
    expect(nilaiCekSitus(sempurna())).toEqual([]);
  });

  it('HTML berbeda (skrip disuntik hosting) → masalah HTML', () => {
    const r = { ...sempurna(), htmlSitus: HTML.replace('</body>', '<script src="/cdn-cgi/x.js"></script></body>') };
    const masalah = nilaiCekSitus(r);
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/HTML/);
  });

  it('CSP index berbeda → masalah index', () => {
    const masalah = nilaiCekSitus({ ...sempurna(), cspIndex: "default-src *" });
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/index/);
  });

  it('cspWorker null → masalah worker', () => {
    const masalah = nilaiCekSitus({ ...sempurna(), cspWorker: null });
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/worker/);
  });

  it('CSP dengan spasi/urutan direktif berbeda tetap dianggap sama', () => {
    const acak = CSP_PRODUKSI.split(';').map((d) => d.trim()).filter(Boolean).reverse().join(';  ');
    expect(nilaiCekSitus({ ...sempurna(), cspIndex: acak, cspWorker: acak })).toEqual([]);
  });

  it('cspSw terisi → masalah sw.js', () => {
    const masalah = nilaiCekSitus({ ...sempurna(), cspSw: CSP_PRODUKSI });
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/sw\.js/);
  });

  it("tipeSw 'text/html' (fallback SPA) → masalah sw.js", () => {
    const masalah = nilaiCekSitus({ ...sempurna(), tipeSw: 'text/html' });
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/sw\.js/);
  });

  it('tipeSw null → masalah sw.js', () => {
    const masalah = nilaiCekSitus({ ...sempurna(), tipeSw: null });
    expect(masalah[0]).toMatch(/sw\.js/);
  });

  it('/_headers 404 (isiHeadersSitus null) → lulus', () => {
    expect(nilaiCekSitus({ ...sempurna(), isiHeadersSitus: null })).toEqual([]);
  });

  it('/_headers dijawab fallback SPA (200 berisi index.html) → lulus', () => {
    expect(nilaiCekSitus({ ...sempurna(), isiHeadersSitus: HTML })).toEqual([]);
  });

  it('/_headers menyajikan isi yang sama dengan dist/_headers → masalah _headers', () => {
    const masalah = nilaiCekSitus({ ...sempurna(), isiHeadersSitus: buatHeaders() });
    expect(masalah).toHaveLength(1);
    expect(masalah[0]).toMatch(/_headers/);
  });
});
