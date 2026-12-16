const KB = 1024;
const MB = KB * 1024;

/**
 * Format ukuran file untuk layar digital, gaya Indonesia: "999 B", "282 KB", "3,8 MB".
 * Dibulatkan ke bawah: hasil yang di bawah target tidak pernah tampil sama dengan target.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    throw new RangeError(`Ukuran tidak valid: ${bytes}`);
  }
  if (bytes < KB) return `${Math.floor(bytes)} B`;
  if (bytes < MB) return `${Math.floor(bytes / KB)} KB`;
  const mb = Math.floor((bytes / MB) * 10) / 10;
  return `${String(mb).replace('.', ',')} MB`;
}
