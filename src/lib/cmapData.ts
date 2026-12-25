/**
 * Semua CMap pdf.js dalam SATU potongan (eager), dimuat lazy oleh pdfSumber.ts.
 * Bila tiap CMap jadi potongan sendiri, ada ~160 file yang harus di-precache satu per satu
 * sehingga aplikasi lama sekali siap offline di jaringan seluler.
 */
export default import.meta.glob<string>('../../node_modules/pdfjs-dist/cmaps/*.bcmap', {
  query: '?inline',
  import: 'default',
  eager: true,
});
