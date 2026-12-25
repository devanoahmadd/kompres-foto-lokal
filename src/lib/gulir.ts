/** Gulir dan fokus halus untuk HP: area hasil dan panel opsi bertumpuk, jadi salah satunya sering di luar layar. */

/** true bila pengguna minta gerak dikurangi. Aman dipanggil tanpa matchMedia (tes, browser lama). */
export function kurangiGerak(): boolean {
  if (typeof globalThis.matchMedia !== 'function') return false;
  return globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** true bila tata letak bertumpuk (HP, ≤ 900 px, sama dengan media query App.css): area kerja di atas opsi. */
export function tataBertumpuk(): boolean {
  if (typeof globalThis.matchMedia !== 'function') return false;
  return globalThis.matchMedia('(max-width: 900px)').matches;
}

/** Bagian atas elemen ada di layar dan masih menyisakan `sisa` px di bawahnya untuk isinya. */
export function terlihat(el: Element, sisa = 120): boolean {
  const { top } = el.getBoundingClientRect();
  return top >= 0 && top <= globalThis.innerHeight - sisa;
}

/**
 * Gulir ke awal elemen (halus, atau lompat bila reduced-motion) lalu pindahkan fokus ke sana.
 * hanyaBilaTakTerlihat: di laptop area hasil sudah terlihat, layar tidak boleh meloncat.
 * Mengembalikan true bila menggulir.
 */
export function gulirKe(el: HTMLElement, opsi: { hanyaBilaTakTerlihat?: boolean } = {}): boolean {
  if (opsi.hanyaBilaTakTerlihat && terlihat(el)) return false;
  gulirDanFokus(el, 'start');
  return true;
}

/**
 * Setelah proses selesai: tombol Unduh ada di dasar area hasil. Bila area itu lebih tinggi dari layar,
 * sejajarkan ujung bawahnya agar tombol langsung terlihat; bila muat, tampilkan dari awal.
 */
export function gulirKeHasil(el: HTMLElement): void {
  gulirDanFokus(el, el.getBoundingClientRect().height > globalThis.innerHeight ? 'end' : 'start');
}

function gulirDanFokus(el: HTMLElement, block: ScrollLogicalPosition) {
  el.scrollIntoView({ behavior: kurangiGerak() ? 'auto' : 'smooth', block });
  el.focus({ preventScroll: true });
}
