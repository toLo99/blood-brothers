import { crearUnidad, type OpcionesCombate, type Unidad } from './tactico';
import { ecoPorUid, investigado } from './state';
import { clase, plantilla, statsCustodio, statsEco } from './stats';
import type { Eco, Estado } from './types';

export function unidadEco(est: Estado | null, e: Eco, id = e.uid, esJefe = false): Unidad {
  const p = plantilla(e.tid);
  const sc = statsEco(est, e);
  return crearUnidad({
    id, lado: 0, nombre: p.nombre, tid: p.id, nivel: e.nivel, afinidad: p.afinidad, oficio: p.oficio,
    st: sc.st, hp: sc.st.hp, hpMax: sc.st.hp, canto: p.canto, modCanto: sc.modCanto, esJefe,
  });
}

export function unidadCustodio(est: Estado): Unidad {
  const c = clase(est.jugador.clase);
  const st = statsCustodio(est);
  return crearUnidad({
    id: 'custodio', lado: 0, nombre: est.jugador.nombre, clase: c.id, nivel: est.jugador.nivel, afinidad: c.afinidad, oficio: c.oficio,
    st, hp: st.hp, hpMax: st.hp, canto: c.canto, himno: c.himno, modCanto: { dano: 1, cura: 1 },
  });
}

/** Banda del jugador: Custodio, 3 activos y 2 reservas. `hp` permite conservar la vida entre combates. */
export function bandaJugador(est: Estado, hp?: Record<string, number>): Unidad[] {
  const lista: Unidad[] = [unidadCustodio(est)];
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = ecoPorUid(est, uid);
    if (e) lista.push(unidadEco(est, e));
  }
  if (hp) for (const u of lista) if (hp[u.id] !== undefined) u.hp = Math.min(u.hpMax, hp[u.id]);
  return lista;
}

export function enemigo(tid: string, nivel: number, idx: number, esJefe = false, fuerza = 1): Unidad {
  const u = unidadEco(null, { uid: `x${idx}`, tid, nivel, xp: 0, estrellas: 0, senda: null }, `x${idx}`, esJefe);
  u.lado = 1;
  return reforzar(u, fuerza);
}

/** Multiplica vida, ataque y sabiduría (la defensa no: con la fórmula de daño se dispararía). */
export function reforzar(u: Unidad, fuerza: number): Unidad {
  if (fuerza === 1) return u;
  for (const k of ['hp', 'atk', 'sab'] as const) u.st[k] = Math.round(u.st[k] * fuerza);
  u.hp = u.hpMax = u.st.hp;
  return u;
}

/** Bonificaciones permanentes que el jugador lleva a cada combate (investigación y reliquias). */
export function opcionesJugador(est: Estado, extra: OpcionesCombate = {}): OpcionesCombate {
  let brasa = 2 + (investigado(est, 'brasa_viva') ? 2 : 0);
  let coro = investigado(est, 'coro_resonante') ? 0.05 : 0;
  for (const uid of est.banda) {
    const e = ecoPorUid(est, uid);
    if (!e) continue;
    const sc = statsEco(est, e);
    brasa += sc.brasa; coro += sc.coro;
  }
  return {
    brasaInicial: Math.min(8, brasa),
    coroExtra: coro,
    himnoMult: investigado(est, 'himno_ardiente') ? 1.3 : 1,
    atkMult: investigado(est, 'filo_templado') ? 1.06 : 1,
    ...extra,
  };
}
