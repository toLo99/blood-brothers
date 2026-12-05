import { BRASA_MAX, CANTOS, CORO_BONUS, CORO_MAX, multOficio, resuena } from './data';
import { Rng } from './rng';
import type { Afinidad, Canto, Oficio, Stats } from './types';

/**
 * Combate táctico por rondas.
 * 1. Cada ronda el juego muestra las INTENCIONES de los enemigos.
 * 2. El jugador elige el ORDEN y la acción de sus unidades (atacar, canto, defender, himno).
 * 3. Actúan los aliados en ese orden: si las afinidades encadenadas resuenan, sube el CORO (+daño).
 * 4. Actúan los enemigos según sus intenciones (si siguen vivos y no están atados).
 */

export interface Unidad {
  id: string;
  lado: 0 | 1;
  nombre: string;
  tid?: string;
  clase?: string;
  nivel: number;
  afinidad: Afinidad;
  oficio: Oficio;
  st: Stats;
  hp: number;
  hpMax: number;
  canto: string;
  himno?: string;
  modCanto: { dano: number; cura: number };
  esJefe?: boolean;
  // estado de combate
  escudo: number;
  atado: boolean;
  inmuneAtar: number;
  quemadura: { dano: number; rondas: number } | null;
  defendiendo: boolean;
  provoca: boolean;
  cargado: boolean;
  activo: boolean;
}

export type TipoAccion = 'ataque' | 'canto' | 'defender' | 'himno';
export interface Accion { actor: string; tipo: TipoAccion; objetivo?: string }
export interface Intencion { actor: string; tipo: 'ataque' | 'canto' | 'carga' | 'defender'; objetivo?: string; canto?: string; potente?: boolean }

export type EventoT =
  | { t: 'ronda'; n: number }
  | { t: 'turno'; id: string }
  | { t: 'coro'; nivel: number; mult: number }
  | { t: 'canto'; de: string; nombre: string; himno?: boolean; potente?: boolean }
  | { t: 'dano'; de: string; a: string; valor: number; crit: boolean; ventaja: number; absorbido: number }
  | { t: 'cura'; a: string; valor: number }
  | { t: 'escudo'; a: string; valor: number }
  | { t: 'estado'; a: string; estado: 'atado' | 'quemado' | 'furia' | 'provoca' | 'limpio' | 'defiende' | 'inmune' }
  | { t: 'pierde'; id: string }
  | { t: 'carga'; de: string; nombre: string }
  | { t: 'quemadura'; a: string; valor: number }
  | { t: 'muerte'; id: string }
  | { t: 'entra'; id: string }
  | { t: 'brasa'; valor: number }
  | { t: 'fin'; victoria: boolean };

export interface OpcionesCombate {
  maxRondas?: number;
  activos?: number;
  emboscada?: boolean;     // los enemigos actúan primero en la ronda 1
  iniciativa?: boolean;    // +3 de Brasa inicial
  brasaInicial?: number;
  coroExtra?: number;      // bonus por nivel de Coro (investigación, reliquias)
  himnoMult?: number;
  atkMult?: number;        // bonus de ataque aliado (investigación)
}

export function crearUnidad(base: Omit<Unidad, 'escudo' | 'atado' | 'inmuneAtar' | 'quemadura' | 'defendiendo' | 'provoca' | 'cargado' | 'activo'>): Unidad {
  return { ...base, st: { ...base.st }, escudo: 0, atado: false, inmuneAtar: 0, quemadura: null, defendiendo: false, provoca: false, cargado: false, activo: false };
}

const ES_CURA = new Set(['cura', 'cura_grupo', 'amanecer']);
const NECESITA_OBJETIVO = new Set(['golpe', 'drenaje', 'atar', 'sentencia']);

export class CombateTactico {
  u: Unidad[];
  rng: Rng;
  brasa: number;
  ronda = 0;
  estado: 'plan' | 'victoria' | 'derrota' = 'plan';
  intenciones: Intencion[] = [];
  furia: [{ valor: number; rondas: number }, { valor: number; rondas: number }] = [{ valor: 0, rondas: 0 }, { valor: 0, rondas: 0 }];
  coroMax = 0;
  /** El Coro sobrevive entre rondas: la primera acción de la ronda puede resonar con la última de la anterior. */
  coro = 0;
  coroAfin: Afinidad | null = null;
  danioInfligido = 0;
  muertosEnemigos: string[] = [];
  readonly op: Required<OpcionesCombate>;
  private ev: EventoT[] = [];

