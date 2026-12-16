/** Kualitas 0–1 untuk layar: dua desimal dengan koma, mis. 0,71. */
export const formatKualitas = (q: number) => q.toFixed(2).replace('.', ',');
