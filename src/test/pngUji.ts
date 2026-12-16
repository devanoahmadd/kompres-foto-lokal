import { deflateSync } from 'node:zlib';

const TABEL_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = (TABEL_CRC[(c ^ x) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function potongan(jenis: string, isi: Uint8Array): Buffer {
  const kepala = Buffer.alloc(8);
  kepala.writeUInt32BE(isi.length, 0);
  kepala.write(jenis, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([kepala.subarray(4), isi])), 0);
  return Buffer.concat([kepala, isi, crc]);
}

/** PNG RGBA berisi noise (sulit dikompres) dengan alfa bergradasi, dibuat di Node untuk tes. */
export function pngNoiseAlfa(lebar: number, tinggi: number, benih = 1): Uint8Array {
  let s = benih;
  const acak = () => ((s = (s * 1103515245 + 12345) >>> 0) >>> 16) & 0xff;
  const baris = lebar * 4 + 1;
  const mentah = Buffer.alloc(baris * tinggi);
  for (let y = 0; y < tinggi; y++) {
    for (let x = 0; x < lebar; x++) {
      const i = y * baris + 1 + x * 4;
      mentah[i] = acak();
      mentah[i + 1] = acak();
      mentah[i + 2] = acak();
      mentah[i + 3] = Math.round((x / lebar) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lebar, 0);
  ihdr.writeUInt32BE(tinggi, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    potongan('IHDR', ihdr),
    potongan('IDAT', deflateSync(mentah)),
    potongan('IEND', Buffer.alloc(0)),
  ]);
}