  constructor(aliados: Unidad[], enemigos: Unidad[], rng: Rng, op: OpcionesCombate = {}) {
    this.op = {
      maxRondas: op.maxRondas ?? 30, activos: op.activos ?? 4, emboscada: !!op.emboscada, iniciativa: !!op.iniciativa,
      brasaInicial: op.brasaInicial ?? 2, coroExtra: op.coroExtra ?? 0, himnoMult: op.himnoMult ?? 1, atkMult: op.atkMult ?? 1,
    };
    aliados.forEach((x) => (x.lado = 0));
    enemigos.forEach((x) => (x.lado = 1));
    this.u = [...aliados, ...enemigos];
    this.rng = rng;
    this.brasa = Math.min(BRASA_MAX, this.op.brasaInicial + (this.op.iniciativa ? 3 : 0));
    this.reponer(0, true); this.reponer(1, true);
    this.ronda = 1;
    this.planificarEnemigos();
  }

  // ---------- consultas ----------
  unidad(id: string | undefined) { return id ? this.u.find((x) => x.id === id) : undefined; }
  lado(l: 0 | 1) { return this.u.filter((x) => x.lado === l); }
  activos(l: 0 | 1) { return this.u.filter((x) => x.lado === l && x.activo && x.hp > 0); }
  vivos(l: 0 | 1) { return this.u.filter((x) => x.lado === l && x.hp > 0); }
  reservas(l: 0 | 1) { return this.u.filter((x) => x.lado === l && !x.activo && x.hp > 0); }
  cantoDe(x: Unidad): Canto { return CANTOS[x.canto]; }
  himnoDe(x: Unidad): Canto | undefined { return x.himno ? CANTOS[x.himno] : undefined; }
  puede(x: Unidad, tipo: TipoAccion, brasa = this.brasa): boolean {
    if (tipo === 'canto') return brasa >= this.cantoDe(x).coste;
    if (tipo === 'himno') return !!x.himno && brasa >= BRASA_MAX;
    return true;
  }
  intencionDe(id: string) { return this.intenciones.find((i) => i.actor === id); }

  /** Nivel de Coro que alcanzaría cada acción si se ejecutan en este orden (`rompen`: los que van a defender). */
  previsualizarCoro(orden: string[], rompen: Set<string> = new Set()): number[] {
    let prev: Afinidad | null = this.coroAfin, coro = this.coro;
    return orden.map((id) => {
      const x = this.unidad(id)!;
      if (rompen.has(id) || x.atado) { prev = null; coro = 0; return 0; }
      coro = prev && resuena(prev, x.afinidad) ? Math.min(CORO_MAX, coro + 1) : 0;
      prev = x.afinidad;
      return coro;
    });
  }
  multCoro(n: number) { return 1 + n * (CORO_BONUS + this.op.coroExtra); }

  // ---------- ronda ----------
  jugarRonda(planEntrada: Accion[]): EventoT[] {
    if (this.estado !== 'plan') return [];
    this.ev = [{ t: 'ronda', n: this.ronda }];
    const plan = this.normalizarPlan(planEntrada);
    const enemigosPrimero = this.op.emboscada && this.ronda === 1;
    if (enemigosPrimero) { this.faseEnemiga(); if (this.comprobarFin()) return this.ev; }
    this.faseAliada(plan);
    if (this.comprobarFin()) return this.ev;
    if (!enemigosPrimero) { this.faseEnemiga(); if (this.comprobarFin()) return this.ev; }
    this.finRonda();
    if (this.comprobarFin()) return this.ev;
    this.ronda++;
    if (this.ronda > this.op.maxRondas) { this.estado = 'derrota'; this.ev.push({ t: 'fin', victoria: false }); return this.ev; }
    this.planificarEnemigos();
    return this.ev;
  }

  /** Completa el plan: cada aliado activo actúa una vez; los que falten atacan al final. */
  normalizarPlan(plan: Accion[]): Accion[] {
    const act = this.activos(0);
    const vistos = new Set<string>();
    const res: Accion[] = [];
    for (const a of plan) {
      if (vistos.has(a.actor) || !act.some((x) => x.id === a.actor)) continue;
      vistos.add(a.actor); res.push(a);
    }
    for (const x of act) if (!vistos.has(x.id)) res.push({ actor: x.id, tipo: 'ataque' });
    return res;
  }

