import { ECOS, ITEMS, NOMBRES_RIVALES } from './data';
import { simularCombate, type Combatiente, type ResultadoCombate } from './battle';
import { bandaJugador, enemigo } from './party';
import { Rng } from './rng';
import { darItem, ecoPorUid, gastarAliento, hoy, hpPlaga, xpJugador } from './state';
import { poder, poderBanda, statsEco } from './stats';
import type { Estado, ItemId, Rareza } from './types';

// ---------- Formación ----------
export function asignar(est: Estado, fila: 'banda' | 'reserva', idx: number, uid: string | null): string | null {
  if (uid && !ecoPorUid(est, uid)) return 'Eco no encontrado.';
  if (idx < 0 || idx > 2) return 'Hueco no válido.';
  if (uid) {
    est.banda = est.banda.map((u) => (u === uid ? null : u));
    est.reserva = est.reserva.map((u) => (u === uid ? null : u));
  }
  est[fila][idx] = uid;
  return null;
}

/** Coloca automáticamente a los Ecos más fuertes. */
export function formacionAuto(est: Estado) {
  const orden = [...est.ecos].sort((a, b) => poder(statsDe(est, a.uid)) - poder(statsDe(est, b.uid))).reverse();
  const ids = orden.slice(0, 6).map((e) => e.uid);
  est.banda = [ids[0] ?? null, ids[1] ?? null, ids[2] ?? null];
  est.reserva = [ids[3] ?? null, ids[4] ?? null, ids[5] ?? null];
}
function statsDe(est: Estado, uid: string) { return statsEco(ecoPorUid(est, uid)!); }

// ---------- Tienda ----------
export function comprar(est: Estado, id: ItemId, moneda: 'ceniza' | 'ambar', n = 1): string | null {
  const it = ITEMS[id];
  const precio = moneda === 'ceniza' ? it.precioCeniza : it.precioAmbar;
  if (!precio) return 'No se vende con esa moneda.';
  const total = precio * n;
  if (est.jugador[moneda] < total) return 'No tienes suficiente.';
  est.jugador[moneda] -= total;
  darItem(est, id, n);
  return null;
}

// ---------- Arena (rivales simulados, sin servidor) ----------
export interface Rival { id: number; nombre: string; poder: number; banda: Combatiente[]; factor: number }

export function rivales(est: Estado, ahora = Date.now()): Rival[] {
  const base = poderBanda(est);
  const nivelMedio = Math.max(1, Math.round(
    est.banda.map((u) => ecoPorUid(est, u)?.nivel ?? 0).filter(Boolean).reduce((a, b) => a + b, 0) / Math.max(1, est.banda.filter(Boolean).length)));
  const semillaDia = hoy(ahora).split('-').reduce((a, x) => a * 31 + Number(x), 7);
  return [0.8, 1.0, 1.2].map((factor, i) => {
    const rng = new Rng(semillaDia ^ (est.arena.victorias + est.arena.derrotas) * 977 ^ (i * 7919));
    const rareza: Rareza = est.jugador.nivel > 25 ? 'E' : est.jugador.nivel > 10 ? 'R' : 'C';
    const pool = ECOS.filter((e) => e.rareza === rareza || (rareza !== 'C' && e.rareza === 'R'));
    const nivel = Math.max(1, Math.round(nivelMedio * factor + (est.jugador.nivel / 3)));
    const banda = Array.from({ length: 5 }, (_, k) => enemigo(rng.pick(pool).id, nivel, k));
    // Ajuste fino de poder para que la dificultad sea la anunciada
    const pRival = banda.reduce((a, c) => a + poder(c.st), 0);
    const k = (base * factor) / Math.max(1, pRival);
    for (const c of banda) {
      for (const s of ['hp', 'atk', 'def'] as const) c.st[s] = Math.max(1, Math.round(c.st[s] * Math.sqrt(k)));
      c.hp = c.hpMax = c.st.hp;
    }
    return { id: i, nombre: rng.pick(NOMBRES_RIVALES), poder: Math.round(banda.reduce((a, c) => a + poder(c.st), 0)), banda, factor };
  });
}

export interface ResultadoArena { res: ResultadoCombate; aliados: Combatiente[]; enemigos: Combatiente[]; puntos: number; ceniza: number; ambar: number }

