import { ECOS, ITEMS, NOMBRES_RIVALES, CLASES } from './data';
import { darReliquia, generarReliquia } from './ciudad';
import { bandaJugador, enemigo, opcionesJugador, reforzar, unidadEco } from './party';
import { Rng } from './rng';
import { alientoMax, darItem, ecoPorUid, gastarAliento, gastarItem, hpEclipse } from './state';
import { clase, escalar, nivelMax, poder, poderEco, statsEco } from './stats';
import { CombateTactico, crearUnidad } from './tactico';
import type { Eco, Estado, ItemId, Rareza, Reliquia, Senda } from './types';

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------- Formación ----------------
export type Zona = 'banda' | 'reserva';

export function asignar(est: Estado, zona: Zona, idx: number, uid: string | null): string | null {
  const destino = est[zona];
  if (idx < 0 || idx >= destino.length) return 'Hueco no válido.';
  if (uid && !ecoPorUid(est, uid)) return 'Eco no encontrado.';
  const previo = destino[idx];
  if (uid) {
    // Si ya estaba en otro hueco, intercambian sitio.
    for (const z of ['banda', 'reserva'] as Zona[]) {
      const i = est[z].indexOf(uid);
      if (i >= 0) { est[z][i] = previo; break; }
    }
  }
  destino[idx] = uid;
  if (!est.banda.some(Boolean)) { destino[idx] = previo; return 'La banda necesita al menos un Eco activo.'; }
  return null;
}

/** Coloca a los cinco Ecos más poderosos; los tres primeros, activos. */
export function formacionAuto(est: Estado) {
  const orden = [...est.ecos].sort((a, b) => poderEco(est, b) - poderEco(est, a)).slice(0, 5).map((e) => e.uid);
  est.banda = [orden[0] ?? null, orden[1] ?? null, orden[2] ?? null];
  est.reserva = [orden[3] ?? null, orden[4] ?? null];
}

// ---------------- Duelos ----------------
export interface EcoRival { tid: string; nivel: number; estrellas: number; senda: Senda | null }
export interface Rival { id: string; nombre: string; clase: string; nivel: number; puntos: number; ecos: EcoRival[]; poder: number }

function nivelMedioBanda(est: Estado): number {
  const ecos = [...est.banda, ...est.reserva].map((u) => ecoPorUid(est, u)).filter(Boolean) as Eco[];
  return ecos.length ? ecos.reduce((a, e) => a + e.nivel, 0) / ecos.length : 1;
}

/** Tres rivales del día (estables hasta que juegues un duelo). */
export function rivales(est: Estado): Rival[] {
  const rng = new Rng(hash(est.diario.fecha + ':' + (est.duelos.victorias * 31 + est.duelos.derrotas * 17)));
  const base = nivelMedioBanda(est);
  const estrellas = Math.min(3, Math.floor(est.jugador.nivel / 15));
  return [0.9, 1.05, 1.2].map((f, i) => {
    const pesos: Record<Rareza, number> = { C: Math.max(0.1, 0.6 - est.jugador.nivel / 60), R: 0.5, E: 0.2 + est.jugador.nivel / 120, L: 0.03 + i * 0.03 };
    const ecos: EcoRival[] = Array.from({ length: 5 }, () => {
      let r = rng.next() * (pesos.C + pesos.R + pesos.E + pesos.L);
      let rar: Rareza = 'C';
      for (const k of ['L', 'E', 'R', 'C'] as Rareza[]) { r -= pesos[k]; if (r < 0) { rar = k; break; } }
      const p = rng.pick(ECOS.filter((e) => e.rareza === rar));
      const est2 = rng.int(0, estrellas);
      const nivel = Math.max(1, Math.min(nivelMax({ tid: p.id, estrellas: est2 }), Math.round(base * f + rng.int(-1, 1))));
      return { tid: p.id, nivel, estrellas: est2, senda: est2 ? rng.pick<Senda>(['alba', 'ceniza']) : null };
    });
    const nivel = Math.max(1, Math.round(est.jugador.nivel * f));
    const cl = rng.pick(CLASES).id;
    const rival: Rival = {
      id: `rv${i}`, nombre: rng.pick(NOMBRES_RIVALES), clase: cl, nivel, ecos,
      puntos: Math.max(0, Math.round(est.duelos.puntos * (0.9 + (f - 0.85) * 0.7) + rng.int(-20, 20))), poder: 0,
    };
    rival.poder = poderRival(rival);
    return rival;
  });
}

