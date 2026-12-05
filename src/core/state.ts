import { ALIENTO_BASE, ALIENTO_REGEN_MS, CAPITULOS, JEFES, NIVEL_MAX_JUGADOR, XP_ECO, XP_JUGADOR } from './data';
import { nivelMax, plantilla } from './stats';
import type { Eco, EdificioId, Estado, ItemId, Recursos } from './types';

export const VERSION_GUARDADO = 3;
const CLAVE = 'pacto_de_ceniza_III_v1';

export function hoy(ahora = Date.now()): string {
  const d = new Date(ahora);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Número de semana desde una fecha fija (para eventos semanales). */
export function semana(ahora = Date.now()): number { return Math.floor((ahora / 86400000 + 3) / 7); }

export function hpEclipse(ciclo: number): number {
  const p = JEFES.find((j) => j.id === 'sol_negro')!;
  return Math.round(p.base.hp * Math.pow(1.6, ciclo - 1));
}

export function nuevoEstado(nombre: string, claseId: string, ahora = Date.now()): Estado {
  const est: Estado = {
    version: VERSION_GUARDADO,
    creado: ahora,
    jugador: { nombre, clase: claseId, nivel: 1, xp: 0, aliento: ALIENTO_BASE(1), alientoTs: ahora, ambar: 90 },
    recursos: { ceniza: 1200, hierro: 200, cera: 60, saber: 0 },
    produccionTs: ahora,
    edificios: { consistorio: 1, mercado: 1, fundicion: 1, cereria: 0, biblioteca: 0, forja: 1, hospicio: 0, campanario: 0 },
    investigado: [],
    ecos: [],
    reliquias: [],
    banda: [null, null, null],
    reserva: [null, null],
    items: { vela_sebo: 3, sello_sangre: 1, tonico: 1 },
    capitulos: Object.fromEntries(CAPITULOS.map((c) => [c.id, { estrellas: [false, false, false], superado: false }])),
    campana: null,
    rito: null,
    vistos: [],
    historiaVista: [],
    pity: 0,
    uidSeq: 1,
    diario: { fecha: '', tickets: 5, recogido: false, pactoGratis: true },
    duelos: { puntos: 1000, victorias: 0, derrotas: 0 },
    eclipse: { ciclo: 1, hpRestante: hpEclipse(1), danioTotal: 0, recompensas: [] },
    ajustes: { velocidad: 1, sonido: true, auto: false },
    stats: { combates: 0, victorias: 0, invocaciones: 0, pactos: 0, coroMax: 0 },
  };
  const a = darEco(est, 'farolillo', 3);
  const b = darEco(est, 'espantajo', 3);
  const c = darEco(est, 'rata_hollin', 3);
  est.banda = [b.uid, c.uid, a.uid];
  actualizarDiario(est, ahora);
  return est;
}

export const nuevoUid = (est: Estado, pref: string) => `${pref}${est.uidSeq++}`;

export function darEco(est: Estado, tid: string, nivel = 1): Eco {
  plantilla(tid);
  const eco: Eco = { uid: nuevoUid(est, 'e'), tid, nivel: 1, xp: 0, estrellas: 0, senda: null };
  eco.nivel = Math.min(nivel, nivelMax(eco));
  est.ecos.push(eco);
  if (!est.vistos.includes(tid)) est.vistos.push(tid);
  return eco;
}

export function darItem(est: Estado, id: ItemId, n = 1) { est.items[id] = (est.items[id] ?? 0) + n; }
export function gastarItem(est: Estado, id: ItemId, n = 1): boolean {
  if ((est.items[id] ?? 0) < n) return false;
  est.items[id] = (est.items[id] ?? 0) - n;
  return true;
}

export const investigado = (est: Estado, id: string) => est.investigado.includes(id);

// ---------- Recursos ----------
export function puedePagar(est: Estado, coste: Partial<Recursos>): boolean {
  return (Object.entries(coste) as [keyof Recursos, number][]).every(([k, v]) => est.recursos[k] >= v);
}
export function pagar(est: Estado, coste: Partial<Recursos>): boolean {
  if (!puedePagar(est, coste)) return false;
  for (const [k, v] of Object.entries(coste) as [keyof Recursos, number][]) est.recursos[k] -= v;
  return true;
}
export function sumar(est: Estado, r: Partial<Recursos>) {
  for (const [k, v] of Object.entries(r) as [keyof Recursos, number][]) est.recursos[k] += v;
}

// ---------- Aliento ----------
export function alientoMax(est: Estado): number {
  return ALIENTO_BASE(est.jugador.nivel) + 2 * (est.edificios.hospicio ?? 0);
}

export function regenerarAliento(est: Estado, ahora = Date.now()) {
  const j = est.jugador;
  const max = alientoMax(est);
  if (j.aliento >= max) { j.alientoTs = ahora; return; }
  const ticks = Math.floor((ahora - j.alientoTs) / ALIENTO_REGEN_MS);
  if (ticks > 0) {
    j.aliento = Math.min(max, j.aliento + ticks);
    j.alientoTs += ticks * ALIENTO_REGEN_MS;
    if (j.aliento >= max) j.alientoTs = ahora;
  }
}

export function msSiguienteAliento(est: Estado, ahora = Date.now()): number {
  if (est.jugador.aliento >= alientoMax(est)) return 0;
  return Math.max(0, ALIENTO_REGEN_MS - (ahora - est.jugador.alientoTs));
}

export function gastarAliento(est: Estado, n: number, ahora = Date.now()): boolean {
  regenerarAliento(est, ahora);
  const j = est.jugador;
  if (j.aliento < n) return false;
  const lleno = j.aliento >= alientoMax(est);
  j.aliento -= n;
  if (lleno) j.alientoTs = ahora;
  return true;
}

// ---------- Experiencia ----------
export function xpJugador(est: Estado, xp: number): number {
  const j = est.jugador;
  let subidas = 0;
  j.xp += xp;
  while (j.nivel < NIVEL_MAX_JUGADOR && j.xp >= XP_JUGADOR(j.nivel)) { j.xp -= XP_JUGADOR(j.nivel); j.nivel++; subidas++; }
  if (j.nivel >= NIVEL_MAX_JUGADOR) j.xp = 0;
  if (subidas) { j.aliento = Math.max(j.aliento, alientoMax(est)); j.ambar += 5 * subidas; }
  return subidas;
}

export function xpEco(est: Estado | null, eco: Eco, xp: number): number {
  if (est && investigado(est, 'memoria')) xp = Math.round(xp * 1.2);
  const max = nivelMax(eco);
  let subidas = 0;
  eco.xp += xp;
  while (eco.nivel < max && eco.xp >= XP_ECO(eco.nivel)) { eco.xp -= XP_ECO(eco.nivel); eco.nivel++; subidas++; }
  if (eco.nivel >= max) eco.xp = 0;
  return subidas;
}

// ---------- Diario ----------
export function actualizarDiario(est: Estado, ahora = Date.now()): boolean {
  const f = hoy(ahora);
  if (est.diario.fecha === f) return false;
  est.diario = { fecha: f, tickets: 5 + Math.floor((est.edificios.campanario ?? 0) / 2), recogido: false, pactoGratis: true };
  return true;
}

export function recogerDiario(est: Estado): { ceniza: number; ambar: number } | null {
  if (est.diario.recogido) return null;
  est.diario.recogido = true;
  const premio = { ceniza: 500 + est.jugador.nivel * 50, ambar: 20 + 5 * (est.edificios.campanario ?? 0) };
  est.recursos.ceniza += premio.ceniza;
  est.jugador.ambar += premio.ambar;
  darItem(est, 'vela_sebo', 1);
  return premio;
}

// ---------- Ecos ----------
export function ecoPorUid(est: Estado, uid: string | null | undefined): Eco | undefined {
  return uid ? est.ecos.find((e) => e.uid === uid) : undefined;
}
export function enFormacion(est: Estado, uid: string): boolean {
  return est.banda.includes(uid) || est.reserva.includes(uid);
}
export function quitarEcos(est: Estado, uids: string[]) {
  const set = new Set(uids);
  est.ecos = est.ecos.filter((e) => !set.has(e.uid));
  est.banda = est.banda.map((u) => (u && set.has(u) ? null : u));
  est.reserva = est.reserva.map((u) => (u && set.has(u) ? null : u));
  for (const r of est.reliquias) if (r.portador && set.has(r.portador)) r.portador = undefined;
}
export const LIMITE_ECOS = 150;
export const LIMITE_RELIQUIAS = 120;

export function capituloDesbloqueado(est: Estado, id: string): boolean {
  const i = CAPITULOS.findIndex((c) => c.id === id);
  return i === 0 || (i > 0 && !!est.capitulos[CAPITULOS[i - 1].id]?.superado);
}

export function edificioDesbloqueado(est: Estado, desbloqueo?: string): boolean {
  return !desbloqueo || !!est.capitulos[desbloqueo]?.superado;
}
export const nivelEdificio = (est: Estado, id: EdificioId) => est.edificios[id] ?? 0;

// ---------- Guardado ----------
export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function guardar(est: Estado, alm: Almacen) { alm.setItem(CLAVE, JSON.stringify(est)); }

export function cargar(alm: Almacen): Estado | null {
  const raw = alm.getItem(CLAVE);
  if (!raw) return null;
  try {
    const est = JSON.parse(raw) as Estado;
    return est?.jugador ? migrar(est) : null;
  } catch { return null; }
}

export function borrar(alm: Almacen) { alm.removeItem(CLAVE); }

function migrar(est: Estado): Estado {
  est.version = VERSION_GUARDADO;
  est.ajustes ??= { velocidad: 1, sonido: true, auto: false };
  for (const c of CAPITULOS) est.capitulos[c.id] ??= { estrellas: [false, false, false], superado: false };
  return est;
}

export function exportar(est: Estado): string { return btoa(unescape(encodeURIComponent(JSON.stringify(est)))); }
export function importar(codigo: string): Estado | null {
  try {
    const est = JSON.parse(decodeURIComponent(escape(atob(codigo.trim())))) as Estado;
    return est?.jugador && est.recursos ? migrar(est) : null;
  } catch { return null; }
}
