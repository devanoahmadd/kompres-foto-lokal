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
  el.scrollIntoView({ behavior: kurangiGerak() ? 'auto' : 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
  return true;
}
