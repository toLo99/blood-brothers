import { AFINIDADES, CANTOS, OFICIOS, RAREZAS, TEMPERAMENTOS, XP_ECO, XP_JUGADOR } from '../core/data';
import { alientoMax, msSiguienteAliento, regenerarAliento } from '../core/state';
import { clase, modsReliquia, nivelMax, plantilla, poder, reliquiasDe, STAT_NOMBRES, statsCustodio, statsEco } from '../core/stats';
import type { Afinidad, Eco, ModReliquia, Oficio, Rareza, Recursos, Reliquia, Stats } from '../core/types';
import { app, E, type Pantalla } from './app';
import { barra, fmt, h, svg, tiempo } from './dom';
import { retratoCustodio, retratoEco } from './portrait';

export function estrellas(n: number, max = 3): string {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
}

export function chipAfinidad(af: Afinidad): HTMLElement {
  const a = AFINIDADES[af];
  return h('span.chip', { style: `--c:${a.color}` }, `${a.icono} ${a.nombre}`);
}

export function chipOficio(o: Oficio): HTMLElement {
  const of = OFICIOS[o];
  return h('span.chip.oficio', { title: `${of.nombre}: vence a ${OFICIOS[of.vence].nombre}` }, `${of.icono} ${of.nombre}`);
}

export function chipRareza(r: Rareza): HTMLElement {
  return h('span.chip.rareza', { style: `--c:${RAREZAS[r].color}` }, RAREZAS[r].nombre);
}

export const ICONO_RECURSO: Record<keyof Recursos, string> = { ceniza: '◆', hierro: '⚒', cera: '🕯', saber: '📜' };
export const NOMBRE_RECURSO: Record<keyof Recursos, string> = { ceniza: 'Ceniza', hierro: 'Hierro', cera: 'Cera', saber: 'Saber' };

/** Texto de un coste: «◆ 300 · ⚒ 50». Marca en rojo lo que falta. */
export function coste(c: Partial<Recursos>, ambar = 0): HTMLElement {
  const est = app.est;
  const partes: HTMLElement[] = [];
  for (const [k, v] of Object.entries(c) as [keyof Recursos, number][]) {
    if (!v) continue;
    const falta = est ? est.recursos[k] < v : false;
    partes.push(h('span.coste-parte', { class: falta ? 'falta' : '', title: NOMBRE_RECURSO[k] }, `${ICONO_RECURSO[k]} ${fmt(v)}`));
  }
  if (ambar) partes.push(h('span.coste-parte', { class: est && est.jugador.ambar < ambar ? 'falta' : '' }, `⬣ ${fmt(ambar)}`));
  return h('span.coste', partes);
}

export function textoMods(m: ModReliquia): string {
  const partes: string[] = [];
  for (const [k, v] of Object.entries(m) as [keyof ModReliquia, number][]) {
    if (!v) continue;
    if (k === 'brasa') partes.push(`+${v} Brasa inicial`);
    else if (k === 'coro') partes.push(`+${Math.round(v * 100)} % por Coro`);
    else partes.push(`+${v} ${STAT_NOMBRES[k as keyof Stats]}`);
  }
  return partes.join(' · ');
}

export const ICONO_RELIQUIA = { arma: '🗡', amuleto: '📿', sello: '💍' } as const;

export function filaReliquia(r: Reliquia, extra?: HTMLElement | null, onclick?: () => void): HTMLElement {
  return h(onclick ? 'button.reliquia' : 'div.reliquia', { onclick, style: `--c:${RAREZAS[r.rareza].color}` },
    h('span.reliquia-ico', ICONO_RELIQUIA[r.tipo]),
    h('div.reliquia-txt',
      h('b', r.nombre, r.mejora ? ` +${r.mejora}` : ''),
      h('small', textoMods(modsReliquia(r))),
    ),
    extra ?? null,
  );
}

/** Carta pequeña de un Eco (colección, selección). */
export function cartaEco(e: Eco, opts: { onclick?: () => void; marcada?: boolean; etiqueta?: string; deshabilitada?: boolean } = {}): HTMLElement {
  const p = plantilla(e.tid);
  return h('button.carta', {
    class: [opts.marcada && 'marcada', opts.deshabilitada && 'deshabilitada', `r-${p.rareza}`, e.senda && `senda-${e.senda}`].filter(Boolean).join(' '),
    onclick: opts.deshabilitada ? undefined : opts.onclick,
    title: p.nombre,
  },
    svg(retratoEco(e.tid, { senda: e.senda }), 'retrato'),
    h('div.carta-info',
      h('span.nv', `Nv ${e.nivel}`),
      e.estrellas ? h('span.est', '★'.repeat(e.estrellas)) : null,
      e.bloqueado ? h('span.candado', '🔒') : null,
    ),
    h('div.carta-of', OFICIOS[p.oficio].icono),
    h('div.carta-nombre', p.nombre),
    opts.etiqueta ? h('div.etiqueta', opts.etiqueta) : null,
  );
}

export function tablaStats(st: Stats, base?: Stats): HTMLElement {
  return h('div.stats', (Object.keys(st) as (keyof Stats)[]).map((k) => {
    const extra = base ? st[k] - base[k] : 0;
    return h('div.stat', h('span', STAT_NOMBRES[k]), h('b', fmt(st[k])), extra > 0 ? h('small.mas', ` +${fmt(extra)}`) : null);
  }));
}

