import { CAPITULOS, EDIFICIOS } from './data';
import { darReliquia, generarReliquia } from './ciudad';
import { bandaJugador, enemigo, opcionesJugador } from './party';
import { Rng } from './rng';
import { iniciarRito } from './rito';
import { capituloDesbloqueado, darItem, ecoPorUid, gastarAliento, gastarItem, investigado, regenerarAliento, xpEco, xpJugador } from './state';
import { CombateTactico } from './tactico';
import type { CampanaEnCurso, Capitulo, EnemigoDef, Encuentro, Estado, Heraldo, NodoMapa, Reliquia, TipoNodo } from './types';

/**
 * Campaña en mapa de nodos. Cada capítulo genera un mapa por capas, del Campamento al Bastión.
 * Moverse cuesta Aliento. Los Heraldos (grupos de Ecos hostiles) avanzan un paso hacia ti cada vez que tú das uno:
 * si te alcanzan, te emboscan (actúan primero); si entras tú en su nodo, tienes la iniciativa (+3 de Brasa).
 */

export const NODO_INFO: Record<TipoNodo, { nombre: string; icono: string; desc: string }> = {
  campamento: { nombre: 'Campamento', icono: '⛺', desc: 'Punto de partida. Los Heraldos no se atreven a entrar.' },
  combate: { nombre: 'Combate', icono: '⚔', desc: 'Un grupo de Ecos hostiles.' },
  elite: { nombre: 'Élite', icono: '☠', desc: 'Enemigos duros. Reliquia asegurada.' },
  cofre: { nombre: 'Cofre', icono: '🗝', desc: 'Ceniza y, con suerte, una reliquia o una vela.' },
  aldea: { nombre: 'Aldea', icono: '🏚', desc: 'Un Eco se esconde entre los vecinos. Puedes hablar con él.' },
  santuario: { nombre: 'Santuario', icono: '✚', desc: 'Cura a la banda y levanta a los caídos.' },
  faro: { nombre: 'Faro', icono: '🗼', desc: 'Ilumina todo el mapa y detiene a los Heraldos 3 pasos.' },
  bastion: { nombre: 'Bastión', icono: '🏰', desc: 'El jefe del capítulo. Cuesta 3 de Aliento.' },
};

export const capitulo = (id: string): Capitulo => CAPITULOS.find((c) => c.id === id)!;
export const limiteMovs = (cap: Capitulo) => cap.columnas + 5;

// ---------------- Generación del mapa ----------------
export function generarMapa(cap: Capitulo, rng: Rng): NodoMapa[] {
  const capas = cap.columnas;
  const nodos: NodoMapa[] = [];
  const porCapa: number[][] = [];
  const add = (x: number, y: number, tipo: TipoNodo) => { nodos.push({ id: nodos.length, x, y, tipo, vecinos: [] }); return nodos.length - 1; };
  const unir = (a: number, b: number) => {
    if (a === b || nodos[a].vecinos.includes(b)) return;
    nodos[a].vecinos.push(b); nodos[b].vecinos.push(a);
  };

  porCapa.push([add(0, 0.5, 'campamento')]);
  for (let l = 1; l <= capas; l++) {
    const n = l === 1 ? 2 : rng.int(2, 3);
    const ids: number[] = [];
    for (let i = 0; i < n; i++) ids.push(add(l / (capas + 1), (i + 1) / (n + 1) + rng.range(-0.05, 0.05), 'combate'));
    porCapa.push(ids);
  }
  porCapa.push([add(1, 0.5, 'bastion')]);

  for (let l = 0; l < porCapa.length - 1; l++) {
    const A = porCapa[l], B = porCapa[l + 1];
    A.forEach((a, i) => {
      if (A.length === 1) { B.forEach((b) => unir(a, b)); return; }
      const j = B.length === 1 ? 0 : Math.round((i * (B.length - 1)) / (A.length - 1));
      unir(a, B[j]);
      if (B.length > 1 && rng.chance(0.4)) { const k = j + (rng.chance(0.5) ? 1 : -1); if (k >= 0 && k < B.length) unir(a, B[k]); }
    });
    for (const b of B) {
      if (nodos[b].vecinos.some((v) => A.includes(v))) continue;
      const cerca = [...A].sort((x, y) => Math.abs(nodos[x].y - nodos[b].y) - Math.abs(nodos[y].y - nodos[b].y))[0];
      unir(b, cerca);
    }
    // caminos laterales dentro de la capa: permiten esquivar Heraldos
    if (l >= 1) for (let i = 0; i < A.length - 1; i++) if (rng.chance(0.3)) unir(A[i], A[i + 1]);
  }

  // Tipos de nodo: la primera capa siempre es de combate; los especiales se reparten en el resto.
  const medio = porCapa.slice(2, capas + 1).flat();
  for (let i = medio.length - 1; i > 0; i--) { const j = rng.int(0, i); [medio[i], medio[j]] = [medio[j], medio[i]]; }
  const especiales: TipoNodo[] = ['santuario', 'aldea', 'faro', 'cofre'];
  if (capas >= 7) especiales.push('cofre');
  for (let i = 0; i < 1 + Math.floor((capas - 4) / 2); i++) especiales.push('elite');
  especiales.forEach((t, i) => { if (i < medio.length) nodos[medio[i]].tipo = t; });
  return nodos;
}