  private faseAliada(plan: Accion[]) {
    let prev: Afinidad | null = this.coroAfin, coro = this.coro;
    const guardar = () => { this.coro = coro; this.coroAfin = prev; };
    for (const a of plan) {
      if (!this.vivos(1).length) return guardar();
      const x = this.unidad(a.actor);
      if (!x || x.hp <= 0 || !x.activo) continue;
      this.ev.push({ t: 'turno', id: x.id });
      if (x.atado) { x.atado = false; this.ev.push({ t: 'pierde', id: x.id }); prev = null; coro = 0; continue; }
      let tipo = a.tipo;
      if (!this.puede(x, tipo)) tipo = 'ataque';
      if (tipo === 'defender') {
        x.defendiendo = true; this.ev.push({ t: 'estado', a: x.id, estado: 'defiende' });
        this.ganarBrasa(1); prev = null; coro = 0; continue;
      }
      coro = prev && resuena(prev, x.afinidad) ? Math.min(CORO_MAX, coro + 1) : 0;
      prev = x.afinidad;
      if (coro > 0) { this.ev.push({ t: 'coro', nivel: coro, mult: this.multCoro(coro) }); this.coroMax = Math.max(this.coroMax, coro); }
      const mult = this.multCoro(coro);
      if (tipo === 'ataque') {
        const o = this.objetivoAliado(a.objetivo);
        if (o) { const mato = this.golpear(x, o, 1, false, mult); this.ganarBrasa(1 + (mato ? 1 : 0)); }
      } else {
        const canto = tipo === 'himno' ? this.himnoDe(x)! : this.cantoDe(x);
        this.brasa -= canto.coste;
        this.ev.push({ t: 'brasa', valor: this.brasa });
        this.ev.push({ t: 'canto', de: x.id, nombre: canto.nombre, himno: tipo === 'himno' });
        this.aplicarCanto(x, canto, a.objetivo, mult * (tipo === 'himno' ? this.op.himnoMult : 1));
      }
    }
    guardar();
  }

  private faseEnemiga() {
    const orden = [...this.activos(1)].sort((a, b) => b.st.agi - a.st.agi);
    for (const x of orden) {
      if (x.hp <= 0 || !x.activo || !this.vivos(0).length) continue;
      const int = this.intencionDe(x.id) ?? { actor: x.id, tipo: 'ataque' as const };
      this.ev.push({ t: 'turno', id: x.id });
      if (x.atado) {
        x.atado = false; x.cargado = false; x.inmuneAtar = 2;
        this.ev.push({ t: 'pierde', id: x.id });
        continue;
      }
      if (int.tipo === 'carga') {
        x.cargado = true;
        this.ev.push({ t: 'carga', de: x.id, nombre: this.cantoDe(x).nombre });
        continue;
      }
      if (int.tipo === 'defender') { x.defendiendo = true; this.ev.push({ t: 'estado', a: x.id, estado: 'defiende' }); continue; }
      const objetivo = this.provocador() ?? this.unidad(int.objetivo);
      if (int.tipo === 'canto') {
        const canto = this.cantoDe(x);
        this.ev.push({ t: 'canto', de: x.id, nombre: canto.nombre, potente: int.potente });
        this.aplicarCanto(x, canto, objetivo?.hp ? objetivo.id : undefined, int.potente ? 1.6 : 1);
        x.cargado = false;
      } else {
        const o = objetivo && objetivo.hp > 0 && objetivo.activo ? objetivo : this.objetivoEnemigo();
        if (o) this.golpear(x, o, 1, false, 1);
      }
    }
  }

  private finRonda() {
    for (const x of this.u) {
      if (x.hp > 0 && x.quemadura) {
        const v = Math.min(x.hp, x.quemadura.dano);
        x.hp -= v;
        this.ev.push({ t: 'quemadura', a: x.id, valor: v });
        if (x.lado === 1) this.danioInfligido += v;
        if (--x.quemadura.rondas <= 0) x.quemadura = null;
        if (x.hp <= 0) this.morir(x);
      }
      x.defendiendo = false;
      x.provoca = false;
      x.escudo = Math.floor(x.escudo * 0.5);
      if (x.inmuneAtar > 0) x.inmuneAtar--;
    }
    for (const f of this.furia) if (f.rondas > 0 && --f.rondas === 0) f.valor = 0;
    this.reponer(0); this.reponer(1);
  }

  private comprobarFin(): boolean {
    if (!this.vivos(1).length) { this.estado = 'victoria'; this.ev.push({ t: 'fin', victoria: true }); return true; }
    if (!this.vivos(0).length) { this.estado = 'derrota'; this.ev.push({ t: 'fin', victoria: false }); return true; }
    return false;
  }