export function bloqueCanto(id: string, etiqueta = 'Canto'): HTMLElement {
  const c = CANTOS[id];
  return h('div.canto', h('div.canto-cab', h('b', `${etiqueta}: ${c.nombre}`), h('span.brasa-coste', `🜂 ${c.coste}`)), h('small', c.desc));
}

export function fichaEco(e: Eco): HTMLElement {
  const est = E();
  const p = plantilla(e.tid);
  const sc = statsEco(est, e);
  const sinReliquias = statsEco(null, e).st;
  const rel = reliquiasDe(est, e.uid);
  return h('div.ficha',
    h('div.ficha-cab',
      svg(retratoEco(e.tid, { senda: e.senda }), 'retrato grande'),
      h('div',
        h('h2', p.nombre, p.nuevo ? h('span.nuevo', 'III') : null), h('div.epiteto', `«${p.epiteto}»`),
        h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), chipOficio(p.oficio)),
        h('div.chips', h('span.chip', p.estirpe), h('span.chip', { title: TEMPERAMENTOS[p.temperamento].desc }, TEMPERAMENTOS[p.temperamento].nombre),
          e.senda ? h('span.chip', { class: `senda-${e.senda}` }, e.senda === 'alba' ? '☀ Senda del Alba' : '🜂 Senda de Ceniza') : null),
        h('div', `Nivel ${e.nivel} / ${nivelMax(e)}  `, h('span.dorado', estrellas(e.estrellas))),
        e.nivel < nivelMax(e) ? barra(e.xp, XP_ECO(e.nivel), 'xp') : h('small.dorado', 'Nivel máximo: fusiónalo para seguir creciendo'),
        h('div.poder', `Poder ${fmt(poder(sc.st))}`),
      ),
    ),
    tablaStats(sc.st, rel.length ? sinReliquias : undefined),
    bloqueCanto(p.canto),
    rel.length ? h('div.reliquias-eco', rel.map((r) => filaReliquia(r))) : null,
    p.lore ? h('p.lore', p.lore) : null,
  );
}

export function fichaCustodio(): HTMLElement {
  const est = E();
  const c = clase(est.jugador.clase);
  const st = statsCustodio(est);
  return h('div.custodio-ficha',
    svg(retratoCustodio(c.id), 'retrato'),
    h('div.col', { style: 'flex:1;gap:.2rem;min-width:0' },
      h('div', h('b', est.jugador.nombre), h('span.suave', ` · ${c.nombre} · Nv ${est.jugador.nivel}`)),
      h('div.chips', chipAfinidad(c.afinidad), chipOficio(c.oficio)),
      tablaStats(st),
      bloqueCanto(c.canto),
      bloqueCanto(c.himno, 'Himno'),
    ),
  );
}

export function barraSuperior(): HTMLElement {
  const est = E();
  regenerarAliento(est);
  const j = est.jugador;
  const ms = msSiguienteAliento(est);
  return h('header.superior',
    h('div.nivel', h('b', `Nv ${j.nivel}`), barra(j.xp, XP_JUGADOR(j.nivel), 'xp')),
    h('div.recurso.aliento', { title: 'Aliento: se gasta al moverte por el mapa' }, h('span', '✦'), h('b', `${j.aliento}/${alientoMax(est)}`), ms ? h('small', { id: 'reloj-aliento' }, tiempo(ms)) : null),
    h('div.recurso', { title: 'Ceniza' }, h('span.ico-ceniza', '◆'), h('b', fmt(est.recursos.ceniza))),
    h('div.recurso', { title: 'Ámbar' }, h('span.ico-ambar', '⬣'), h('b', fmt(j.ambar))),
  );
}

const NAV: [Pantalla, string, string][] = [
  ['inicio', '⌂', 'Inicio'], ['campana', '⚑', 'Campaña'], ['ciudad', '🏛', 'Ciudad'], ['banda', '⚔', 'Banda'], ['pactos', '✧', 'Pactos'], ['mas', '☰', 'Más'],
];
const GRUPO: Partial<Record<Pantalla, Pantalla>> = {
  mapa: 'campana', investigacion: 'ciudad', reliquias: 'ciudad', ecos: 'banda', tienda: 'mas', duelos: 'mas', eclipse: 'mas', bestiario: 'mas', ajustes: 'mas', historia: 'mas',
};

export function navInferior(): HTMLElement {
  const actual = GRUPO[app.pantalla] ?? app.pantalla;
  return h('nav.inferior', NAV.map(([p, ico, txt]) =>
    h('button', { class: actual === p ? 'activo' : '', onclick: () => app.ir(p === 'campana' && app.est?.campana ? 'mapa' : p) }, h('span.ico', ico), h('span', txt))));
}

export function titulo(t: string, sub?: string): HTMLElement {
  return h('div.titulo-seccion', h('h1', t), sub ? h('p', sub) : null);
}

export function volver(p: Pantalla, texto = 'Volver'): HTMLElement {
  return h('button.volver', { onclick: () => app.ir(p) }, `‹ ${texto}`);
}