/** Capa (columna) de un nodo: 0 es el Campamento y la última el Bastión. */
export function capaNodo(c: Pick<CampanaEnCurso, 'nodos'>, id: number): number {
  const ultima = c.nodos[c.nodos.length - 1];
  const xs = [...new Set(c.nodos.map((n) => n.x))].sort((a, b) => a - b);
  return id === ultima.id ? xs.length - 1 : xs.indexOf(c.nodos[id].x);
}

function nivelNodo(cap: Capitulo, c: Pick<CampanaEnCurso, 'nodos'>, id: number) {
  return cap.nivel + Math.floor(capaNodo(c, id) * 0.6);
}

function nuevoHeraldo(c: CampanaEnCurso, cap: Capitulo, rng: Rng, nodo: number): Heraldo {
  const tids = [rng.pick(cap.enemigos), rng.pick(cap.enemigos), rng.chance(0.4) ? rng.pick(cap.elites) : rng.pick(cap.enemigos)];
  return { id: c.sigHeraldo++, nodo, tids, nivel: cap.nivel + 2 + Math.floor(c.movs / 6) };
}

// ---------------- Inicio y consultas ----------------
export function iniciarCampana(est: Estado, capId: string, semilla: number): string | null {
  if (est.campana) return 'Ya tienes una campaña en curso.';
  const cap = CAPITULOS.find((x) => x.id === capId);
  if (!cap) return 'Capítulo desconocido.';
  if (!capituloDesbloqueado(est, capId)) return 'Supera antes el capítulo anterior.';
  if (!est.banda.some(Boolean)) return 'Necesitas al menos un Eco en la banda.';
  const rng = new Rng(semilla);
  const nodos = generarMapa(cap, rng);
  const c: CampanaEnCurso = {
    cap: capId, semilla, nodos, pos: 0, quietos: 0, revelado: false, encuentro: null,
    visitados: [0], despejados: [0], heraldos: [], sigHeraldo: 1, movs: 0, hp: {}, caidos: [],
    botin: { ceniza: 0, xp: 0, reliquias: 0, ecos: [] },
  };
  const mitad = Math.ceil(cap.columnas / 2);
  const candidatos = nodos.filter((n) => n.tipo !== 'bastion' && n.tipo !== 'campamento' && capaNodo(c, n.id) >= mitad).map((n) => n.id);
  for (let i = 0; i < cap.heraldos && candidatos.length; i++) {
    const k = rng.int(0, candidatos.length - 1);
    c.heraldos.push(nuevoHeraldo(c, cap, rng, candidatos.splice(k, 1)[0]));
  }
  est.campana = c;
  return null;
}

export function visibles(c: CampanaEnCurso): Set<number> {
  if (c.revelado) return new Set(c.nodos.map((n) => n.id));
  const v = new Set<number>();
  for (const id of c.visitados) { v.add(id); for (const w of c.nodos[id].vecinos) v.add(w); }
  return v;
}

export function costeMover(c: CampanaEnCurso, destino: number): number {
  return c.nodos[destino].tipo === 'bastion' && !c.despejados.includes(destino) ? 3 : 1;
}

export function puedeMover(est: Estado, destino: number, ahora = Date.now()): string | null {
  const c = est.campana;
  if (!c) return 'No hay campaña en curso.';
  if (c.encuentro) return 'Resuelve antes lo que tienes delante.';
  if (est.rito) return 'Termina antes el Rito.';
  if (!c.nodos[c.pos].vecinos.includes(destino)) return 'No hay camino directo.';
  regenerarAliento(est, ahora);
  if (est.jugador.aliento < costeMover(c, destino)) return 'Te falta Aliento.';
  return null;
}