  // ---------- IA enemiga ----------
  planificarEnemigos() {
    this.intenciones = [];
    for (const x of this.activos(1)) {
      const canto = this.cantoDe(x);
      if (x.esJefe) {
        if (x.cargado) { this.intenciones.push({ actor: x.id, tipo: 'canto', canto: canto.id, potente: true, objetivo: this.elegirVictima()?.id }); continue; }
        if (this.ronda % 3 === 0) { this.intenciones.push({ actor: x.id, tipo: 'carga', canto: canto.id }); continue; }
      }
      const heridos = this.activos(1).some((y) => y.hp < y.hpMax * 0.6);
      const quiereCanto = this.ronda >= 2 && this.rng.chance(x.esJefe ? 0.25 : 0.3) && (!ES_CURA.has(canto.tipo) || heridos);
      if (quiereCanto) this.intenciones.push({ actor: x.id, tipo: 'canto', canto: canto.id, objetivo: this.elegirVictima()?.id });
      else this.intenciones.push({ actor: x.id, tipo: 'ataque', objetivo: this.elegirVictima()?.id });
    }
  }

  private elegirVictima(): Unidad | undefined {
    const c = this.activos(0);
    if (!c.length) return undefined;
    if (this.rng.chance(0.4)) return [...c].sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
    const pesos = c.map((_, i) => (i === 0 ? 2 : 1));
    let r = this.rng.next() * pesos.reduce((a, b) => a + b, 0);
    for (let i = 0; i < c.length; i++) { r -= pesos[i]; if (r <= 0) return c[i]; }
    return c[c.length - 1];
  }

  private provocador() { return this.activos(0).find((x) => x.provoca); }
  private objetivoEnemigo() { return this.provocador() ?? this.elegirVictima(); }
  private objetivoAliado(id?: string): Unidad | undefined {
    const o = this.unidad(id);
    if (o && o.lado === 1 && o.hp > 0 && o.activo) return o;
    return this.activos(1)[0];
  }

  // ---------- efectos ----------
  private ganarBrasa(n: number) {
    const antes = this.brasa;
    this.brasa = Math.min(BRASA_MAX, this.brasa + n);
    if (this.brasa !== antes) this.ev.push({ t: 'brasa', valor: this.brasa });
  }

  private golpear(de: Unidad, a: Unidad, poder: number, magico: boolean, mult: number): boolean {
    const mo = multOficio(de.oficio, a.oficio);
    const furia = 1 + this.furia[de.lado].valor;
    const atkBase = de.st.atk * (de.lado === 0 ? this.op.atkMult : 1);
    const atk = atkBase * furia + (magico ? de.st.sab * 0.6 : 0);
    const crit = this.rng.chance(Math.min(0.35, 0.05 + de.st.agi / 800));
    let d = atk * poder * mo * mult * (50 / (50 + a.st.def)) * this.rng.range(0.9, 1.1) * (crit ? 1.5 : 1);
    if (magico) d *= de.modCanto.dano;
    if (a.defendiendo) d *= 0.5;
    d = Math.max(1, Math.round(d));
    const absorbido = Math.min(a.escudo, d);
    a.escudo -= absorbido;
    const real = Math.min(a.hp, d - absorbido);
    a.hp -= real;
    if (de.lado === 0) this.danioInfligido += real;
    this.ev.push({ t: 'dano', de: de.id, a: a.id, valor: d - absorbido, crit, ventaja: mo > 1 ? 1 : mo < 1 ? -1 : 0, absorbido });
    if (a.hp <= 0) { this.morir(a); return true; }
    return false;
  }

  private morir(a: Unidad) {
    a.hp = 0; a.activo = false; a.quemadura = null;
    this.ev.push({ t: 'muerte', id: a.id });
    if (a.lado === 1) this.muertosEnemigos.push(a.id);
    this.reponer(a.lado);
  }

  private reponer(l: 0 | 1, silencioso = false) {
    while (this.activos(l).length < this.op.activos) {
      const sig = this.u.find((x) => x.lado === l && !x.activo && x.hp > 0);
      if (!sig) break;
      sig.activo = true;
      if (!silencioso) this.ev.push({ t: 'entra', id: sig.id });
    }
  }

