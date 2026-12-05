import { ECOS, ESTRELLAS_MAX, PACTOS, PITY_L, RAREZAS, type Pacto } from './data';
import { Rng } from './rng';
import { darEco, darItem, ecoPorUid, enFormacion, gastarItem, LIMITE_ECOS, pagar, quitarEcos, semana, xpEco } from './state';
import { nivelMax, plantilla } from './stats';
import type { Eco, Estado, Rareza, Senda } from './types';

// ---------------- Ofrenda (subir de nivel) ----------------
export function xpDeOfrenda(objetivo: Eco, material: Eco): number {
  const p = plantilla(material.tid);
  let xp = RAREZAS[p.rareza].xpOfrenda * (1 + material.nivel * 0.1);
  if (p.afinidad === plantilla(objetivo.tid).afinidad) xp *= 1.5;
  return Math.round(xp);
}
export const costeOfrenda = (materiales: Eco[]) => materiales.reduce((a, m) => a + 30 + m.nivel * 10, 0);

export function validarMateriales(est: Estado, objetivoUid: string, uids: string[]): string | null {
  if (!uids.length) return 'Elige al menos un Eco para ofrecer.';
  if (uids.includes(objetivoUid)) return 'No puede ofrecerse a sí mismo.';
  for (const u of uids) {
    const m = ecoPorUid(est, u);
    if (!m) return 'Eco no encontrado.';
    if (enFormacion(est, u)) return 'No puedes ofrecer Ecos de tu banda.';
    if (m.bloqueado) return 'Hay Ecos protegidos en la selección.';
  }
  return null;
}

export function ofrendar(est: Estado, objetivoUid: string, uids: string[]): { xp: number; subidas: number } | string {
  const obj = ecoPorUid(est, objetivoUid);
  if (!obj) return 'Eco no encontrado.';
  const err = validarMateriales(est, objetivoUid, uids);
  if (err) return err;
  if (obj.nivel >= nivelMax(obj)) return 'Ya está al nivel máximo. Fusiónalo para subir el límite.';
  const mats = uids.map((u) => ecoPorUid(est, u)!);
  if (!pagar(est, { ceniza: costeOfrenda(mats) })) return 'Te falta Ceniza.';
  const xp = mats.reduce((a, m) => a + xpDeOfrenda(obj, m), 0);
  quitarEcos(est, uids);
  const subidas = xpEco(null, obj, xp); // la ofrenda no se beneficia de Memoria Compartida
  return { xp, subidas };
}

// ---------------- Fusión (estrellas y senda) ----------------
export const costeFusion = (e: Eco) => Math.round(600 * (e.estrellas + 1) * { C: 1, R: 1.5, E: 2.5, L: 4 }[plantilla(e.tid).rareza]);
export const esenciasFusion = (e: Eco) => RAREZAS[plantilla(e.tid).rareza].esencias * (e.estrellas + 1);

export function duplicados(est: Estado, e: Eco): Eco[] {
  return est.ecos.filter((x) => x.uid !== e.uid && x.tid === e.tid && !enFormacion(est, x.uid) && !x.bloqueado);
}

export function puedeFusionar(est: Estado, e: Eco): string | null {
  if (e.estrellas >= ESTRELLAS_MAX) return 'Ya tiene todas las estrellas.';
  if (e.nivel < nivelMax(e)) return `Llévalo antes al nivel máximo (${nivelMax(e)}).`;
  if (est.recursos.ceniza < costeFusion(e)) return 'Te falta Ceniza.';
  return null;
}

/** Fusiona con un duplicado (material) o con Esencias (material = null). La primera estrella pide elegir senda. */
export function fusionar(est: Estado, uid: string, material: string | null, senda?: Senda): string | null {
  const e = ecoPorUid(est, uid);
  if (!e) return 'Eco no encontrado.';
  const err = puedeFusionar(est, e);
  if (err) return err;
  if (e.estrellas === 0 && !senda) return 'Elige una senda: Alba o Ceniza.';
  if (material) {
    const m = ecoPorUid(est, material);
    if (!m || m.tid !== e.tid || m.uid === e.uid) return 'Hace falta otro Eco igual.';
    if (enFormacion(est, m.uid) || m.bloqueado) return 'El duplicado está en la banda o protegido.';
  } else if ((est.items.esencia ?? 0) < esenciasFusion(e)) return `Necesitas ${esenciasFusion(e)} Esencias de Eco.`;
  pagar(est, { ceniza: costeFusion(e) });
  if (material) quitarEcos(est, [material]);
  else gastarItem(est, 'esencia', esenciasFusion(e));
  e.estrellas++;
  if (e.estrellas === 1 && senda) e.senda = senda;
  return null;
}

