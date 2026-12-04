import { ECOS, PACTOS, PITY_L, type Pacto } from './data';
import { Rng } from './rng';
import { darEco, LIMITE_ECOS } from './state';
import type { Eco, Estado, Rareza } from './types';

export function pacto(id: string): Pacto {
  const p = PACTOS.find((x) => x.id === id);
  if (!p) throw new Error(`Pacto desconocido: ${id}`);
  return p;
}

function tirarRareza(prob: Record<Rareza, number>, rng: Rng): Rareza {
  let r = rng.next();
  for (const k of ['L', 'E', 'R', 'C'] as Rareza[]) { r -= prob[k]; if (r < 0) return k; }
  return (['C', 'R', 'E', 'L'] as Rareza[]).find((k) => prob[k] > 0)!;
}

export function puedePagar(est: Estado, p: Pacto): boolean {
  return (p.coste.ceniza ?? 0) <= est.jugador.ceniza && (p.coste.ambar ?? 0) <= est.jugador.ambar;
}

export function invocar(est: Estado, pactoId: string, rng: Rng): Eco[] | string {
  const p = pacto(pactoId);
  if (!puedePagar(est, p)) return 'No tienes suficiente para este pacto.';
  if (est.ecos.length + p.tiradas > LIMITE_ECOS) return `Tu colección está llena (${LIMITE_ECOS}). Ofrece o libera Ecos.`;
  est.jugador.ceniza -= p.coste.ceniza ?? 0;
  est.jugador.ambar -= p.coste.ambar ?? 0;
  const usaPity = (p.coste.ambar ?? 0) > 0;
  const rarezas: Rareza[] = [];
  for (let i = 0; i < p.tiradas; i++) {
    let r = tirarRareza(p.prob, rng);
    if (usaPity) {
      est.pity++;
      if (est.pity >= PITY_L) r = 'L';
      if (r === 'L') est.pity = 0;
    }
    rarezas.push(r);
  }
  if (p.garantiaE && !rarezas.some((r) => r === 'E' || r === 'L')) rarezas[rarezas.length - 1] = 'E';
  const res = rarezas.map((r) => darEco(est, rng.pick(ECOS.filter((e) => e.rareza === r)).id, 1));
  est.stats.invocaciones += p.tiradas;
  return res;
}