  private curar(de: Unidad, a: Unidad, poder: number) {
    const v = Math.round((de.st.sab * poder * 1.5 + a.hpMax * 0.08) * de.modCanto.cura);
    const real = Math.min(v, a.hpMax - a.hp);
    if (real > 0) { a.hp += real; this.ev.push({ t: 'cura', a: a.id, valor: real }); }
  }

  private aplicarCanto(x: Unidad, canto: Canto, objetivoId: string | undefined, mult: number) {
    const rival: 0 | 1 = x.lado === 0 ? 1 : 0;
    const enemigosDe = () => this.activos(rival);
    const aliadosDe = () => this.activos(x.lado);
    const objetivo = () => {
      const o = this.unidad(objetivoId);
      if (o && o.lado === rival && o.hp > 0 && o.activo) return o;
      return x.lado === 0 ? this.activos(1)[0] : this.objetivoEnemigo();
    };
    switch (canto.tipo) {
      case 'golpe': { const o = objetivo(); if (o) this.golpear(x, o, canto.poder, true, mult); break; }
      case 'drenaje': {
        const o = objetivo(); if (!o) break;
        const antes = o.hp; this.golpear(x, o, canto.poder, true, mult);
        const c = Math.min(Math.round((antes - o.hp) / 2), x.hpMax - x.hp);
        if (c > 0) { x.hp += c; this.ev.push({ t: 'cura', a: x.id, valor: c }); }
        break;
      }
      case 'barrido': for (const o of enemigosDe()) this.golpear(x, o, canto.poder, true, mult); break;
      case 'quemar':
        for (const o of enemigosDe()) {
          const mato = this.golpear(x, o, canto.poder, true, mult);
          if (!mato) { o.quemadura = { dano: Math.round((x.st.atk * 0.25 + x.st.sab * 0.2) * mult), rondas: 3 }; this.ev.push({ t: 'estado', a: o.id, estado: 'quemado' }); }
        }
        break;
      case 'multigolpe':
        for (let i = 0; i < 5; i++) { const c = enemigosDe(); if (!c.length) break; this.golpear(x, this.rng.pick(c), canto.poder, false, mult); }
        break;
      case 'sentencia': {
        const o = objetivo(); if (!o) break;
        const mato = this.golpear(x, o, canto.poder, false, mult);
        if (!mato && o.hp < o.hpMax * 0.3 && !o.esJefe) { this.ev.push({ t: 'dano', de: x.id, a: o.id, valor: o.hp, crit: true, ventaja: 0, absorbido: 0 }); o.hp = 0; this.morir(o); }
        break;
      }
      case 'atar': {
        const o = objetivo(); if (!o) break;
        const mato = this.golpear(x, o, canto.poder, true, mult);
        if (!mato) {
          if (o.inmuneAtar > 0) this.ev.push({ t: 'estado', a: o.id, estado: 'inmune' });
          else { o.atado = true; this.ev.push({ t: 'estado', a: o.id, estado: 'atado' }); }
        }
        break;
      }
      case 'cura': {
        const o = [...aliadosDe()].sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
        if (o) this.curar(x, o, canto.poder * mult);
        break;
      }
      case 'cura_grupo': for (const o of aliadosDe()) this.curar(x, o, canto.poder * mult); break;
      case 'amanecer':
        for (const o of aliadosDe()) {
          const v = Math.min(Math.round(o.hpMax * canto.poder * mult), o.hpMax - o.hp);
          if (v > 0) { o.hp += v; this.ev.push({ t: 'cura', a: o.id, valor: v }); }
          if (o.atado || o.quemadura) { o.atado = false; o.quemadura = null; this.ev.push({ t: 'estado', a: o.id, estado: 'limpio' }); }
        }
        break;
      case 'escudo':
        for (const o of aliadosDe()) {
          const v = Math.round((x.st.sab * 1.2 + x.st.def) * canto.poder * mult * x.modCanto.cura);
          o.escudo += v; this.ev.push({ t: 'escudo', a: o.id, valor: v });
        }
        break;
      case 'furia': {
        const f = this.furia[x.lado];
        f.valor = Math.min(0.9, f.valor + canto.poder * mult); f.rondas = 2;
        for (const o of aliadosDe()) this.ev.push({ t: 'estado', a: o.id, estado: 'furia' });
        break;
      }
      case 'provocar': {
        const v = Math.round((x.st.def * 2 + x.st.sab) * canto.poder * mult);
        x.escudo += v; x.provoca = true;
        this.ev.push({ t: 'escudo', a: x.id, valor: v });
        this.ev.push({ t: 'estado', a: x.id, estado: 'provoca' });
        break;
      }
    }
  }

