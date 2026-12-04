import { CRISTAL_STAT, ITEMS, RAREZAS, ZONAS } from './data';
import { simularCombate, type Combatiente, type ResultadoCombate } from './battle';
import { bandaJugador, enemigo } from './party';
import { Rng, semillaAleatoria } from './rng';
import { darEco, darItem, ecoPorUid, gastarAliento, gastarItem, LIMITE_ECOS, xpEco, xpJugador } from './state';
import { nivelMax, plantilla } from './stats';
import type { Estado, ItemId, Puerta, TipoEvento, Zona } from './types';

export const COSTE_PASO = 1;
export const COSTE_JEFE = 3;

export function zona(id: string): Zona {
  const z = ZONAS.find((x) => x.id === id);
  if (!z) throw new Error(`Zona desconocida: ${id}`);
  return z;
}

export function zonaDesbloqueada(est: Estado, id: string): boolean {
  const i = ZONAS.findIndex((z) => z.id === id);
  return i === 0 || (i > 0 && est.zonasSuperadas.includes(ZONAS[i - 1].id));
}

function rngPaso(semilla: number, paso: number, extra = 0) { return new Rng((semilla ^ (paso * 0x9e3779b1) ^ (extra * 0x85ebca6b)) >>> 0); }

export function generarPuertas(z: Zona, paso: number, semilla: number): Puerta[] {
  if (paso >= z.pasos - 1) return [{ pista: 'jefe', evento: 'jefe' }];
  const rng = rngPaso(semilla, paso, 7);
  const n = rng.chance(0.35) ? 3 : 2;
  const tabla: [TipoEvento, number][] = [['combate', 40], ['cofre', 12], ['ceniza', 18], ['descanso', 8], ['trampa', 8], ['errante', 8], ['nada', 6]];
  const total = tabla.reduce((a, [, p]) => a + p, 0);
  const puertas: Puerta[] = [];
  for (let i = 0; i < n; i++) {
    let r = rng.next() * total;
    let ev: TipoEvento = 'nada';
    for (const [e, p] of tabla) { r -= p; if (r <= 0) { ev = e; break; } }
    let pista: Puerta['pista'] = '?';
    if (ev === 'combate' && rng.chance(0.6)) pista = 'combate';
    if (ev === 'cofre' && rng.chance(0.55)) pista = 'cofre';
    if (ev === 'trampa' && rng.chance(0.3)) pista = 'cofre'; // cofre trampa
    if (ev === 'descanso' && rng.chance(0.7)) pista = 'descanso';
    puertas.push({ pista, evento: ev });
  }
  return puertas;
}

export function iniciarExpedicion(est: Estado, zonaId: string, semilla = semillaAleatoria()): string | null {
  if (est.expedicion) return 'Ya hay una expedición en curso.';
  if (!zonaDesbloqueada(est, zonaId)) return 'Zona bloqueada.';
  const z = zona(zonaId);
  est.expedicion = {
    zona: z.id, paso: 0, semilla, hp: {},
    botin: { ceniza: 0, xp: 0, items: {}, ecos: [] },
    opciones: generarPuertas(z, 0, semilla),
  };
  return null;
}

export interface ResultadoPaso {
  evento: TipoEvento;
  texto: string;
  ceniza?: number;
  ambar?: number;
  item?: ItemId;
  combate?: { aliados: Combatiente[]; enemigos: Combatiente[]; res: ResultadoCombate };
  nivelesJugador?: number;
  cautivo?: { tid: string; nivel: number };
  zonaSuperada?: boolean;
  primeraVez?: boolean;
  derrota?: boolean;
}

export function costePaso(est: Estado): number {
  const ex = est.expedicion;
  return ex && ex.opciones[0]?.evento === 'jefe' ? COSTE_JEFE : COSTE_PASO;
}

function bandaViva(est: Estado) {
  const ex = est.expedicion!;
  return bandaJugador(est, ex.hp);
}

