import { ALIENTO_MAX, ALIENTO_REGEN_MS, JEFES, NIVEL_MAX_JUGADOR, RAREZAS, XP_ECO, XP_JUGADOR } from './data';
import { nivelMax, plantilla, statsVacias } from './stats';
import type { Eco, Estado, ItemId } from './types';

export const VERSION_GUARDADO = 1;
const CLAVE = 'pacto_de_ceniza_v1';

export function hoy(ahora = Date.now()): string {
  const d = new Date(ahora);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function hpPlaga(ciclo: number): number {
  const p = JEFES.find((j) => j.id === 'plaga')!;
  return Math.round(p.base.hp * Math.pow(1.6, ciclo - 1));
}

export function nuevoEstado(nombre: string, claseId: string, ahora = Date.now()): Estado {
  const est: Estado = {
    version: VERSION_GUARDADO,
    creado: ahora,
    jugador: { nombre, clase: claseId, nivel: 1, xp: 0, aliento: ALIENTO_MAX(1), alientoTs: ahora, ceniza: 1000, ambar: 90 },
    ecos: [],
    banda: [null, null, null],
    reserva: [null, null, null],
    items: { vela_sebo: 3, vela_plata: 1, tonico: 1 },
    zonasSuperadas: [],
    expedicion: null,
    vistos: [],
    pity: 0,
    uidSeq: 1,
    diario: { fecha: '', tickets: 5, recogido: false },
    arena: { puntos: 1000, victorias: 0, derrotas: 0 },
    plaga: { ciclo: 1, hpRestante: hpPlaga(1), danioTotal: 0, recompensas: [] },
    ajustes: { velocidad: 1, sonido: true },
    stats: { combates: 0, victorias: 0, invocaciones: 0, capturas: 0 },
  };
  // Ecos iniciales
  const a = darEco(est, 'farolillo', 3);
  const b = darEco(est, 'espantajo', 3);
  const c = darEco(est, 'rata_hollin', 2);
  est.banda = [b.uid, c.uid, a.uid];
  actualizarDiario(est, ahora);
  return est;
}

export function darEco(est: Estado, tid: string, nivel = 1): Eco {
  plantilla(tid); // valida
  const eco: Eco = { uid: `e${est.uidSeq++}`, tid, nivel, xp: 0, estrellas: 0, templado: statsVacias() };
  est.ecos.push(eco);
  if (!est.vistos.includes(tid)) est.vistos.push(tid);
  return eco;
}

export function darItem(est: Estado, id: ItemId, n = 1) {
  est.items[id] = (est.items[id] ?? 0) + n;
}

export function gastarItem(est: Estado, id: ItemId, n = 1): boolean {
  if ((est.items[id] ?? 0) < n) return false;
  est.items[id] = (est.items[id] ?? 0) - n;
  return true;
}

export function regenerarAliento(est: Estado, ahora = Date.now()) {
  const j = est.jugador;
  const max = ALIENTO_MAX(j.nivel);
  if (j.aliento >= max) { j.alientoTs = ahora; return; }
  const ticks = Math.floor((ahora - j.alientoTs) / ALIENTO_REGEN_MS);
  if (ticks > 0) {
    j.aliento = Math.min(max, j.aliento + ticks);
    j.alientoTs += ticks * ALIENTO_REGEN_MS;
    if (j.aliento >= max) j.alientoTs = ahora;
  }
}

/** ms hasta el siguiente punto de Aliento (0 si está lleno). */
export function msSiguienteAliento(est: Estado, ahora = Date.now()): number {
  if (est.jugador.aliento >= ALIENTO_MAX(est.jugador.nivel)) return 0;
  return Math.max(0, ALIENTO_REGEN_MS - (ahora - est.jugador.alientoTs));
}

export function gastarAliento(est: Estado, n: number, ahora = Date.now()): boolean {
  regenerarAliento(est, ahora);
  const j = est.jugador;
  if (j.aliento < n) return false;
  const lleno = j.aliento >= ALIENTO_MAX(j.nivel);
  j.aliento -= n;
  if (lleno) j.alientoTs = ahora;
  return true;
}

/** Suma XP al jugador. Devuelve los niveles subidos. Subir de nivel rellena el Aliento. */
export function xpJugador(est: Estado, xp: number): number {
  const j = est.jugador;
  let subidas = 0;
  j.xp += xp;
  while (j.nivel < NIVEL_MAX_JUGADOR && j.xp >= XP_JUGADOR(j.nivel)) {
    j.xp -= XP_JUGADOR(j.nivel);
    j.nivel++;
    subidas++;
  }
  if (j.nivel >= NIVEL_MAX_JUGADOR) j.xp = 0;
  if (subidas) { j.aliento = Math.max(j.aliento, ALIENTO_MAX(j.nivel)); j.ambar += 5 * subidas; }
  return subidas;
}

/** Suma XP a un Eco respetando su nivel máximo. Devuelve niveles subidos. */
export function xpEco(eco: Eco, xp: number): number {
  const max = nivelMax(eco);
  let subidas = 0;
  eco.xp += xp;
  while (eco.nivel < max && eco.xp >= XP_ECO(eco.nivel)) {
    eco.xp -= XP_ECO(eco.nivel);
    eco.nivel++;
    subidas++;
  }
  if (eco.nivel >= max) eco.xp = 0;
  return subidas;
}

export function actualizarDiario(est: Estado, ahora = Date.now()): boolean {
  const f = hoy(ahora);
  if (est.diario.fecha === f) return false;
  est.diario = { fecha: f, tickets: 5, recogido: false };
  return true;
}

export function recogerDiario(est: Estado): { ceniza: number; ambar: number } | null {
  if (est.diario.recogido) return null;
  est.diario.recogido = true;
  const premio = { ceniza: 500 + est.jugador.nivel * 50, ambar: 20 };
  est.jugador.ceniza += premio.ceniza;
  est.jugador.ambar += premio.ambar;
  darItem(est, 'vela_sebo', 1);
  return premio;
}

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
}

export const LIMITE_ECOS = 150;

// ---- Guardado ----
export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function guardar(est: Estado, alm: Almacen) {
  alm.setItem(CLAVE, JSON.stringify(est));
}

export function cargar(alm: Almacen): Estado | null {
  const raw = alm.getItem(CLAVE);
  if (!raw) return null;
  try {
    const est = JSON.parse(raw) as Estado;
    if (!est || typeof est !== 'object' || !est.jugador) return null;
    return migrar(est);
  } catch {
    return null;
  }
}

export function borrar(alm: Almacen) { alm.removeItem(CLAVE); }

function migrar(est: Estado): Estado {
  // v1: sin migraciones todavía. Aquí irán los cambios de formato futuros.
  est.version = VERSION_GUARDADO;
  est.ajustes ??= { velocidad: 1, sonido: true };
  return est;
}

export function exportar(est: Estado): string { return btoa(unescape(encodeURIComponent(JSON.stringify(est)))); }
export function importar(codigo: string): Estado | null {
  try {
    const est = JSON.parse(decodeURIComponent(escape(atob(codigo.trim())))) as Estado;
    return est?.jugador ? migrar(est) : null;
  } catch { return null; }
}

export function rarezaDe(tid: string) { return RAREZAS[plantilla(tid).rareza]; }
