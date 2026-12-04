import { AFINIDADES, CRISTAL_STAT, ITEMS, TEMPLE_MAX, XP_ECO } from '../../core/data';
import { costeFusion, costeOfrenda, fusionar, liberar, ofrendar, templar, valorLiberar, xpOfrenda } from '../../core/forge';
import { asignar, formacionAuto } from '../../core/meta';
import { ecoPorUid, enFormacion, LIMITE_ECOS } from '../../core/state';
import { clase, nivelMax, plantilla, poder, poderBanda, statsCustodio, statsEco } from '../../core/stats';
import type { Afinidad, Eco, ItemId } from '../../core/types';
import { app, E } from '../app';
import { cartaEco, chipAfinidad, fichaEco, tablaStats, titulo } from '../comp';
import { confirmar, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio } from '../portrait';
import { sonido } from '../sound';

const ordenPoder = (a: Eco, b: Eco) => poder(statsEco(b)) - poder(statsEco(a));

export function pantallaBanda(): HTMLElement {
  const est = E();
  const c = clase(est.jugador.clase);
  const hueco = (fila: 'banda' | 'reserva', i: number, etiqueta: string) => {
    const e = ecoPorUid(est, est[fila][i]);
    const elegir = () => selectorEco(`Elige un Eco (${etiqueta})`, (uid) => { asignar(est, fila, i, uid); app.hecho(); }, est[fila][i]);
    return h('div.hueco',
      h('small', etiqueta),
      e ? cartaEco(e, { onclick: elegir }) : h('button.carta.vacia', { onclick: elegir }, '+'));
  };
  return h('div.pantalla',
    titulo('Banda', `Poder total ${fmt(poderBanda(est))}`),
    h('div.custodio-ficha',
      svg(retratoCustodio(c.id), 'retrato'),
      h('div', h('b', est.jugador.nombre), h('div.suave', c.nombre), chipAfinidad(c.afinidad), tablaStats(statsCustodio(est)))),
    h('h3', 'En combate'),
    h('p.suave', 'Tu Custodio y estos tres Ecos luchan desde el principio. El primero recibe más golpes.'),
    h('div.huecos', hueco('banda', 0, 'Vanguardia'), hueco('banda', 1, 'Flanco'), hueco('banda', 2, 'Retaguardia')),
    h('h3', 'Reserva'),
    h('p.suave', 'Entran en combate, por orden, cuando cae un aliado.'),
    h('div.huecos', hueco('reserva', 0, 'Reserva 1'), hueco('reserva', 1, 'Reserva 2'), hueco('reserva', 2, 'Reserva 3')),
    h('div.fila-botones', h('button.btn', { onclick: () => { formacionAuto(est); toast('Banda organizada por poder.', 'ok'); app.hecho(); } }, 'Formación automática')),
  );
}

function selectorEco(tituloTxt: string, alElegir: (uid: string | null) => void, actual: string | null) {
  const est = E();
  const lista = [...est.ecos].sort(ordenPoder);
  const cerrar = modal(h('div.selector',
    h('h2', tituloTxt),
    actual ? h('button.btn.sec', { onclick: () => { cerrar(); alElegir(null); } }, 'Dejar vacío') : null,
    h('div.rejilla-cartas', lista.map((e) => cartaEco(e, {
      marcada: e.uid === actual,
      etiqueta: est.banda.includes(e.uid) ? 'En banda' : est.reserva.includes(e.uid) ? 'Reserva' : `${fmt(poder(statsEco(e)))}`,
      onclick: () => { cerrar(); alElegir(e.uid); },
    }))),
  ));
}

// ---------------- Colección ----------------
let orden: 'poder' | 'nivel' | 'rareza' | 'reciente' = 'poder';
let filtro: Afinidad | null = null;