function ecoDeRival(e: EcoRival, i: number): Eco { return { uid: `x${i}`, tid: e.tid, nivel: e.nivel, xp: 0, estrellas: e.estrellas, senda: e.senda }; }

export function poderRival(r: Rival): number {
  const c = clase(r.clase);
  return poder(escalar(c.base, c.crec, r.nivel)) + r.ecos.reduce((a, e, i) => a + poder(statsEco(null, ecoDeRival(e, i)).st), 0);
}

const FUERZA_RIVAL = [1.1, 1.25, 1.4];

export function puedeDuelo(est: Estado): string | null {
  if (est.diario.tickets <= 0) return 'No te quedan duelos hoy. Vuelve mañana.';
  if (!est.banda.some(Boolean)) return 'Necesitas al menos un Eco en la banda.';
  return null;
}

export function crearDuelo(est: Estado, r: Rival, rng: Rng): CombateTactico | string {
  const err = puedeDuelo(est);
  if (err) return err;
  est.diario.tickets--;
  const c = clase(r.clase);
  const st = escalar(c.base, c.crec, r.nivel);
  const jefe = crearUnidad({ id: 'xc', lado: 1, nombre: r.nombre, clase: c.id, nivel: r.nivel, afinidad: c.afinidad, oficio: c.oficio, st, hp: st.hp, hpMax: st.hp, canto: c.canto, modCanto: { dano: 1, cura: 1 } });
  // Los rivales también llevan reliquias e investigación: se compensa con un refuerzo según su posición.
  const fuerza = FUERZA_RIVAL[Number(r.id.slice(2))] ?? 1.15;
  reforzar(jefe, fuerza);
  const ecos = r.ecos.map((e, i) => { const u = reforzar(unidadEco(null, ecoDeRival(e, i)), fuerza); u.lado = 1; return u; });
  return new CombateTactico(bandaJugador(est), [jefe, ...ecos], rng, opcionesJugador(est));
}

export interface ResultadoDuelo { puntos: number; ceniza: number; ambar: number }

export function resolverDuelo(est: Estado, r: Rival, comb: CombateTactico): ResultadoDuelo {
  const victoria = comb.estado === 'victoria';
  est.stats.combates++;
  est.stats.coroMax = Math.max(est.stats.coroMax, comb.coroMax);
  const res: ResultadoDuelo = victoria
    ? { puntos: 20 + Math.max(0, Math.round((r.puntos - est.duelos.puntos) / 20)), ceniza: 150 + est.jugador.nivel * 8, ambar: 3 }
    : { puntos: -12, ceniza: 80, ambar: 0 };
  if (victoria) { est.duelos.victorias++; est.stats.victorias++; } else est.duelos.derrotas++;
  est.duelos.puntos = Math.max(0, est.duelos.puntos + res.puntos);
  est.recursos.ceniza += res.ceniza;
  est.jugador.ambar += res.ambar;
  return res;
}

export function rango(puntos: number): string {
  if (puntos >= 1600) return 'Campana de Oro';
  if (puntos >= 1350) return 'Campana de Plata';
  if (puntos >= 1150) return 'Campana de Bronce';
  if (puntos >= 1000) return 'Esquila';
  return 'Cencerro';
}

// ---------------- Eclipse (jefe de vida persistente) ----------------
export const ALIENTO_ECLIPSE = 5;
export const RONDAS_ECLIPSE = 5;
export const HITOS_ECLIPSE = [0.25, 0.5, 0.75, 1];
export const eclipseAbierto = (est: Estado) => !!est.capitulos.caminos?.superado;

export function crearEclipse(est: Estado, rng: Rng, ahora = Date.now()): CombateTactico | string {
  if (!eclipseAbierto(est)) return 'Supera antes el primer capítulo.';
  if (!est.banda.some(Boolean)) return 'Necesitas al menos un Eco en la banda.';
  if (!gastarAliento(est, ALIENTO_ECLIPSE, ahora)) return 'Te falta Aliento.';
  const ciclo = est.eclipse.ciclo;
  const u = enemigo('sol_negro', 6 + ciclo * 6, 0, true);
  u.hpMax = hpEclipse(ciclo);
  u.hp = Math.max(1, est.eclipse.hpRestante);
  u.st.atk = 28 + ciclo * 12;
  u.st.def = 18 + ciclo * 6;
  return new CombateTactico(bandaJugador(est), [u], rng, opcionesJugador(est, { maxRondas: RONDAS_ECLIPSE }));
}

