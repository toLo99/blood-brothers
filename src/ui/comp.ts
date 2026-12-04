import { AFINIDADES, ALIENTO_MAX, HABILIDADES, RAREZAS, XP_ECO, XP_JUGADOR } from '../core/data';
import { msSiguienteAliento, regenerarAliento } from '../core/state';
import { nivelMax, plantilla, poder, STAT_NOMBRES, statsEco } from '../core/stats';
import type { Eco, Stats } from '../core/types';
import { app, E, type Pantalla } from './app';
import { barra, fmt, h, svg, tiempo } from './dom';
import { retratoEco } from './portrait';

export function estrellas(n: number, max = 3): string {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
}

export function chipAfinidad(af: keyof typeof AFINIDADES): HTMLElement {
  const a = AFINIDADES[af];
  return h('span.chip', { style: `--c:${a.color}` }, `${a.icono} ${a.nombre}`);
}

export function chipRareza(r: keyof typeof RAREZAS): HTMLElement {
  return h('span.chip.rareza', { style: `--c:${RAREZAS[r].color}` }, RAREZAS[r].nombre);
}

/** Carta pequeña de un Eco (colección, selección). */
export function cartaEco(e: Eco, opts: { onclick?: () => void; marcada?: boolean; etiqueta?: string; deshabilitada?: boolean } = {}): HTMLElement {
  const p = plantilla(e.tid);
  return h('button.carta', {
    class: [opts.marcada && 'marcada', opts.deshabilitada && 'deshabilitada', `r-${p.rareza}`].filter(Boolean).join(' '),
    onclick: opts.deshabilitada ? undefined : opts.onclick,
    title: p.nombre,
  },
    svg(retratoEco(e.tid), 'retrato'),
    h('div.carta-info',
      h('span.nv', `Nv ${e.nivel}`),
      e.estrellas ? h('span.est', '★'.repeat(e.estrellas)) : null,
      e.bloqueado ? h('span.candado', '🔒') : null,
    ),
    h('div.carta-nombre', p.nombre),
    opts.etiqueta ? h('div.etiqueta', opts.etiqueta) : null,
  );
}

export function tablaStats(st: Stats, extra?: Partial<Stats>): HTMLElement {
  return h('div.stats', (Object.keys(st) as (keyof Stats)[]).map((k) =>
    h('div.stat', h('span', STAT_NOMBRES[k]), h('b', fmt(st[k])), extra?.[k] ? h('small.mas', ` +${extra[k]}`) : null)));
}

export function fichaEco(e: Eco): HTMLElement {
  const p = plantilla(e.tid);
  const hab = HABILIDADES[p.habilidad];
  const st = statsEco(e);
  return h('div.ficha',
    h('div.ficha-cab',
      svg(retratoEco(e.tid), 'retrato grande'),
      h('div',
        h('h2', p.nombre), h('div.epiteto', `«${p.epiteto}»`),
        h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), h('span.chip', p.estirpe)),
        h('div', `Nivel ${e.nivel} / ${nivelMax(e)}  ${estrellas(e.estrellas)}`),
        e.nivel < nivelMax(e) ? barra(e.xp, XP_ECO(e.nivel), 'xp') : h('small.dorado', 'Nivel máximo'),
        h('div.poder', `Poder ${fmt(poder(st))}`),
      ),
    ),
    tablaStats(st, e.templado),
    h('div.habilidad', h('b', hab.nombre), ` · ${Math.round(hab.prob * 100)} % base. ${hab.desc}`),
    p.lore ? h('p.lore', p.lore) : null,
  );
}

export function barraSuperior(): HTMLElement {
  const est = E();
  regenerarAliento(est);
  const j = est.jugador;
  const max = ALIENTO_MAX(j.nivel);
  const ms = msSiguienteAliento(est);
  return h('header.superior',
    h('div.nivel', h('b', `Nv ${j.nivel}`), barra(j.xp, XP_JUGADOR(j.nivel), 'xp')),
    h('div.recurso.aliento', { title: 'Aliento: se gasta al explorar' }, h('span', '✦'), h('b', `${j.aliento}/${max}`), ms ? h('small', { id: 'reloj-aliento' }, tiempo(ms)) : null),
    h('div.recurso', { title: 'Ceniza' }, h('span.ico-ceniza', '◆'), h('b', fmt(j.ceniza))),
    h('div.recurso', { title: 'Ámbar' }, h('span.ico-ambar', '⬣'), h('b', fmt(j.ambar))),
  );
}

const NAV: [Pantalla, string, string][] = [
  ['inicio', '⌂', 'Inicio'], ['zonas', '⚑', 'Explorar'], ['banda', '⚔', 'Banda'], ['ecos', '❖', 'Ecos'], ['pactos', '✧', 'Pactos'], ['mas', '☰', 'Más'],
];
const GRUPO: Partial<Record<Pantalla, Pantalla>> = { expedicion: 'zonas', tienda: 'mas', arena: 'mas', plaga: 'mas', bestiario: 'mas', ajustes: 'mas' };

export function navInferior(): HTMLElement {
  const actual = GRUPO[app.pantalla] ?? app.pantalla;
  return h('nav.inferior', NAV.map(([p, ico, txt]) =>
    h('button', { class: actual === p ? 'activo' : '', onclick: () => app.ir(p) }, h('span.ico', ico), h('span', txt))));
}

export function titulo(t: string, sub?: string): HTMLElement {
  return h('div.titulo-seccion', h('h1', t), sub ? h('p', sub) : null);
}
