import { AFINIDADES, RAREZAS } from '../core/data';
import { clase, plantilla } from '../core/stats';
import type { Afinidad, Estirpe, Senda } from '../core/types';

/** Retratos procedurales en SVG: arte original generado a partir del id. */

function hash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

let seq = 0;

const SILUETAS: Record<Estirpe, (c: string, ojo: string, v: number) => string> = {
  espectro: (c, ojo, v) => `
    <path d="M50 ${18 + (v % 6)} C28 ${18 + (v % 6)} 21 42 24 62 C25 80 20 95 17 110 L28 101 L36 112 L44 101 L52 112 L60 101 L68 112 L76 101 L83 110 C80 95 75 80 76 62 C79 42 72 ${18 + (v % 6)} 50 ${18 + (v % 6)} Z" fill="${c}" opacity=".92"/>
    <ellipse cx="41" cy="50" rx="5" ry="${6 + (v % 3)}" fill="${ojo}" filter="url(#brillo)"/>
    <ellipse cx="59" cy="50" rx="5" ry="${6 + (v % 3)}" fill="${ojo}" filter="url(#brillo)"/>
    <ellipse cx="50" cy="68" rx="${4 + (v % 4)}" ry="${7 + (v % 5)}" fill="#000" opacity=".7"/>`,
  bestia: (c, ojo, v) => `
    <path d="M18 120 Q22 92 50 86 Q78 92 82 120Z" fill="${c}"/>
    <path d="M28 40 L${20 - (v % 5)} ${10 + (v % 8)} L41 30 Q50 26 59 30 L${80 + (v % 5)} ${10 + (v % 8)} L72 40 Q84 58 70 76 Q60 90 50 92 Q40 90 30 76 Q16 58 28 40Z" fill="${c}"/>
    <path d="M36 54 L46 57 L36 60Z M64 54 L54 57 L64 60Z" fill="${ojo}" filter="url(#brillo)"/>
    <path d="M44 78 L47 84 L50 79 L53 84 L56 78" stroke="#ddd" stroke-width="1.6" fill="none" opacity=".8"/>`,
  automata: (c, ojo, v) => `
    <line x1="50" y1="10" x2="50" y2="24" stroke="${c}" stroke-width="2"/><circle cx="50" cy="9" r="3" fill="${ojo}" filter="url(#brillo)"/>
    <rect x="${30 - (v % 4)}" y="24" width="${40 + (v % 4) * 2}" height="34" rx="6" fill="${c}"/>
    <circle cx="50" cy="40" r="${8 + (v % 3)}" fill="#000" opacity=".6"/><circle cx="50" cy="40" r="${4 + (v % 3)}" fill="${ojo}" filter="url(#brillo)"/>
    <rect x="44" y="58" width="12" height="8" fill="${c}"/>
    <path d="M16 120 L22 70 L78 70 L84 120Z" fill="${c}"/>
    <circle cx="50" cy="92" r="11" fill="none" stroke="${ojo}" stroke-width="2.5" stroke-dasharray="4 3" opacity=".8"/>`,
  errante: (c, ojo, v) => `
    <path d="M50 ${12 + (v % 5)} C28 ${12 + (v % 5)} 21 36 24 56 L14 120 L86 120 L76 56 C79 36 72 ${12 + (v % 5)} 50 ${12 + (v % 5)}Z" fill="${c}"/>
    <ellipse cx="50" cy="52" rx="13" ry="17" fill="#000" opacity=".85"/>
    <circle cx="45" cy="52" r="2.4" fill="${ojo}" filter="url(#brillo)"/><circle cx="55" cy="52" r="2.4" fill="${ojo}" filter="url(#brillo)"/>
    <path d="M50 70 L50 120" stroke="#000" stroke-width="1" opacity=".4"/>`,
  feerico: (c, ojo, v) => `
    <ellipse cx="26" cy="72" rx="${14 + (v % 6)}" ry="30" fill="${ojo}" opacity=".18" transform="rotate(-20 26 72)"/>
    <ellipse cx="74" cy="72" rx="${14 + (v % 6)}" ry="30" fill="${ojo}" opacity=".18" transform="rotate(20 74 72)"/>
    <path d="M42 30 L34 12 M36 18 L28 14 M58 30 L66 12 M64 18 L72 14" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="50" cy="44" rx="13" ry="17" fill="${c}"/>
    <path d="M30 120 Q36 70 50 62 Q64 70 70 120Z" fill="${c}"/>
    <ellipse cx="45" cy="45" rx="2.5" ry="4" fill="${ojo}" filter="url(#brillo)"/><ellipse cx="55" cy="45" rx="2.5" ry="4" fill="${ojo}" filter="url(#brillo)"/>`,
  golem: (c, ojo, v) => `
    <path d="M10 120 L18 74 L40 66 L60 66 L82 74 L90 120Z" fill="${c}"/>
    <path d="M26 40 L38 ${20 + (v % 6)} L64 18 L76 38 L74 62 L60 70 L40 70 L26 62Z" fill="${c}"/>
    <path d="M36 46 L46 48 M54 48 L64 46" stroke="${ojo}" stroke-width="4" stroke-linecap="round" filter="url(#brillo)"/>
    <path d="M30 84 L42 96 L38 108 M66 80 L58 92 L70 104 M48 22 L52 34 L46 40" stroke="${ojo}" stroke-width="1.5" fill="none" opacity=".7"/>`,
};