export interface ResultadoEclipse { danio: number; ceniza: number; premios: string[]; derrotado: boolean; reliquia?: Reliquia }

export function resolverEclipse(est: Estado, comb: CombateTactico, rng: Rng): ResultadoEclipse {
  const jefe = comb.lado(1)[0];
  const ciclo = est.eclipse.ciclo;
  const danio = Math.max(0, est.eclipse.hpRestante - jefe.hp);
  est.eclipse.hpRestante = jefe.hp;
  est.eclipse.danioTotal += danio;
  est.stats.combates++;
  est.stats.coroMax = Math.max(est.stats.coroMax, comb.coroMax);
  const res: ResultadoEclipse = { danio, ceniza: Math.round(100 + danio * 0.15), premios: [], derrotado: false };
  est.recursos.ceniza += res.ceniza;
  const frac = 1 - est.eclipse.hpRestante / hpEclipse(ciclo);
  HITOS_ECLIPSE.forEach((h, i) => {
    if (frac + 1e-9 < h || est.eclipse.recompensas.includes(i)) return;
    est.eclipse.recompensas.push(i);
    if (i < 3) {
      const ambar = 15 + ciclo * 5;
      est.jugador.ambar += ambar;
      est.recursos.hierro += 100 * ciclo;
      res.premios.push(`Hito ${Math.round(h * 100)} %: ${ambar} de Ámbar y ${100 * ciclo} de Hierro`);
    } else {
      est.jugador.ambar += 60;
      darItem(est, 'sello_sangre');
      const r = generarReliquia(est, rng, Math.min(5, 2 + ciclo), { minRareza: 'E' });
      if (darReliquia(est, r)) res.reliquia = r;
      res.premios.push('¡Sol Negro derrotado! 60 de Ámbar, un Sello de Sangre y una reliquia épica');
    }
  });
  if (est.eclipse.hpRestante <= 0) {
    res.derrotado = true;
    est.eclipse = { ciclo: ciclo + 1, hpRestante: hpEclipse(ciclo + 1), danioTotal: est.eclipse.danioTotal, recompensas: [] };
  }
  return res;
}

// ---------------- Tienda y objetos ----------------
export interface ArticuloTienda { item: ItemId; moneda: 'ceniza' | 'ambar'; precio: number }
export const TIENDA: ArticuloTienda[] = Object.values(ITEMS).flatMap((d) => [
  ...(d.precioCeniza ? [{ item: d.id, moneda: 'ceniza' as const, precio: d.precioCeniza }] : []),
  ...(d.precioAmbar ? [{ item: d.id, moneda: 'ambar' as const, precio: d.precioAmbar }] : []),
]);

export function comprar(est: Estado, a: ArticuloTienda, n = 1): string | null {
  const total = a.precio * n;
  if (a.moneda === 'ceniza') { if (est.recursos.ceniza < total) return 'Te falta Ceniza.'; est.recursos.ceniza -= total; }
  else { if (est.jugador.ambar < total) return 'Te falta Ámbar.'; est.jugador.ambar -= total; }
  darItem(est, a.item, n);
  return null;
}

/** Lonja: cambia Ceniza por los recursos escasos. */
export const LONJA: Record<'hierro' | 'cera' | 'saber', number> = { hierro: 6, cera: 8, saber: 25 };
export function cambiar(est: Estado, recurso: keyof typeof LONJA, cantidad: number): string | null {
  const coste = LONJA[recurso] * cantidad;
  if (cantidad <= 0) return 'Cantidad no válida.';
  if (est.recursos.ceniza < coste) return 'Te falta Ceniza.';
  est.recursos.ceniza -= coste;
  est.recursos[recurso] += cantidad;
  return null;
}

export function usarElixir(est: Estado): string | null {
  if (est.jugador.aliento >= alientoMax(est)) return 'Ya tienes el Aliento al máximo.';
  if (!gastarItem(est, 'elixir_aliento')) return 'No te quedan Elixires.';
  est.jugador.aliento = alientoMax(est);
  return null;
}
