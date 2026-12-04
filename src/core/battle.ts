import { HABILIDADES, multAfinidad } from './data';
import { Rng } from './rng';
import type { Afinidad, Habilidad, Stats } from './types';

export interface Combatiente {
  id: string;
  nombre: string;
  tid?: string;          // plantilla de Eco
  clase?: string;        // si es el Custodio
  nivel: number;
  afinidad: Afinidad;
  st: Stats;
  hp: number;
  hpMax: number;
  habilidad: string;
  esJefe?: boolean;
}

export type EventoCombate =
  | { t: 'ronda'; n: number }
  | { t: 'entra'; id: string }
  | { t: 'ataque'; de: string; a: string; danio: number; crit: boolean; mult: number }
  | { t: 'habilidad'; de: string; nombre: string }
  | { t: 'cura'; a: string; valor: number }
  | { t: 'buff'; a: string[]; tipo: 'def' | 'atk' }
  | { t: 'muerte'; id: string }
  | { t: 'fin'; victoria: boolean };

export interface ResultadoCombate {
  victoria: boolean;
  eventos: EventoCombate[];
  hp: Record<string, number>;
  rondas: number;
  danioInfligido: number;
  muertosEnemigos: string[];
}

export interface OpcionesCombate { activosAliados?: number; activosEnemigos?: number; maxRondas?: number }

interface Vivo extends Combatiente { lado: 0 | 1; bAtk: number; bDef: number; activo: boolean }

