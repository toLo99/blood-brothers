import { CRISTAL_STAT, ESTRELLAS_MAX, ITEMS, RAREZAS, TEMPLE_MAX } from './data';
import { ecoPorUid, enFormacion, gastarItem, quitarEcos, xpEco } from './state';
import { nivelMax, plantilla } from './stats';
import type { Eco, Estado, ItemId } from './types';

/** XP que aporta un Eco al ser ofrecido. */
export function xpOfrenda(ofrenda: Eco, objetivo: Eco): number {
  const p = plantilla(ofrenda.tid);
  let xp = RAREZAS[p.rareza].xpOfrenda + ofrenda.nivel * 15 + ofrenda.estrellas * 200;
  if (p.afinidad === plantilla(objetivo.tid).afinidad) xp = Math.round(xp * 1.5);
  return xp;
}

export function costeOfrenda(uids: string[], est: Estado): number {
  return uids.reduce((a, u) => a + 50 * (ecoPorUid(est, u)?.nivel ?? 1), 0);
}

export function ofrendar(est: Estado, objetivoUid: string, uids: string[]): { xp: number; niveles: number } | string {
  const obj = ecoPorUid(est, objetivoUid);
  if (!obj) return 'Eco no encontrado.';
  if (!uids.length) return 'Elige al menos un Eco para ofrecer.';
  if (uids.includes(objetivoUid)) return 'Un Eco no puede ofrecerse a sí mismo.';
  if (obj.nivel >= nivelMax(obj)) return 'Ya está en su nivel máximo. Fusiónalo para que siga creciendo.';
  const ofr = uids.map((u) => ecoPorUid(est, u));
  if (ofr.some((e) => !e)) return 'Eco no encontrado.';
  if (ofr.some((e) => e!.bloqueado)) return 'Hay Ecos protegidos en la selección.';
  if (uids.some((u) => enFormacion(est, u))) return 'Saca de la banda a los Ecos que quieras ofrecer.';
  const coste = costeOfrenda(uids, est);
  if (est.jugador.ceniza < coste) return `Necesitas ${coste} de Ceniza.`;
  est.jugador.ceniza -= coste;
  const xp = ofr.reduce((a, e) => a + xpOfrenda(e!, obj), 0);
  quitarEcos(est, uids);
  const niveles = xpEco(obj, xp);
  return { xp, niveles };
}

export function costeFusion(e: Eco): number { return 1000 * (e.estrellas + 1) * ({ C: 1, R: 2, E: 4, L: 8 }[plantilla(e.tid).rareza]); }

/** Fusión: un Eco a nivel máximo absorbe un duplicado y gana una estrella (+10 niveles máx, +15 % stats). */
export function fusionar(est: Estado, objetivoUid: string, duplicadoUid: string): string | null {
  const a = ecoPorUid(est, objetivoUid);
  const b = ecoPorUid(est, duplicadoUid);
  if (!a || !b || a.uid === b.uid) return 'Elige dos Ecos distintos.';
  if (a.tid !== b.tid) return 'Solo se pueden fusionar Ecos iguales.';
  if (a.estrellas >= ESTRELLAS_MAX) return 'Ya tiene el máximo de estrellas.';
  if (a.nivel < nivelMax(a)) return `Debe estar a nivel máximo (${nivelMax(a)}).`;
  if (b.bloqueado) return 'El duplicado está protegido.';
  if (enFormacion(est, b.uid)) return 'Saca el duplicado de la banda primero.';
  const coste = costeFusion(a);
  if (est.jugador.ceniza < coste) return `Necesitas ${coste} de Ceniza.`;
  est.jugador.ceniza -= coste;
  a.estrellas = Math.min(ESTRELLAS_MAX, a.estrellas + Math.max(1, b.estrellas));
  quitarEcos(est, [b.uid]);
  return null;
}

export function templar(est: Estado, uid: string, cristal: ItemId): string | null {
  const e = ecoPorUid(est, uid);
  const c = CRISTAL_STAT[cristal];
  if (!e || !c) return 'No válido.';
  if (e.templado[c.stat] >= c.valor * TEMPLE_MAX) return 'Ese atributo ya está templado al máximo.';
  if (!gastarItem(est, cristal)) return `No te quedan ${ITEMS[cristal].nombre}.`;
  e.templado[c.stat] += c.valor;
  return null;
}

export function valorLiberar(e: Eco): number { return { C: 80, R: 300, E: 1200, L: 5000 }[plantilla(e.tid).rareza] + e.nivel * 10; }

export function liberar(est: Estado, uids: string[]): number | string {
  const es = uids.map((u) => ecoPorUid(est, u));
  if (es.some((e) => !e)) return 'Eco no encontrado.';
  if (es.some((e) => e!.bloqueado)) return 'Hay Ecos protegidos en la selección.';
  if (uids.some((u) => enFormacion(est, u))) return 'Saca de la banda a los Ecos que quieras liberar.';
  const total = es.reduce((a, e) => a + valorLiberar(e!), 0);
  est.jugador.ceniza += total;
  quitarEcos(est, uids);
  return total;
}