// ---------------- Movimiento y Heraldos ----------------
function distancias(c: CampanaEnCurso, desde: number, prohibidos: Set<number>): number[] {
  const d = c.nodos.map(() => Infinity);
  d[desde] = 0;
  const cola = [desde];
  while (cola.length) {
    const x = cola.shift()!;
    for (const v of c.nodos[x].vecinos) if (d[v] === Infinity && !prohibidos.has(v)) { d[v] = d[x] + 1; cola.push(v); }
  }
  return d;
}

export function moverHeraldos(est: Estado) {
  const c = est.campana!;
  if (c.quietos > 0) { c.quietos--; return; }
  if (investigado(est, 'vigias') && c.movs % 2 === 1) return;
  const bastion = c.nodos.length - 1;
  const prohibidos = new Set([0, bastion]);
  const dist = distancias(c, c.pos, prohibidos);
  for (const h of c.heraldos) {
    const ocupados = new Set(c.heraldos.filter((o) => o !== h).map((o) => o.nodo));
    const opciones = c.nodos[h.nodo].vecinos.filter((v) => !prohibidos.has(v) && !ocupados.has(v) && dist[v] < dist[h.nodo]);
    if (opciones.length) h.nodo = opciones.sort((a, b) => dist[a] - dist[b])[0];
  }
}

function reforzarHeraldos(est: Estado, rng: Rng) {
  const c = est.campana!;
  const cap = capitulo(c.cap);
  if (c.movs % 8 !== 0 || c.heraldos.length >= cap.heraldos) return;
  const bastion = c.nodos.length - 1;
  const libres = c.nodos[bastion].vecinos.filter((v) => v !== c.pos && !c.heraldos.some((h) => h.nodo === v));
  if (libres.length) c.heraldos.push(nuevoHeraldo(c, cap, rng, rng.pick(libres)));
}

/** Mueve al jugador. Devuelve un error, o el encuentro que empieza en el nodo (o null si no pasa nada). */
export function mover(est: Estado, destino: number, ahora = Date.now()): string | Encuentro | null {
  const err = puedeMover(est, destino, ahora);
  if (err) return err;
  const c = est.campana!;
  gastarAliento(est, costeMover(c, destino), ahora);
  c.pos = destino;
  c.movs++;
  if (!c.visitados.includes(destino)) c.visitados.push(destino);
  const rng = new Rng((c.semilla + c.movs * 7919) >>> 0);
  let h = c.heraldos.find((x) => x.nodo === destino);
  let emboscada = false;
  if (!h) {
    moverHeraldos(est);
    reforzarHeraldos(est, rng);
    h = c.heraldos.find((x) => x.nodo === destino);
    emboscada = !!h;
  }
  c.encuentro = h ? encuentroHeraldo(h, destino, emboscada) : encuentroNodo(est);
  return c.encuentro;
}

function encuentroHeraldo(h: Heraldo, nodo: number, emboscada: boolean): Encuentro {
  return {
    tipo: 'combate', nodo, heraldo: h.id, enemigos: h.tids.map((tid) => ({ tid, nivel: h.nivel })),
    emboscada, iniciativa: !emboscada, elite: false, jefe: false,
  };
}

/** Evento del nodo actual si aún no se ha resuelto. */
export function encuentroNodo(est: Estado): Encuentro | null {
  const c = est.campana!;
  const n = c.nodos[c.pos];
  if (c.despejados.includes(n.id) || n.tipo === 'campamento') return null;
  const cap = capitulo(c.cap);
  const rng = new Rng((c.semilla + n.id * 104729) >>> 0);
  const nivel = nivelNodo(cap, c, n.id);
  const e = (tid: string, extra = 0, jefe = false): EnemigoDef => ({ tid, nivel: nivel + extra, jefe });
  const base = { nodo: n.id, emboscada: false, iniciativa: false };
  switch (n.tipo) {
    case 'combate': {
      const k = capaNodo(c, n.id) <= 1 ? 2 : rng.int(2, 4);
      return { tipo: 'combate', ...base, elite: false, jefe: false, enemigos: Array.from({ length: k }, () => e(rng.pick(cap.enemigos), rng.int(0, 1))) };
    }
    case 'elite':
      return { tipo: 'combate', ...base, elite: true, jefe: false, enemigos: [e(rng.pick(cap.elites), 2), e(rng.pick(cap.enemigos), 1), e(rng.pick(cap.enemigos), 1)] };
    case 'bastion':
      return { tipo: 'combate', ...base, elite: false, jefe: true, enemigos: [{ tid: cap.jefe, nivel: cap.nivel + cap.columnas, jefe: true }, e(rng.pick(cap.elites), 1), e(rng.pick(cap.enemigos), 1)] };
    default:
      return { tipo: n.tipo as 'cofre' | 'aldea' | 'santuario' | 'faro', nodo: n.id };
  }
}

