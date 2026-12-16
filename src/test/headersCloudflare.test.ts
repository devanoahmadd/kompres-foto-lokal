import { describe, expect, it } from 'vitest';
import { buatHeaders } from '../../vite-plugins/headersCloudflare.ts';
import { CSP_PRODUKSI, FILE_SW } from '../../vite-plugins/csp.ts';

describe('buatHeaders', () => {
  it('CSP untuk semua path, dilepas untuk file service worker', () => {
    expect(buatHeaders('default-src x', ['/sw.js', '/registerSW.js'])).toBe(
      '/*\n  Content-Security-Policy: default-src x\n/sw.js\n  ! Content-Security-Policy\n/registerSW.js\n  ! Content-Security-Policy\n',
    );
  });
  it('default memakai CSP_PRODUKSI dan FILE_SW', () => {
    const h = buatHeaders();
    expect(h).toContain(`Content-Security-Policy: ${CSP_PRODUKSI}`);
    for (const f of FILE_SW) expect(h).toContain(`${f}\n  ! Content-Security-Policy`);
  });
});
