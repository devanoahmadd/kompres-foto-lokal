/** "-75%" bila mengecil, "+12% lebih besar" bila membesar. */
export function labelPerubahan(asli: number, hasil: number): string {
  const persen = Math.round(((hasil - asli) / asli) * 100);
  if (persen > 0) return `+${persen}% lebih besar`;
  if (persen === 0) return '0%';
  return `${persen}%`;
}