/** Tras resolver un encuentro, comprueba si el nodo tiene algo más pendiente (p. ej. tras una emboscada). */
export function continuar(est: Estado): Encuentro | null {
  const c = est.campana;
  if (!c) return null;
  if (!c.encuentro) c.encuentro = encuentroNodo(est);
  return c.encuentro;
}

// ---------------- Combate ----------------
export function semillaCombate(c: CampanaEnCurso) { return (c.semilla ^ Math.imul(c.movs + 1, 2654435761) ^ (c.pos * 31)) >>> 0; }

export function crearCombate(est: Estado): CombateTactico {
  const c = est.campana!;
  const enc = c.encuentro;
  if (!enc || enc.tipo !== 'combate') throw new Error('No hay combate pendiente');
  const aliados = bandaJugador(est, c.hp);
  const fuerza = capitulo(c.cap).fuerza;
  const enemigos = enc.enemigos.map((x, i) => enemigo(x.tid, x.nivel, i, !!x.jefe, fuerza));
  return new CombateTactico(aliados, enemigos, new Rng(semillaCombate(c)), opcionesJugador(est, { emboscada: enc.emboscada, iniciativa: enc.iniciativa }));
}

export interface ResumenCampana {
  victoria: boolean; capitulo: string; estrellas: boolean[]; nuevas: boolean[]; primeraVez: boolean; ambar: number;
  botin: CampanaEnCurso['botin']; movs: number; desbloqueos: string[];
}

export interface ResultadoCombate {
  victoria: boolean; xp: number; ceniza: number; subidas: number; subidasEcos: Record<string, number>;
  reliquia?: Reliquia; rito: boolean; fin?: ResumenCampana;
}

export function resolverCombate(est: Estado, comb: CombateTactico, rng: Rng): ResultadoCombate {
  const c = est.campana!;
  const enc = c.encuentro;
  if (!enc || enc.tipo !== 'combate') throw new Error('No hay combate pendiente');
  const victoria = comb.estado === 'victoria';
  est.stats.combates++;
  est.stats.coroMax = Math.max(est.stats.coroMax, comb.coroMax);
  for (const u of comb.lado(0)) {
    c.hp[u.id] = u.hp;
    if (u.hp <= 0 && !c.caidos.includes(u.id)) c.caidos.push(u.id);
  }
  c.encuentro = null;
  const res: ResultadoCombate = { victoria, xp: 0, ceniza: 0, subidas: 0, subidasEcos: {}, rito: false };
  if (!victoria) { res.fin = terminarCampana(est, false); return res; }

  est.stats.victorias++;
  const nivelMedio = enc.enemigos.reduce((a, e) => a + e.nivel, 0) / enc.enemigos.length;
  const peso = enc.jefe ? 4 : enc.elite ? 2 : enc.heraldo !== undefined ? 1.8 : 1;
  res.xp = Math.round((8 + nivelMedio * 2) * enc.enemigos.length * peso);
  res.ceniza = Math.round((10 + nivelMedio * 1.5) * enc.enemigos.length * peso);
  est.recursos.ceniza += res.ceniza;
  res.subidas = xpJugador(est, Math.round(res.xp * 0.6));
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = ecoPorUid(est, uid);
    if (e) { const s = xpEco(est, e, res.xp); if (s) res.subidasEcos[e.uid] = s; }
  }
  c.botin.ceniza += res.ceniza;
  c.botin.xp += res.xp;

  const tier = Math.min(5, 1 + Math.floor(nivelMedio / 9));
  const pReliquia = enc.jefe || enc.elite ? 1 : enc.heraldo !== undefined ? 0.5 : 0.12;
  if (rng.chance(pReliquia)) {
    const r = generarReliquia(est, rng, tier, enc.jefe ? { minRareza: 'R' } : {});
    if (darReliquia(est, r)) { res.reliquia = r; c.botin.reliquias++; }
  }
  // Descanso: los que siguen en pie recuperan un 15 %.
  for (const u of comb.lado(0)) if (u.hp > 0) c.hp[u.id] = Math.min(u.hpMax, u.hp + Math.round(u.hpMax * 0.15));

  if (enc.heraldo !== undefined) c.heraldos = c.heraldos.filter((h) => h.id !== enc.heraldo);
  else if (!c.despejados.includes(enc.nodo)) c.despejados.push(enc.nodo);

  if (enc.jefe) { res.fin = terminarCampana(est, true); return res; }

  const pRito = enc.elite ? 0.5 : 0.3;
  const candidatos = enc.enemigos.filter((e) => !e.jefe);
  if (candidatos.length && rng.chance(pRito)) {
    const elegido = enc.elite ? candidatos[0] : rng.pick(candidatos);
    iniciarRito(est, elegido.tid, elegido.nivel, 'campana', rng);
    res.rito = true;
  }
  return res;
}

