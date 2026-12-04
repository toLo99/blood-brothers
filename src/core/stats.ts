import { CLASES, RAREZAS, TODAS } from './data';
import type { ClaseCustodio, Eco, Estado, PlantillaEco, Stats } from './types';

export const STAT_NOMBRES: Record<keyof Stats, string> = { hp: 'Vida', atk: 'Ataque', def: 'Defensa', agi: 'Agilidad', sab: 'Sabiduría' };

export function plantilla(tid: string): PlantillaEco {
  const p = TODAS[tid];
  if (!p) throw new Error(`Plantilla desconocida: ${tid}`);
  return p;
}

export function clase(id: string): ClaseCustodio {
  return CLASES.find((c) => c.id === id) ?? CLASES[0];
}

export function nivelMax(eco: Pick<Eco, 'tid' | 'estrellas'>): number {
  return RAREZAS[plantilla(eco.tid).rareza].nivelMax + eco.estrellas * 10;
}

function escalar(base: Stats, crec: Stats, nivel: number, mult = 1): Stats {
  const r = {} as Stats;
  for (const k of Object.keys(base) as (keyof Stats)[]) r[k] = Math.round((base[k] + crec[k] * (nivel - 1)) * mult);
  return r;
}

export function statsEco(eco: Pick<Eco, 'tid' | 'nivel' | 'estrellas' | 'templado'>): Stats {
  const p = plantilla(eco.tid);
  const st = escalar(p.base, p.crec, eco.nivel, 1 + 0.15 * eco.estrellas);
  for (const k of Object.keys(st) as (keyof Stats)[]) st[k] += eco.templado[k] ?? 0;
  return st;
}

export function statsCustodio(estado: Estado): Stats {
  const c = clase(estado.jugador.clase);
  return escalar(c.base, c.crec, estado.jugador.nivel);
}

/** Poder aproximado, usado para mostrar y para emparejar rivales. */
export function poder(st: Stats): number {
  return Math.round(st.hp * 0.25 + st.atk * 2.2 + st.def * 1.6 + st.agi * 1.2 + st.sab * 1.2);
}

export function poderBanda(estado: Estado): number {
  let total = poder(statsCustodio(estado));
  for (const uid of [...estado.banda, ...estado.reserva]) {
    const e = uid ? estado.ecos.find((x) => x.uid === uid) : undefined;
    if (e) total += poder(statsEco(e));
  }
  return total;
}

export const statsVacias = (): Stats => ({ hp: 0, atk: 0, def: 0, agi: 0, sab: 0 });