export function pantallaEcos(): HTMLElement {
  const est = E();
  const rz = { L: 4, E: 3, R: 2, C: 1 } as const;
  let lista = [...est.ecos];
  if (filtro) lista = lista.filter((e) => plantilla(e.tid).afinidad === filtro);
  lista.sort(orden === 'poder' ? ordenPoder
    : orden === 'nivel' ? (a, b) => b.nivel - a.nivel
      : orden === 'rareza' ? (a, b) => rz[plantilla(b.tid).rareza] - rz[plantilla(a.tid).rareza] || ordenPoder(a, b)
        : (a, b) => Number(b.uid.slice(1)) - Number(a.uid.slice(1)));
  return h('div.pantalla',
    titulo('Ecos', `${est.ecos.length}/${LIMITE_ECOS} · Toca un Eco para mejorarlo`),
    h('div.filtros',
      h('select', { onchange: (ev: Event) => { orden = (ev.target as HTMLSelectElement).value as typeof orden; app.render(); } },
        (['poder', 'nivel', 'rareza', 'reciente'] as const).map((o) => h('option', { value: o, selected: o === orden }, `Orden: ${o}`))),
      h('div.chips',
        h('button.chip', { class: filtro ? '' : 'activo', onclick: () => { filtro = null; app.render(); } }, 'Todas'),
        (Object.keys(AFINIDADES) as Afinidad[]).map((a) => h('button.chip', { class: filtro === a ? 'activo' : '', style: `--c:${AFINIDADES[a].color}`, onclick: () => { filtro = a; app.render(); } }, AFINIDADES[a].icono))),
    ),
    h('div.rejilla-cartas', lista.map((e) => cartaEco(e, {
      etiqueta: est.banda.includes(e.uid) ? 'En banda' : est.reserva.includes(e.uid) ? 'Reserva' : undefined,
      onclick: () => detalleEco(e.uid),
    }))),
    h('div.fila-botones', h('button.btn.sec', { onclick: liberacionMasiva }, 'Liberar varios…')),
  );
}

export function detalleEco(uid: string) {
  const est = E();
  const e = ecoPorUid(est, uid);
  if (!e) return;
  const p = plantilla(e.tid);
  const duplicados = est.ecos.filter((x) => x.tid === e.tid && x.uid !== e.uid);
  let cerrar = () => {};
  const recargar = () => { cerrar(); app.hecho(); detalleEco(uid); };
  cerrar = modal(h('div.detalle',
    fichaEco(e),
    h('div.acciones',
      h('button.btn', { disabled: e.nivel >= nivelMax(e), onclick: () => { cerrar(); pantallaOfrenda(uid); } }, '⬆ Ofrenda (subir nivel)'),
      h('button.btn', {
        disabled: !duplicados.length,
        onclick: () => {
          if (e.nivel < nivelMax(e)) return toast(`Debe estar a nivel máximo (${nivelMax(e)}) para fusionarse.`, 'error');
          const cerrarSel = modal(h('div.selector', h('h2', 'Elige el duplicado'),
            h('p.suave', `Coste: ${fmt(costeFusion(e))} Ceniza. El duplicado desaparece y ${p.nombre} gana una estrella.`),
            h('div.rejilla-cartas', duplicados.map((d) => cartaEco(d, {
              onclick: async () => {
                cerrarSel();
                if (!(await confirmar(`¿Fusionar? Se consumirá el duplicado (Nv ${d.nivel}).`, 'Fusionar'))) return;
                const r = fusionar(est, uid, d.uid);
                if (r) return toast(r, 'error');
                sonido('legendario'); toast(`¡${p.nombre} asciende a ${e.estrellas}★!`, 'ok'); recargar();
              },
            }))),
          ));
        },
      }, `✦ Fusión (${duplicados.length} dup.)`),
    ),
    h('h3', 'Templar con cristales'),
    h('div.cristales', (Object.keys(CRISTAL_STAT) as ItemId[]).map((id) => {
      const cs = CRISTAL_STAT[id]!;
      const lleno = e.templado[cs.stat] >= cs.valor * TEMPLE_MAX;
      return h('button.btn.peq.sec', {
        disabled: lleno || !(est.items[id] ?? 0),
        onclick: () => { const r = templar(est, uid, id); if (r) return toast(r, 'error'); sonido('click'); recargar(); },
      }, `${ITEMS[id].nombre.replace('Cristal de ', '')} (${est.items[id] ?? 0})`);
    })),
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { e.bloqueado = !e.bloqueado; recargar(); } }, e.bloqueado ? '🔓 Desproteger' : '🔒 Proteger'),
      h('button.btn.sec.peligro', {
        disabled: e.bloqueado || enFormacion(est, uid),
        onclick: async () => {
          if (!(await confirmar(`¿Liberar a ${p.nombre}? Recibirás ${fmt(valorLiberar(e))} Ceniza.`, 'Liberar'))) return;
          const r = liberar(est, [uid]);
          if (typeof r === 'string') return toast(r, 'error');
          cerrar(); toast(`+${fmt(r)} Ceniza`, 'ok'); app.hecho();
        },
      }, 'Liberar'),
    ),
  ));
}