  // ---------- IA del jugador (modo automático y bots) ----------
  planAuto(): Accion[] {
    const aliados = this.activos(0);
    const enemigos = this.activos(1);
    if (!enemigos.length) return [];
    let brasa = this.brasa;
    const amenaza = this.intenciones.find((i) => i.tipo === 'carga' || (i.tipo === 'canto' && i.potente)) ?? this.intenciones.find((i) => i.tipo === 'canto');
    const debil = (lista: Unidad[], at: Unidad) =>
      [...lista].sort((a, b) => (a.hp / multOficio(at.oficio, a.oficio)) - (b.hp / multOficio(at.oficio, b.oficio)))[0];
    const heridoGrave = aliados.some((a) => a.hp < a.hpMax * 0.45);
    const heridos = aliados.filter((a) => a.hp < a.hpMax * 0.7).length;
    const acciones: Accion[] = [];

    for (const x of aliados) {
      const objetivoNormal = amenaza && this.unidad(amenaza.actor)?.hp ? amenaza.actor : debil(enemigos, x).id;
      // Himno
      const h = this.himnoDe(x);
      if (h && brasa >= BRASA_MAX && (!ES_CURA.has(h.tipo) || heridos >= 2)) {
        brasa -= BRASA_MAX; acciones.push({ actor: x.id, tipo: 'himno', objetivo: debil(enemigos, x).id }); continue;
      }
      const c = this.cantoDe(x);
      let usar = brasa >= c.coste;
      let objetivo = objetivoNormal;
      if (usar) {
        switch (c.tipo) {
          case 'cura': usar = heridoGrave; break;
          case 'cura_grupo': case 'amanecer': usar = heridos >= 2 || heridoGrave; break;
          case 'escudo': usar = !!amenaza || enemigos.length >= 3; break;
          case 'provocar': usar = !!amenaza || heridoGrave; break;
          case 'furia': usar = this.furia[0].rondas === 0; break;
          case 'barrido': case 'quemar': usar = enemigos.length >= 2; break;
          case 'atar': {
            const amen = this.intenciones.find((i) => (i.tipo === 'carga' || i.tipo === 'canto') && (this.unidad(i.actor)?.inmuneAtar ?? 1) === 0 && !acciones.some((a) => a.objetivo === i.actor && a.tipo === 'canto'));
            if (amen) objetivo = amen.actor;
            usar = true;
            break;
          }
          default: usar = true;
        }
      }
      if (usar) { brasa -= c.coste; acciones.push({ actor: x.id, tipo: 'canto', objetivo }); }
      else { brasa += 1; acciones.push({ actor: x.id, tipo: 'ataque', objetivo }); }
    }
    return this.ordenarPorCoro(acciones);
  }

  /** Busca el orden que más Coro acumula (máx. 4! = 24 permutaciones). Las curas y escudos van primero si hay amenaza. */
  ordenarPorCoro(acciones: Accion[]): Accion[] {
    if (acciones.length <= 1) return acciones;
    let mejor = acciones, mejorV = -1;
    const perm = (resto: Accion[], pref: Accion[]) => {
      if (!resto.length) {
        const niveles = this.previsualizarCoro(pref.map((a) => a.actor), new Set(pref.filter((a) => a.tipo === 'defender').map((a) => a.actor)));
        let v = niveles.reduce((s, n) => s + n, 0) * 10;
        // Atar primero vale más (impide la acción enemiga antes del golpe)
        pref.forEach((a, i) => { const t = this.cantoDe(this.unidad(a.actor)!).tipo; if (a.tipo === 'canto' && (t === 'atar' || t === 'escudo' || t === 'provocar')) v += (pref.length - i); });
        if (v > mejorV) { mejorV = v; mejor = pref; }
        return;
      }
      for (let i = 0; i < resto.length; i++) perm([...resto.slice(0, i), ...resto.slice(i + 1)], [...pref, resto[i]]);
    };
    perm(acciones, []);
    return mejor;
  }

  /** Resuelve el combate entero en automático. */
  resolverAuto(maxRondas = 60): EventoT[] {
    const todos: EventoT[] = [];
    let n = 0;
    while (this.estado === 'plan' && n++ < maxRondas) todos.push(...this.jugarRonda(this.planAuto()));
    return todos;
  }

  hpFinal(): Record<string, number> {
    return Object.fromEntries(this.u.map((x) => [x.id, x.hp]));
  }
}

export { NECESITA_OBJETIVO };