// ---------------- Liberar ----------------
export function valorLiberar(e: Eco) {
  const r = plantilla(e.tid).rareza;
  return { ceniza: 40 + e.nivel * 15, esencias: { C: 0, R: 0, E: 1, L: 3 }[r] + e.estrellas };
}

export function liberar(est: Estado, uids: string[]): { ceniza: number; esencias: number } | string {
  for (const u of uids) {
    const e = ecoPorUid(est, u);
    if (!e) return 'Eco no encontrado.';
    if (enFormacion(est, u)) return 'Saca antes a los Ecos de la banda.';
    if (e.bloqueado) return 'Hay Ecos protegidos en la selección.';
  }
  let ceniza = 0, esencias = 0;
  for (const u of uids) { const v = valorLiberar(ecoPorUid(est, u)!); ceniza += v.ceniza; esencias += v.esencias; }
  quitarEcos(est, uids);
  est.recursos.ceniza += ceniza;
  if (esencias) darItem(est, 'esencia', esencias);
  return { ceniza, esencias };
}

export function alternarBloqueo(est: Estado, uid: string) {
  const e = ecoPorUid(est, uid);
  if (e) e.bloqueado = !e.bloqueado;
}

// ---------------- Pactos (invocación) ----------------
const LEGENDARIOS = ECOS.filter((e) => e.rareza === 'L');
export function destacadoSemana(ahora = Date.now()): string { return LEGENDARIOS[semana(ahora) % LEGENDARIOS.length].id; }

export function pacto(id: string): Pacto { return PACTOS.find((p) => p.id === id)!; }

export function puedePactar(est: Estado, p: Pacto): string | null {
  if (est.ecos.length + p.tiradas > LIMITE_ECOS) return `Tu banda está llena (${LIMITE_ECOS} Ecos). Libera alguno antes.`;
  if (p.coste.gratis && !est.diario.pactoGratis) return 'Ya has hecho el pacto de hoy.';
  if (p.coste.ceniza && est.recursos.ceniza < p.coste.ceniza) return 'Te falta Ceniza.';
  if (p.coste.ambar && est.jugador.ambar < p.coste.ambar) return 'Te falta Ámbar.';
  return null;
}

function tirarRareza(rng: Rng, prob: Record<Rareza, number>): Rareza {
  let r = rng.next();
  for (const k of ['L', 'E', 'R', 'C'] as Rareza[]) { r -= prob[k]; if (r < 0) return k; }
  return 'C';
}

export interface ResultadoPacto { ecos: Eco[]; nuevos: boolean[] }

export function pactar(est: Estado, id: string, rng: Rng, ahora = Date.now()): ResultadoPacto | string {
  const p = pacto(id);
  if (!p) return 'Pacto desconocido.';
  const err = puedePactar(est, p);
  if (err) return err;
  if (p.coste.gratis) est.diario.pactoGratis = false;
  if (p.coste.ceniza) est.recursos.ceniza -= p.coste.ceniza;
  if (p.coste.ambar) est.jugador.ambar -= p.coste.ambar;
  const conPity = p.prob.L > 0;
  const rarezas: Rareza[] = [];
  for (let i = 0; i < p.tiradas; i++) {
    let r = tirarRareza(rng, p.prob);
    if (conPity) {
      est.pity++;
      if (est.pity >= PITY_L) r = 'L';
      if (r === 'L') est.pity = 0;
    }
    rarezas.push(r);
  }
  if (p.garantiaE && !rarezas.some((r) => r === 'E' || r === 'L')) rarezas[rarezas.length - 1] = 'E';
  const res: ResultadoPacto = { ecos: [], nuevos: [] };
  for (const r of rarezas) {
    let tid: string;
    if (r === 'L' && p.destacado && rng.chance(0.5)) tid = destacadoSemana(ahora);
    else tid = rng.pick(ECOS.filter((e) => e.rareza === r)).id;
    res.nuevos.push(!est.vistos.includes(tid));
    res.ecos.push(darEco(est, tid, 1));
  }
  est.stats.invocaciones += p.tiradas;
  return res;
}