function pantallaOfrenda(uid: string) {
  const est = E();
  const obj = ecoPorUid(est, uid)!;
  const sel = new Set<string>();
  const candidatos = est.ecos.filter((x) => x.uid !== uid && !x.bloqueado && !enFormacion(est, x.uid))
    .sort((a, b) => poder(statsEco(a)) - poder(statsEco(b)));
  const info = h('div.ofrenda-info');
  const rejilla = h('div.rejilla-cartas');
  const pintar = () => {
    const xp = [...sel].reduce((a, u) => a + xpOfrenda(ecoPorUid(est, u)!, obj), 0);
    // Simula hasta qué nivel llegaría
    let n = obj.nivel, x = obj.xp + xp;
    while (n < nivelMax(obj) && x >= XP_ECO(n)) { x -= XP_ECO(n); n++; }
    info.replaceChildren(
      h('div', `Seleccionados: ${sel.size}/10 · XP +${fmt(xp)}`),
      h('div', `Nivel ${obj.nivel} → `, h('b.dorado', String(n)), ` / ${nivelMax(obj)}`),
      h('div.suave', `Coste: ${fmt(costeOfrenda([...sel], est))} Ceniza`),
    );
    rejilla.replaceChildren(...candidatos.map((c) => cartaEco(c, {
      marcada: sel.has(c.uid),
      etiqueta: plantilla(c.tid).afinidad === plantilla(obj.tid).afinidad ? '×1,5' : undefined,
      onclick: () => { if (sel.has(c.uid)) sel.delete(c.uid); else if (sel.size < 10) sel.add(c.uid); pintar(); },
    })));
  };
  pintar();
  const rarosSel = () => [...sel].some((u) => ['E', 'L'].includes(plantilla(ecoPorUid(est, u)!.tid).rareza));
  const cerrar = modal(h('div.selector',
    h('h2', `Ofrenda a ${plantilla(obj.tid).nombre}`),
    h('p.suave', 'Los Ecos elegidos se consumen y su esencia pasa al objetivo. Misma afinidad: +50 % XP.'),
    info,
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { sel.clear(); for (const c of candidatos) { if (sel.size >= 10) break; if (plantilla(c.tid).rareza === 'C') sel.add(c.uid); } pintar(); } }, 'Elegir comunes'),
      h('button.btn', {
        onclick: async () => {
          if (rarosSel() && !(await confirmar('Hay Ecos épicos o legendarios en la ofrenda. ¿Seguro?', 'Ofrecer'))) return;
          const r = ofrendar(est, uid, [...sel]);
          if (typeof r === 'string') return toast(r, 'error');
          sonido('habilidad');
          toast(r.niveles ? `¡+${r.niveles} niveles!` : `+${fmt(r.xp)} XP`, 'ok');
          cerrar(); app.hecho(); detalleEco(uid);
        },
      }, 'Ofrecer'),
    ),
    rejilla,
  ));
}

function liberacionMasiva() {
  const est = E();
  const sel = new Set<string>();
  const candidatos = est.ecos.filter((x) => !x.bloqueado && !enFormacion(est, x.uid)).sort((a, b) => poder(statsEco(a)) - poder(statsEco(b)));
  const rejilla = h('div.rejilla-cartas');
  const total = h('b');
  const pintar = () => {
    total.textContent = `${sel.size} seleccionados · +${fmt([...sel].reduce((a, u) => a + valorLiberar(ecoPorUid(est, u)!), 0))} Ceniza`;
    rejilla.replaceChildren(...candidatos.map((c) => cartaEco(c, { marcada: sel.has(c.uid), onclick: () => { if (sel.has(c.uid)) sel.delete(c.uid); else sel.add(c.uid); pintar(); } })));
  };
  pintar();
  const cerrar = modal(h('div.selector',
    h('h2', 'Liberar Ecos'), h('p.suave', 'Los Ecos liberados vuelven a la Niebla y dejan Ceniza. Los protegidos y los de la banda no aparecen.'),
    total,
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { sel.clear(); for (const c of candidatos) if (plantilla(c.tid).rareza === 'C') sel.add(c.uid); pintar(); } }, 'Todos los comunes'),
      h('button.btn.peligro', {
        onclick: async () => {
          if (!sel.size) return;
          if (!(await confirmar(`¿Liberar ${sel.size} Ecos?`, 'Liberar'))) return;
          const r = liberar(est, [...sel]);
          if (typeof r === 'string') return toast(r, 'error');
          cerrar(); toast(`+${fmt(r)} Ceniza`, 'ok'); app.hecho();
        },
      }, 'Liberar'),
    ),
    rejilla,
  ));
}

