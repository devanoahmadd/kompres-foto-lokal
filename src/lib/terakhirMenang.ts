export type HasilTerakhir<R> = { usang: boolean; nilai: R };

export type FungsiTerakhir<A extends unknown[], R> = ((...a: A) => Promise<HasilTerakhir<R>>) & {
  /** Menandai semua panggilan yang sedang berjalan sebagai usang. */
  batalkan(): void;
};

/**
 * Membungkus fungsi async sehingga hanya panggilan terakhir yang dianggap berlaku.
 * Panggilan lama yang selesai belakangan ditandai `usang: true` agar hasilnya diabaikan.
 */
export function terakhirMenang<A extends unknown[], R>(fn: (...a: A) => Promise<R>): FungsiTerakhir<A, R> {
  let terbaru = 0;
  const bungkus = async (...a: A) => {
    const id = ++terbaru;
    const nilai = await fn(...a);
    return { usang: id !== terbaru, nilai };
  };
  return Object.assign(bungkus, {
    batalkan: () => {
      terbaru++;
    },
  });
}
