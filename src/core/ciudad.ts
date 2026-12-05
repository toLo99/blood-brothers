import { EDIFICIO_MAX, EDIFICIOS, HORAS_ALMACEN, INVESTIGACION, MEJORA_MAX, NOMBRES_RELIQUIA, type DefEdificio } from './data';
import { Rng } from './rng';
import { darItem, ecoPorUid, edificioDesbloqueado, investigado, LIMITE_RELIQUIAS, nuevoUid, pagar, puedePagar } from './state';
import type { EdificioId, Estado, ModReliquia, Rareza, Recursos, Reliquia, TipoReliquia } from './types';

export function defEdificio(id: EdificioId): DefEdificio { return EDIFICIOS.find((e) => e.id === id)!; }

// ---------------- Producción ----------------
export function ritmo(est: Estado, id: EdificioId): number {
  const d = defEdificio(id);
  if (!d.ritmo) return 0;
  let r = d.ritmo * (est.edificios[id] ?? 0);
  if (d.produce === 'ceniza' && investigado(est, 'mercaderes')) r *= 1.25;
  if (d.produce === 'hierro' && investigado(est, 'fuelles')) r *= 1.25;
  if ((d.produce === 'saber' || d.produce === 'cera') && investigado(est, 'copistas')) r *= 1.25;
  return Math.round(r);
}

/** Lo que se ha acumulado desde la última recogida (máximo HORAS_ALMACEN horas). */
export function pendiente(est: Estado, ahora = Date.now()): Recursos {
  const horas = Math.min(HORAS_ALMACEN, Math.max(0, (ahora - est.produccionTs) / 3600000));
  const r: Recursos = { ceniza: 0, hierro: 0, cera: 0, saber: 0 };
  for (const d of EDIFICIOS) if (d.produce) r[d.produce] += Math.floor(ritmo(est, d.id) * horas);
  return r;
}

export function recoger(est: Estado, ahora = Date.now()): Recursos {
  const r = pendiente(est, ahora);
  for (const k of Object.keys(r) as (keyof Recursos)[]) est.recursos[k] += r[k];
  est.produccionTs = ahora;
  return r;
}

// ---------------- Edificios ----------------
export function costeMejora(est: Estado, id: EdificioId): Partial<Recursos> {
  const n = est.edificios[id] ?? 0;
  const f = n === 0 ? 0.5 : Math.pow(1.65, n);
  const c: Partial<Recursos> = {};
  for (const [k, v] of Object.entries(defEdificio(id).coste) as [keyof Recursos, number][]) c[k] = Math.round(v * f);
  return c;
}

export function puedeMejorar(est: Estado, id: EdificioId): string | null {
  const d = defEdificio(id);
  const n = est.edificios[id] ?? 0;
  if (!edificioDesbloqueado(est, d.desbloqueo)) return 'Se desbloquea al avanzar en la campaña.';
  if (n >= EDIFICIO_MAX) return 'Nivel máximo.';
  if (id !== 'consistorio' && n + 1 > est.edificios.consistorio) return 'Mejora antes el Consistorio.';
  if (!puedePagar(est, costeMejora(est, id))) return 'Faltan recursos.';
  return null;
}

export function mejorarEdificio(est: Estado, id: EdificioId, ahora = Date.now()): string | null {
  const err = puedeMejorar(est, id);
  if (err) return err;
  recoger(est, ahora); // la producción acumulada se cobra al ritmo antiguo
  pagar(est, costeMejora(est, id));
  est.edificios[id] = (est.edificios[id] ?? 0) + 1;
  return null;
}

// ---------------- Investigación ----------------
export function costeInvestigacion(id: string): Partial<Recursos> {
  const n = INVESTIGACION.find((x) => x.id === id)!;
  return { saber: n.saber, ceniza: n.saber * 5 };
}

export function puedeInvestigar(est: Estado, id: string): string | null {
  const n = INVESTIGACION.find((x) => x.id === id);
  if (!n) return 'Desconocido.';
  if (investigado(est, id)) return 'Ya investigado.';
  if ((est.edificios.biblioteca ?? 0) < 1) return 'Necesitas una Biblioteca.';
  if (n.requiere && !investigado(est, n.requiere)) return 'Investiga antes el anterior.';
  if (!puedePagar(est, costeInvestigacion(id))) return 'Faltan recursos.';
  return null;
}

export function investigar(est: Estado, id: string): string | null {
  const err = puedeInvestigar(est, id);
  if (err) return err;
  pagar(est, costeInvestigacion(id));
  est.investigado.push(id);
  return null;
}

// ---------------- Cerería ----------------
export const COSTE_VELA: Partial<Recursos> = { cera: 30, ceniza: 60 };
export function fabricarVela(est: Estado, n = 1): string | null {
  if ((est.edificios.cereria ?? 0) < 1) return 'Necesitas una Cerería.';
  const coste = { cera: (COSTE_VELA.cera ?? 0) * n, ceniza: (COSTE_VELA.ceniza ?? 0) * n };
  if (!pagar(est, coste)) return 'Faltan recursos.';
  darItem(est, 'vela_sebo', n);
  return null;
}

// ---------------- Reliquias ----------------
const MULT_R: Record<Rareza, number> = { C: 1, R: 1.4, E: 1.9, L: 2.6 };
const AFIJOS: Record<Rareza, number> = { C: 0, R: 1, E: 2, L: 3 };

