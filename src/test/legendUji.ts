/** Isi setiap <legend> dalam HTML hasil renderToString. */
export function isiLegend(html: string): string[] {
  return [...html.matchAll(/<legend>([\s\S]*?)<\/legend>/g)].map((m) => m[1] ?? '');
}

/** Setiap legend punya tombol "?" yang tidak dinonaktifkan. */
export function semuaLegendPunyaTanya(html: string): boolean {
  const semua = isiLegend(html);
  return semua.length > 0 && semua.every((l) => /<button[^>]*aria-label="Penjelasan /.test(l) && !/<button[^>]*disabled/.test(l));
}