// ---------------- Eventos sin combate ----------------
export interface ResultadoEvento { texto: string; ceniza?: number; reliquia?: Reliquia; vela?: boolean; rito?: boolean }

export function resolverEvento(est: Estado, rng: Rng): ResultadoEvento | null {
  const c = est.campana!;
  const enc = c.encuentro;
  if (!enc || enc.tipo === 'combate') return null;
  const cap = capitulo(c.cap);
  const nivel = nivelNodo(cap, c, enc.nodo);
  let r: ResultadoEvento;
  switch (enc.tipo) {
    case 'cofre': {
      const ceniza = Math.round((80 + nivel * 15) * rng.range(0.8, 1.2));
      est.recursos.ceniza += ceniza; c.botin.ceniza += ceniza;
      r = { texto: `Dentro del cofre hay ${ceniza} de Ceniza.`, ceniza };
      if (rng.chance(0.5)) {
        const rel = generarReliquia(est, rng, Math.min(5, 1 + Math.floor(nivel / 9)));
        if (darReliquia(est, rel)) { r.reliquia = rel; c.botin.reliquias++; r.texto += ` Y una reliquia: ${rel.nombre}.`; }
      } else if (rng.chance(0.5)) { darItem(est, 'vela_sebo'); r.vela = true; r.texto += ' Y una Vela de Sebo.'; }
      break;
    }
    case 'santuario': {
      for (const k of Object.keys(c.hp)) delete c.hp[k];
      r = { texto: 'Las velas del santuario se encienden solas. Toda la banda se recupera.' };
      break;
    }
    case 'faro': {
      c.revelado = true; c.quietos = 3;
      r = { texto: 'Enciendes el faro. Ves todo el mapa, y los Heraldos se quedan quietos, cegados, durante 3 pasos.' };
      break;
    }
    case 'aldea': {
      const raro = rng.chance(0.2);
      const tid = raro ? rng.pick(cap.elites) : rng.pick(cap.enemigos);
      iniciarRito(est, tid, nivel, 'aldea', rng);
      r = { texto: 'Entre los vecinos asustados se esconde un Eco. No parece hostil.', rito: true };
      break;
    }
  }
  if (!c.despejados.includes(enc.nodo)) c.despejados.push(enc.nodo);
  c.encuentro = null;
  return r;
}

// ---------------- Objetos y final ----------------
export function usarTonico(est: Estado): string | null {
  const c = est.campana;
  if (!c) return 'Solo se puede usar durante una campaña.';
  if (!gastarItem(est, 'tonico')) return 'No te quedan Tónicos.';
  for (const k of Object.keys(c.hp)) delete c.hp[k];
  return null;
}

export function terminarCampana(est: Estado, victoria: boolean): ResumenCampana {
  const c = est.campana!;
  const cap = capitulo(c.cap);
  const reg = est.capitulos[cap.id];
  const estrellas = [victoria, victoria && c.caidos.length === 0, victoria && c.movs <= limiteMovs(cap)];
  const nuevas = estrellas.map((e, i) => e && !reg.estrellas[i]);
  reg.estrellas = reg.estrellas.map((e, i) => e || estrellas[i]);
  const primeraVez = victoria && !reg.superado;
  if (victoria) reg.superado = true;
  const ambar = (primeraVez ? 40 + cap.num * 10 : 0) + nuevas.filter(Boolean).length * 10;
  est.jugador.ambar += ambar;
  if (primeraVez && cap.num < CAPITULOS.length) darItem(est, 'sello_sangre');
  const desbloqueos = primeraVez ? EDIFICIOS.filter((e) => e.desbloqueo === cap.id).map((e) => e.nombre) : [];
  est.campana = null;
  return { victoria, capitulo: cap.id, estrellas, nuevas, primeraVez, ambar, botin: c.botin, movs: c.movs, desbloqueos };
}

export const retirarse = (est: Estado) => terminarCampana(est, false);