export function simularCombate(aliados: Combatiente[], enemigos: Combatiente[], rng: Rng, op: OpcionesCombate = {}): ResultadoCombate {
  const nA = op.activosAliados ?? 4;
  const nE = op.activosEnemigos ?? 3;
  const maxRondas = op.maxRondas ?? 30;
  const eventos: EventoCombate[] = [];
  const mk = (c: Combatiente, lado: 0 | 1, i: number, n: number): Vivo =>
    ({ ...c, st: { ...c.st }, lado, bAtk: 0, bDef: 0, activo: i < n && c.hp > 0 });
  const lados: Vivo[][] = [aliados.map((c, i) => mk(c, 0, i, nA)), enemigos.map((c, i) => mk(c, 1, i, nE))];
  let danioInfligido = 0;
  const muertosEnemigos: string[] = [];

  const activos = (l: 0 | 1) => lados[l].filter((u) => u.activo && u.hp > 0);
  const vivos = (l: 0 | 1) => lados[l].filter((u) => u.hp > 0);
  const reponer = (l: 0 | 1) => {
    const max = l === 0 ? nA : nE;
    while (activos(l).length < max) {
      const sig = lados[l].find((u) => !u.activo && u.hp > 0);
      if (!sig) break;
      sig.activo = true;
      eventos.push({ t: 'entra', id: sig.id });
    }
  };

  const golpear = (de: Vivo, a: Vivo, poder: number, magico: boolean) => {
    const mult = multAfinidad(de.afinidad, a.afinidad);
    const atk = de.st.atk * (1 + de.bAtk) + (magico ? de.st.sab * 0.6 : 0);
    const def = a.st.def * (1 + a.bDef);
    const crit = rng.chance(Math.min(0.35, 0.05 + de.st.agi / 800));
    let d = atk * poder * mult * (50 / (50 + def)) * rng.range(0.9, 1.1) * (crit ? 1.5 : 1);
    d = Math.max(1, Math.round(d));
    const real = Math.min(d, a.hp);
    a.hp -= real;
    if (de.lado === 0) danioInfligido += d;
    eventos.push({ t: 'ataque', de: de.id, a: a.id, danio: d, crit, mult });
    if (a.hp <= 0) {
      a.hp = 0;
      a.activo = false;
      eventos.push({ t: 'muerte', id: a.id });
      if (a.lado === 1) muertosEnemigos.push(a.id);
    }
    return real;
  };

  const curar = (de: Vivo, a: Vivo, poder: number) => {
    const v = Math.round(de.st.sab * poder * 1.5 + a.hpMax * 0.05);
    const real = Math.min(v, a.hpMax - a.hp);
    a.hp += real;
    eventos.push({ t: 'cura', a: a.id, valor: real });
  };

  const objetivo = (l: 0 | 1): Vivo | undefined => {
    const c = activos(l);
    if (!c.length) return undefined;
    // El primero de la fila (vanguardia) recibe más golpes
    const pesos = c.map((_, i) => (i === 0 ? 2 : 1));
    let r = rng.next() * pesos.reduce((x, y) => x + y, 0);
    for (let i = 0; i < c.length; i++) { r -= pesos[i]; if (r <= 0) return c[i]; }
    return c[c.length - 1];
  };

  const actuar = (u: Vivo) => {
    const rival: 0 | 1 = u.lado === 0 ? 1 : 0;
    const hab: Habilidad | undefined = HABILIDADES[u.habilidad];
    const prob = hab ? Math.min(0.6, hab.prob + u.st.sab / 400) : 0;
    if (hab && rng.chance(prob)) {
      const aliadosAct = activos(u.lado);
      const heridos = aliadosAct.filter((x) => x.hp < x.hpMax);
      // Las curas solo se lanzan si alguien lo necesita
      if ((hab.tipo === 'cura' || hab.tipo === 'cura_grupo') && !heridos.some((x) => x.hp < x.hpMax * 0.8)) {
        // sigue con ataque normal
      } else {
        eventos.push({ t: 'habilidad', de: u.id, nombre: hab.nombre });
        switch (hab.tipo) {
          case 'golpe': { const o = objetivo(rival); if (o) golpear(u, o, hab.poder, true); return; }
          case 'drenaje': { const o = objetivo(rival); if (o) { const r = golpear(u, o, hab.poder, true); const c = Math.min(Math.round(r / 2), u.hpMax - u.hp); if (c > 0) { u.hp += c; eventos.push({ t: 'cura', a: u.id, valor: c }); } } return; }
          case 'barrido': { for (const o of activos(rival)) golpear(u, o, hab.poder, true); return; }
          case 'cura': { const o = heridos.sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax)[0]; if (o) curar(u, o, hab.poder); return; }
          case 'cura_grupo': { for (const o of aliadosAct) if (o.hp < o.hpMax) curar(u, o, hab.poder); return; }
          case 'escudo': { for (const o of aliadosAct) o.bDef = Math.min(1, o.bDef + hab.poder); eventos.push({ t: 'buff', a: aliadosAct.map((x) => x.id), tipo: 'def' }); return; }
          case 'furia': { u.bAtk = Math.min(1.05, u.bAtk + hab.poder); eventos.push({ t: 'buff', a: [u.id], tipo: 'atk' }); return; }
        }
      }
    }
    const o = objetivo(rival);
    if (o) golpear(u, o, 1, false);
  };

  reponer(0); reponer(1);
  let ronda = 0;
  let victoria = false;
  while (ronda < maxRondas) {
    ronda++;
    eventos.push({ t: 'ronda', n: ronda });
    const orden = [...activos(0), ...activos(1)]
      .map((u) => ({ u, k: u.st.agi * rng.range(0.85, 1.15) }))
      .sort((a, b) => b.k - a.k)
      .map((x) => x.u);
    for (const u of orden) {
      if (u.hp <= 0 || !u.activo) continue;
      actuar(u);
      reponer(0); reponer(1);
      if (!vivos(1).length) { victoria = true; break; }
      if (!vivos(0).length) break;
    }
    if (victoria || !vivos(0).length) break;
  }
  eventos.push({ t: 'fin', victoria });
  const hp: Record<string, number> = {};
  for (const l of lados) for (const u of l) hp[u.id] = u.hp;
  return { victoria, eventos, hp, rondas: ronda, danioInfligido, muertosEnemigos };
}
