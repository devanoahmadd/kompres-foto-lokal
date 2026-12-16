import { describe, expect, it } from 'vitest';
import { terakhirMenang } from './terakhirMenang';

function tertunda<T>() {
  let selesai!: (v: T) => void;
  let gagal!: (e: unknown) => void;
  const janji = new Promise<T>((a, b) => {
    selesai = a;
    gagal = b;
  });
  return { janji, selesai, gagal };
}

describe('terakhirMenang', () => {
  it('panggilan lama yang selesai belakangan ditandai usang', async () => {
    const lambat = tertunda<string>();
    const cepat = tertunda<string>();
    const antre = [lambat, cepat];
    const muat = terakhirMenang((nama: string) => (void nama, antre.shift()!.janji));

    const a = muat('A');
    const b = muat('B');
    cepat.selesai('hasil B');
    lambat.selesai('hasil A');

    expect(await b).toEqual({ usang: false, nilai: 'hasil B' });
    expect(await a).toEqual({ usang: true, nilai: 'hasil A' });
  });

  it('panggilan tunggal tidak usang', async () => {
    const muat = terakhirMenang(async (x: number) => x * 2);
    expect(await muat(2)).toEqual({ usang: false, nilai: 4 });
  });

  it('batalkan() membuat panggilan yang sedang berjalan usang', async () => {
    const t = tertunda<number>();
    const muat = terakhirMenang(() => t.janji);
    const a = muat();
    muat.batalkan();
    t.selesai(1);
    expect(await a).toEqual({ usang: true, nilai: 1 });
  });

  it('galat diteruskan', async () => {
    const muat = terakhirMenang(async () => {
      throw new Error('gagal');
    });
    await expect(muat()).rejects.toThrow('gagal');
  });
});
