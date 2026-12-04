import { CLASES } from './data';
import type { Combatiente } from './battle';
import { ecoPorUid } from './state';
import { clase, plantilla, statsCustodio, statsEco } from './stats';
import type { Eco, Estado } from './types';

export function combatienteEco(e: Pick<Eco, 'uid' | 'tid' | 'nivel' | 'estrellas' | 'templado'>, id = e.uid, esJefe = false): Combatiente {
  const p = plantilla(e.tid);
  const st = statsEco(e);
  return { id, nombre: p.nombre, tid: p.id, nivel: e.nivel, afinidad: p.afinidad, st, hp: st.hp, hpMax: st.hp, habilidad: p.habilidad, esJefe };
}

export function combatienteCustodio(est: Estado): Combatiente {
  const c = clase(est.jugador.clase) ?? CLASES[0];
  const st = statsCustodio(est);
  return { id: 'custodio', nombre: est.jugador.nombre, clase: c.id, nivel: est.jugador.nivel, afinidad: c.afinidad, st, hp: st.hp, hpMax: st.hp, habilidad: c.habilidad };
}

/** Banda del jugador en orden: Custodio, 3 activos y 3 reservas. */
export function bandaJugador(est: Estado, hp?: Record<string, number>): Combatiente[] {
  const lista: Combatiente[] = [combatienteCustodio(est)];
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = ecoPorUid(est, uid);
    if (e) lista.push(combatienteEco(e));
  }
  if (hp) for (const c of lista) if (hp[c.id] !== undefined) c.hp = Math.min(c.hpMax, hp[c.id]);
  return lista;
}

/** Enemigo genérico a partir de una plantilla y nivel. */
export function enemigo(tid: string, nivel: number, idx: number, esJefe = false): Combatiente {
  return combatienteEco({ uid: `x${idx}`, tid, nivel, estrellas: 0, templado: { hp: 0, atk: 0, def: 0, agi: 0, sab: 0 } }, `x${idx}`, esJefe);
}