export function luchaArena(est: Estado, rival: Rival, rng: Rng): ResultadoArena | string {
  if (est.diario.tickets <= 0) return 'No te quedan desafíos hoy. Vuelve mañana.';
  est.diario.tickets--;
  const aliados = bandaJugador(est);
  const enemigos = rival.banda.map((c) => ({ ...c, st: { ...c.st } }));
  const res = simularCombate(aliados, enemigos, rng, { activosEnemigos: 4 });
  let puntos: number, ceniza = 0, ambar = 0;
  if (res.victoria) {
    puntos = Math.round(15 + 15 * rival.factor);
    ceniza = Math.round(150 * rival.factor + est.jugador.nivel * 10);
    ambar = rival.factor > 1 ? 5 : 2;
    est.arena.victorias++;
    xpJugador(est, 20 + est.jugador.nivel * 2);
  } else {
    puntos = -10;
    est.arena.derrotas++;
  }
  est.arena.puntos = Math.max(0, est.arena.puntos + puntos);
  est.jugador.ceniza += ceniza;
  est.jugador.ambar += ambar;
  return { res, aliados, enemigos, puntos, ceniza, ambar };
}

export function clasificacion(est: Estado): { nombre: string; puntos: number; yo?: boolean }[] {
  const rng = new Rng(est.creado >>> 0);
  const filas: { nombre: string; puntos: number; yo?: boolean }[] = NOMBRES_RIVALES.map((n, i) => ({
    nombre: n, puntos: Math.round(900 + i * 35 + rng.next() * 120 + (est.arena.victorias + est.arena.derrotas) * 4),
  }));
  filas.push({ nombre: est.jugador.nombre, puntos: est.arena.puntos, yo: true });
  return filas.sort((a, b) => b.puntos - a.puntos);
}

// ---------- La Plaga (jefe de raid con vida persistente) ----------
export const COSTE_PLAGA = 5;
export const HITOS_PLAGA = [0.25, 0.5, 0.75, 1];

export interface ResultadoPlaga {
  res: ResultadoCombate; aliados: Combatiente[]; enemigos: Combatiente[];
  danio: number; derrotada: boolean; hitos: { hito: number; ambar: number; item?: ItemId }[];
}

export function nivelPlaga(ciclo: number) { return 10 + ciclo * 8; }

export function atacarPlaga(est: Estado, rng: Rng, ahora = Date.now()): ResultadoPlaga | string {
  if (!gastarAliento(est, COSTE_PLAGA, ahora)) return `Necesitas ${COSTE_PLAGA} de Aliento.`;
  const pl = est.plaga;
  const max = hpPlaga(pl.ciclo);
  const jefe = enemigo('plaga', nivelPlaga(pl.ciclo), 0, true);
  jefe.st.hp = max; jefe.hpMax = max; jefe.hp = pl.hpRestante;
  // La Plaga es una esponja de daño: pega con moderación y escala por ciclo
  jefe.st.atk = 18 + 14 * (pl.ciclo - 1); jefe.st.def = 12 + 10 * (pl.ciclo - 1); jefe.st.agi = 8;
  const aliados = bandaJugador(est);
  const res = simularCombate(aliados, [jefe], rng, { maxRondas: 6, activosEnemigos: 1 });
  const danio = Math.max(0, pl.hpRestante - res.hp[jefe.id]);
  pl.hpRestante -= danio;
  pl.danioTotal += danio;
  xpJugador(est, 15 + Math.round(danio / 100));
  const hitos: ResultadoPlaga['hitos'] = [];
  HITOS_PLAGA.forEach((h, i) => {
    if (!pl.recompensas.includes(i) && max - pl.hpRestante >= max * h) {
      pl.recompensas.push(i);
      const ambar = 10 + i * 10;
      est.jugador.ambar += ambar;
      const item: ItemId | undefined = i === 3 ? 'vela_plata' : i === 1 ? 'cristal_atk' : undefined;
      if (item) darItem(est, item);
      hitos.push({ hito: h, ambar, item });
    }
  });
  const derrotada = pl.hpRestante <= 0;
  if (derrotada) {
    pl.ciclo++;
    pl.hpRestante = hpPlaga(pl.ciclo);
    pl.recompensas = [];
  }
  return { res, aliados, enemigos: [jefe], danio, derrotada, hitos };
}