export function avanzar(est: Estado, puertaIdx: number, ahora = Date.now()): ResultadoPaso | string {
  const ex = est.expedicion;
  if (!ex) return 'No hay expedición en curso.';
  if (ex.cautivo) return 'Decide antes qué hacer con el Eco vencido.';
  const puerta = ex.opciones[puertaIdx];
  if (!puerta) return 'Camino no válido.';
  if (!gastarAliento(est, costePaso(est), ahora)) return 'No te queda Aliento suficiente.';
  const z = zona(ex.zona);
  const rng = rngPaso(ex.semilla, ex.paso, 100 + puertaIdx);
  const nivelBase = z.nivelEnemigo + Math.floor(ex.paso / 3);
  const r: ResultadoPaso = { evento: puerta.evento, texto: '' };

  const sumarCeniza = (n: number) => { est.jugador.ceniza += n; ex.botin.ceniza += n; r.ceniza = (r.ceniza ?? 0) + n; };

  switch (puerta.evento) {
    case 'nada':
      r.texto = 'Un pasillo vacío. Solo el eco de tus pasos.';
      break;
    case 'ceniza': {
      const n = Math.round((60 + nivelBase * 25) * rng.range(0.8, 1.3));
      sumarCeniza(n);
      r.texto = `Encuentras una bolsa olvidada con ${n} de Ceniza.`;
      break;
    }
    case 'cofre': {
      const t = rng.next();
      if (t < 0.15) { est.jugador.ambar += 5; r.ambar = 5; r.texto = 'El cofre guarda 5 de Ámbar.'; break; }
      const opciones: ItemId[] = t < 0.5 ? ['vela_sebo'] : t < 0.7 ? ['tonico'] : (Object.keys(CRISTAL_STAT) as ItemId[]);
      const it = rng.pick(opciones);
      darItem(est, it); ex.botin.items[it] = (ex.botin.items[it] ?? 0) + 1;
      r.item = it; r.texto = `Abres el cofre: ${ITEMS[it].nombre}.`;
      break;
    }
    case 'descanso': {
      for (const c of bandaViva(est)) ex.hp[c.id] = Math.min(c.hpMax, c.hp + Math.round(c.hpMax * 0.4));
      r.texto = 'Una capilla intacta. La banda recupera fuerzas (+40 % de vida).';
      break;
    }
    case 'trampa': {
      for (const c of bandaViva(est)) if (c.hp > 0) ex.hp[c.id] = Math.max(1, c.hp - Math.round(c.hpMax * 0.15));
      r.texto = '¡Una trampa! La banda pierde un 15 % de vida.';
      break;
    }
    case 'errante': {
      const tid = rng.pick(z.enemigos);
      const nivel = Math.max(1, nivelBase + rng.int(-1, 1));
      ex.cautivo = { tid, nivel };
      r.cautivo = ex.cautivo;
      r.texto = `${plantilla(tid).nombre} vaga perdido entre la Niebla. Quizá acepte un pacto…`;
      break;
    }
    case 'combate':
    case 'jefe': {
      const enemigos: Combatiente[] = [];
      if (puerta.evento === 'jefe') {
        enemigos.push(enemigo(z.jefe, z.nivelEnemigo + Math.floor(z.pasos / 3) + 2, 0, true));
        enemigos.push(enemigo(rng.pick(z.enemigos), nivelBase, 1));
        enemigos.push(enemigo(rng.pick(z.enemigos), nivelBase, 2));
      } else {
        const n = rng.int(1, Math.min(3, 1 + Math.floor((ex.paso + z.nivelEnemigo) / 3)));
        for (let i = 0; i < n; i++) enemigos.push(enemigo(rng.pick(z.enemigos), Math.max(1, nivelBase + rng.int(-1, 1)), i));
      }
      const aliados = bandaViva(est);
      const res = simularCombate(aliados, enemigos, rng);
      r.combate = { aliados, enemigos, res };
      est.stats.combates++;
      for (const a of aliados) ex.hp[a.id] = res.hp[a.id];
      if (!res.victoria) {
        r.derrota = true;
        r.texto = 'La banda cae. Regresáis a la muralla con lo que habíais reunido.';
        est.expedicion = null;
        return r;
      }
      est.stats.victorias++;
      const sumaNiv = enemigos.reduce((a, e) => a + e.nivel * (e.esJefe ? 4 : 1), 0);
      sumarCeniza(Math.round(sumaNiv * 14 * rng.range(0.9, 1.2)));
      const xp = sumaNiv * 9;
      ex.botin.xp += xp;
      r.nivelesJugador = xpJugador(est, xp);
      for (const a of aliados) { const e = ecoPorUid(est, a.id); if (e) xpEco(e, Math.round(xp * 0.8)); }
      if (puerta.evento === 'jefe') {
        r.zonaSuperada = true;
        r.primeraVez = !est.zonasSuperadas.includes(z.id);
        if (r.primeraVez) {
          est.zonasSuperadas.push(z.id);
          est.jugador.ambar += 50; r.ambar = 50;
          darItem(est, 'vela_plata');
          r.item = 'vela_plata';
        }
        r.texto = `¡${plantilla(z.jefe).nombre} ha caído! ${z.nombre} queda libre de la Niebla… por ahora.`;
        est.expedicion = null;
        return r;
      }
      r.texto = '¡Victoria!';
      if (rng.chance(0.3)) {
        const vencido = enemigos.find((e) => !e.esJefe && res.muertosEnemigos.includes(e.id));
        if (vencido?.tid) { ex.cautivo = { tid: vencido.tid, nivel: vencido.nivel }; r.cautivo = ex.cautivo; r.texto += ` ${vencido.nombre} yace vencido y te mira…`; }
      }
      break;
    }
  }
  ex.paso++;
  ex.opciones = generarPuertas(z, ex.paso, ex.semilla);
  return r;
}

export function probCaptura(tid: string, vela: 'vela_sebo' | 'vela_plata'): number {
  if (vela === 'vela_plata') return 1;
  const mod = { C: 1.4, R: 1, E: 0.55, L: 0.25 }[plantilla(tid).rareza];
  return Math.min(0.95, 0.45 * mod);
}

/** Resuelve el Eco vencido. vela=null lo deja ir. Devuelve true si se ha sellado el pacto. */
export function resolverCautivo(est: Estado, vela: 'vela_sebo' | 'vela_plata' | null, rng = new Rng(semillaAleatoria())): boolean | string {
  const ex = est.expedicion;
  if (!ex?.cautivo) return 'No hay ningún Eco vencido.';
  const c = ex.cautivo;
  if (vela === null) { ex.cautivo = undefined; return false; }
  if (est.ecos.length >= LIMITE_ECOS) return `Tu colección está llena (${LIMITE_ECOS}).`;
  if (!gastarItem(est, vela)) return `No te quedan ${ITEMS[vela].nombre}s.`;
  ex.cautivo = undefined;
  if (!rng.chance(probCaptura(c.tid, vela))) return false;
  const e = darEco(est, c.tid, 1);
  e.nivel = Math.min(c.nivel, nivelMax(e));
  ex.botin.ecos.push(c.tid);
  est.stats.capturas++;
  return true;
}

export function usarTonico(est: Estado): string | null {
  if (!est.expedicion) return 'Solo se puede usar durante una expedición.';
  if (!gastarItem(est, 'tonico')) return 'No te quedan Tónicos.';
  est.expedicion.hp = {};
  return null;
}

export function abandonar(est: Estado) { est.expedicion = null; }

export const rarezaNombre = (tid: string) => RAREZAS[plantilla(tid).rareza].nombre;
