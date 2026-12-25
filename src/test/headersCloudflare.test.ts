import { describe, expect, it } from 'vitest';
import { buatHeaders } from '../../vite-plugins/headersCloudflare.ts';
import { CSP_PRODUKSI, FILE_SW } from '../../vite-plugins/csp.ts';

describe('buatHeaders', () => {
  it('CSP untuk semua path, dilepas untuk file service worker', () => {
    expect(buatHeaders('default-src x', ['/sw.js', '/registerSW.js'])).toBe(
      '/*\n  Content-Security-Policy: default-src x\n' +
        '/\n  Cache-Control: public, max-age=0, must-revalidate, no-transform\n' +
        '/sw.js\n  ! Content-Security-Policy\n/registerSW.js\n  ! Content-Security-Policy\n',
    );
  });
  // no-transform juga mematikan kompresi Cloudflare, jadi tidak boleh mengenai aset besar.
  it('no-transform hanya untuk halaman HTML di "/"', () => {
    const h = buatHeaders();
    expect(h).toMatch(/^\/\n {2}Cache-Control: .*no-transform$/m);
    expect(h.match(/no-transform/g)).toHaveLength(1);
  });
  it('default memakai CSP_PRODUKSI dan FILE_SW', () => {
    const h = buatHeaders();
    expect(h).toContain(`Content-Security-Policy: ${CSP_PRODUKSI}`);
    for (const f of FILE_SW) expect(h).toContain(`${f}\n  ! Content-Security-Policy`);
  });
});
