/** Generador pseudoaleatorio con semilla (mulberry32). Reproducible para tests y expediciones. */
export class Rng {
  private s: number;
  constructor(semilla: number) { this.s = semilla >>> 0; }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number { return min + Math.floor(this.next() * (max - min + 1)); }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p: number): boolean { return this.next() < p; }
  range(a: number, b: number): number { return a + this.next() * (b - a); }
}

export const semillaAleatoria = () => Math.floor(Math.random() * 2 ** 32);
