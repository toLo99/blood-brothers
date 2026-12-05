import { CLASES, RAREZAS, TODAS } from './data';
import type { ClaseCustodio, Eco, Estado, ModReliquia, PlantillaEco, Reliquia, Stats } from './types';

export const STAT_NOMBRES: Record<keyof Stats, string> = { hp: 'Vida', atk: 'Ataque', def: 'Defensa', agi: 'Agilidad', sab: 'Sabiduría' };
export const STATS: (keyof Stats)[] = ['hp', 'atk', 'def', 'agi', 'sab'];
export const statsVacias = (): Stats => ({ hp: 0, atk: 0, def: 0, agi: 0, sab: 0 });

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

export function escalar(base: Stats, crec: Stats, nivel: number, mult = 1): Stats {
  const r = statsVacias();
  for (const k of STATS) r[k] = Math.round((base[k] + crec[k] * (nivel - 1)) * mult);
  return r;
}

/** Modificadores finales de una reliquia según su nivel de mejora. */
export function modsReliquia(r: Reliquia): ModReliquia {
  const f = 1 + 0.08 * r.mejora;
  const m: ModReliquia = {};
  for (const [k, v] of Object.entries(r.mods) as [keyof ModReliquia, number][]) {
    m[k] = k === 'brasa' || k === 'coro' ? v : Math.round(v * f);
  }
  return m;
}

export function reliquiasDe(est: Estado, uid: string): Reliquia[] {
  return est.reliquias.filter((r) => r.portador === uid);
}

export interface StatsCompletas { st: Stats; brasa: number; coro: number; modCanto: { dano: number; cura: number } }

export function statsEco(est: Estado | null, eco: Eco): StatsCompletas {
  const p = plantilla(eco.tid);
  const st = escalar(p.base, p.crec, eco.nivel, 1 + 0.15 * eco.estrellas);
  const modCanto = { dano: 1, cura: 1 };
  if (eco.senda === 'alba') { st.hp = Math.round(st.hp * 1.1); st.def = Math.round(st.def * 1.1); st.sab = Math.round(st.sab * 1.15); modCanto.cura = 1.3; }
  if (eco.senda === 'ceniza') { st.atk = Math.round(st.atk * 1.12); st.agi = Math.round(st.agi * 1.1); modCanto.dano = 1.3; }
  let brasa = 0, coro = 0;
  if (est) {
    for (const r of reliquiasDe(est, eco.uid)) {
      const m = modsReliquia(r);
      for (const k of STATS) st[k] += m[k] ?? 0;
      brasa += m.brasa ?? 0;
      coro += m.coro ?? 0;
    }
  }
  return { st, brasa, coro, modCanto };
}

export function statsCustodio(est: Pick<Estado, 'jugador'>): Stats {
  const c = clase(est.jugador.clase);
  return escalar(c.base, c.crec, est.jugador.nivel);
}

/** Poder aproximado, para mostrar y emparejar rivales. */
export function poder(st: Stats): number {
  return Math.round(st.hp * 0.25 + st.atk * 2.2 + st.def * 1.6 + st.agi * 1.2 + st.sab * 1.2);
}

export function poderEco(est: Estado, e: Eco): number { return poder(statsEco(est, e).st); }

export function poderBanda(est: Estado): number {
  let total = poder(statsCustodio(est));
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = uid ? est.ecos.find((x) => x.uid === uid) : undefined;
    if (e) total += poderEco(est, e);
  }
  return total;
}