export function tirarRarezaReliquia(rng: Rng, tier: number): Rareza {
  const w = { C: Math.max(10, 55 - tier * 8), R: 30, E: 10 + tier * 3, L: 1 + tier * 1.5 };
  let r = rng.next() * (w.C + w.R + w.E + w.L);
  for (const k of ['L', 'E', 'R', 'C'] as Rareza[]) { r -= w[k]; if (r < 0) return k; }
  return 'C';
}

export function generarReliquia(est: Estado, rng: Rng, tier: number, opts: { rareza?: Rareza; tipo?: TipoReliquia; minRareza?: Rareza } = {}): Reliquia {
  const tipo = opts.tipo ?? rng.pick<TipoReliquia>(['arma', 'amuleto', 'sello']);
  let rareza = opts.rareza ?? tirarRarezaReliquia(rng, tier);
  if (opts.minRareza && 'CREL'.indexOf(rareza) < 'CREL'.indexOf(opts.minRareza)) rareza = opts.minRareza;
  const base = (3 + tier * 2.2) * MULT_R[rareza];
  const mods: ModReliquia = {};
  const add = (k: keyof ModReliquia, v: number) => { mods[k] = Math.round(((mods[k] ?? 0) + v) * 100) / 100; };
  if (tipo === 'arma') add('atk', Math.round(base));
  if (tipo === 'amuleto') { add('hp', Math.round(base * 5)); add('def', Math.round(base * 0.6)); }
  if (tipo === 'sello') { add('agi', Math.round(base * 0.6)); add('sab', Math.round(base * 0.8)); }
  const pool: [keyof ModReliquia, number][] = [['atk', base * 0.4], ['hp', base * 2.5], ['def', base * 0.4], ['agi', base * 0.4], ['sab', base * 0.5]];
  for (let i = 0; i < AFIJOS[rareza]; i++) {
    if (tipo === 'sello' && i === 0 && (rareza === 'E' || rareza === 'L') && !mods.brasa) { add('brasa', 1); continue; }
    if (rareza === 'L' && i === 2 && !mods.coro) { add('coro', 0.03); continue; }
    const [k, v] = rng.pick(pool);
    add(k, Math.max(1, Math.round(v)));
  }
  const nombre = `${rng.pick(NOMBRES_RELIQUIA[tipo])} ${rng.pick(NOMBRES_RELIQUIA.sufijo)}`;
  const r: Reliquia = { uid: nuevoUid(est, 'r'), tipo, rareza, nombre, mejora: 0, mods };
  return r;
}

export function darReliquia(est: Estado, r: Reliquia): boolean {
  if (est.reliquias.length >= LIMITE_RELIQUIAS) return false;
  est.reliquias.push(r);
  return true;
}

export function tierForja(est: Estado) { return Math.max(1, Math.min(5, Math.ceil((est.edificios.forja ?? 1) / 2))); }
export function costeForjar(est: Estado): Partial<Recursos> { const t = tierForja(est); return { hierro: 50 * t, ceniza: 150 * t }; }

export function forjar(est: Estado, rng: Rng, tipo?: TipoReliquia): Reliquia | string {
  if ((est.edificios.forja ?? 0) < 1) return 'Necesitas una Forja.';
  if (est.reliquias.length >= LIMITE_RELIQUIAS) return `Tu arcón está lleno (${LIMITE_RELIQUIAS}).`;
  if (!pagar(est, costeForjar(est))) return 'Faltan recursos.';
  const r = generarReliquia(est, rng, tierForja(est), { tipo });
  est.reliquias.push(r);
  return r;
}

export function costeMejoraReliquia(r: Reliquia): Partial<Recursos> {
  return { hierro: Math.round(20 * (r.mejora + 1) * MULT_R[r.rareza]), ceniza: 60 * (r.mejora + 1) };
}
export const mejoraMaxima = (est: Estado) => Math.min(MEJORA_MAX, (est.edificios.forja ?? 1) * 2);

export function mejorarReliquia(est: Estado, uid: string): string | null {
  const r = est.reliquias.find((x) => x.uid === uid);
  if (!r) return 'No encontrada.';
  if (r.mejora >= mejoraMaxima(est)) return r.mejora >= MEJORA_MAX ? 'Mejora máxima.' : 'Sube de nivel la Forja para mejorarla más.';
  if (!pagar(est, costeMejoraReliquia(r))) return 'Faltan recursos.';
  r.mejora++;
  return null;
}

export function equipar(est: Estado, rid: string, ecoUid: string | null): string | null {
  const r = est.reliquias.find((x) => x.uid === rid);
  if (!r) return 'No encontrada.';
  if (ecoUid === null) { r.portador = undefined; return null; }
  if (!ecoPorUid(est, ecoUid)) return 'Eco no encontrado.';
  for (const o of est.reliquias) if (o.portador === ecoUid && o.tipo === r.tipo) o.portador = undefined;
  r.portador = ecoUid;
  return null;
}

export function valorDesmontar(r: Reliquia) { return Math.round(15 * MULT_R[r.rareza] * (1 + r.mejora * 0.5)); }

export function desmontar(est: Estado, uids: string[]): number | string {
  const rs = est.reliquias.filter((r) => uids.includes(r.uid));
  if (rs.some((r) => r.portador)) return 'Quita antes las reliquias equipadas.';
  const h = rs.reduce((a, r) => a + valorDesmontar(r), 0);
  est.recursos.hierro += h;
  est.reliquias = est.reliquias.filter((r) => !uids.includes(r.uid));
  return h;
}