const EMBLEMAS: Record<string, (col: string) => string> = {
  guardia: (c) => `<path d="M50 74 L66 80 L64 100 L50 110 L36 100 L34 80Z" fill="#2a2a30" stroke="${c}" stroke-width="2"/>`,
  hoja: (c) => `<path d="M34 76 L66 110 M66 76 L34 110" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  erudita: (c) => `<rect x="36" y="80" width="28" height="22" rx="2" fill="#2a2030" stroke="${c}" stroke-width="2"/><line x1="50" y1="80" x2="50" y2="102" stroke="${c}"/>`,
  verdugo: (c) => `<line x1="40" y1="112" x2="58" y2="76" stroke="#777" stroke-width="3"/><path d="M54 72 Q72 74 66 92 Q60 82 52 82Z" fill="${c}"/>`,
  peregrino: (c) => `<line x1="62" y1="70" x2="62" y2="118" stroke="#a08050" stroke-width="3"/><circle cx="62" cy="68" r="6" fill="${c}" filter="url(#brillo)"/>`,
  cazadora: (c) => `<path d="M40 70 Q66 92 40 114" stroke="#a08050" stroke-width="3" fill="none"/><line x1="40" y1="70" x2="40" y2="114" stroke="${c}" stroke-width="1"/>`,
};

function lienzo(af: Afinidad, marco: string, interior: string, extra = '', semilla = 0): string {
  const id = `p${seq++}`;
  const a = AFINIDADES[af];
  const motas = Array.from({ length: 7 }, (_, i) => {
    const x = (semilla >> (i * 3)) % 100; const y = ((semilla >> (i * 2 + 5)) % 110) + 5;
    return `<circle cx="${x}" cy="${y}" r="${0.6 + (i % 3) * 0.5}" fill="${a.color}" opacity="${0.25 + (i % 4) * 0.12}"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="${id}f" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="${a.color2}"/><stop offset="1" stop-color="#07060a"/></radialGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2633"/><stop offset="1" stop-color="#0d0b10"/></linearGradient>
    <filter id="brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="100" height="120" fill="url(#${id}f)"/>
  <circle cx="50" cy="44" r="30" fill="${a.color}" opacity=".12"/>
  ${motas}
  <g>${interior.replaceAll('__C__', `url(#${id}c)`)}</g>
  ${extra}
  <rect x="1.5" y="1.5" width="97" height="117" rx="6" fill="none" stroke="${marco}" stroke-width="3"/>
</svg>`;
}

const TINTE_SENDA: Record<Senda, string> = {
  alba: `<circle cx="50" cy="44" r="34" fill="none" stroke="#f3d36b" stroke-width="1.5" opacity=".7" stroke-dasharray="2 3"/><rect width="100" height="120" fill="#f3d36b" opacity=".07"/>`,
  ceniza: `<path d="M0 120 Q25 100 50 112 Q75 100 100 120Z" fill="#e0603a" opacity=".35"/><circle cx="18" cy="104" r="1.4" fill="#ffb070"/><circle cx="82" cy="98" r="1.2" fill="#ffb070"/><circle cx="62" cy="108" r="1" fill="#ffb070"/>`,
};

export function retratoEco(tid: string, opts: { jefe?: boolean; silueta?: boolean; senda?: Senda | null } = {}): string {
  const p = plantilla(tid);
  const v = hash(tid);
  const a = AFINIDADES[p.afinidad];
  const ojo = opts.silueta ? '#333' : a.color;
  const cuerpo = opts.silueta ? '#15131a' : '__C__';
  let interior = SILUETAS[p.estirpe](cuerpo, ojo, v);
  if (!opts.silueta && (p.rareza === 'L' || opts.jefe)) {
    interior = `<path d="M36 ${14} L40 4 L46 12 L50 2 L54 12 L60 4 L64 14Z" fill="${opts.jefe ? '#b33' : '#e8c548'}" opacity=".9" filter="url(#brillo)"/>` + interior;
  }
  const extra = (opts.jefe ? `<rect width="100" height="120" fill="#a00" opacity=".12"/>` : '') + (opts.senda && !opts.silueta ? TINTE_SENDA[opts.senda] : '');
  const marco = opts.silueta ? '#333' : opts.jefe ? '#a33' : RAREZAS[p.rareza].color;
  return lienzo(p.afinidad, marco, interior, extra, v);
}

export function retratoCustodio(claseId: string): string {
  const c = clase(claseId);
  const a = AFINIDADES[c.afinidad];
  const interior = SILUETAS.errante('__C__', a.color, hash(claseId)) + (EMBLEMAS[c.id]?.(a.color) ?? '');
  return lienzo(c.afinidad, '#d9b45a', interior, '', hash(claseId));
}
