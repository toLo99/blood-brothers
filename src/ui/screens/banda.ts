import { AFINIDADES, OFICIOS, XP_ECO, resuena } from '../../core/data';
import { costeFusion, costeOfrenda, duplicados, esenciasFusion, fusionar, liberar, ofrendar, valorLiberar, xpDeOfrenda } from '../../core/coleccion';
import { asignar, formacionAuto } from '../../core/meta';
import { ecoPorUid, enFormacion, LIMITE_ECOS } from '../../core/state';
import { clase, nivelMax, plantilla, poderBanda, poderEco, reliquiasDe } from '../../core/stats';
import type { Afinidad, Eco, Rareza, Senda } from '../../core/types';
import { app, E } from '../app';
import { cartaEco, fichaCustodio, fichaEco, filaReliquia, titulo } from '../comp';
import { confirmar, fmt, h, modal, rellenar, toast } from '../dom';
import { sonido } from '../sound';
import { detalleReliquia } from './ciudad';

const ordenPoder = (a: Eco, b: Eco) => poderEco(E(), b) - poderEco(E(), a);

export function pantallaBanda(): HTMLElement {
  const est = E();
  const hueco = (fila: 'banda' | 'reserva', i: number, etiqueta: string) => {
    const e = ecoPorUid(est, est[fila][i]);
    const elegir = () => selectorEco(`Elige un Eco (${etiqueta})`, (uid) => { const err = asignar(est, fila, i, uid); if (err) toast(err, 'error'); app.hecho(); }, est[fila][i]);
    return h('div.hueco',
      h('small', etiqueta),
      e ? cartaEco(e, { onclick: elegir }) : h('button.carta.vacia', { onclick: elegir }, '+'));
  };
  // Cadena de afinidades: Custodio + banda en orden, para orientar el Coro
  const cadena = [clase(est.jugador.clase).afinidad, ...est.banda.map((u) => ecoPorUid(est, u)).filter(Boolean).map((e) => plantilla(e!.tid).afinidad)];
  const pares = cadena.flatMap((a, i) => cadena.filter((_, j) => j !== i && resuena(a, cadena[j])).map(() => 1)).length;
  return h('div.pantalla',
    titulo('Banda', `Poder total ${fmt(poderBanda(est))}`),
    fichaCustodio(),
    h('h3', 'En combate'),
    h('p.suave', 'Tu Custodio y estos tres Ecos actúan cada ronda en el orden que tú elijas.'),
    h('div.huecos', hueco('banda', 0, 'Activo 1'), hueco('banda', 1, 'Activo 2'), hueco('banda', 2, 'Activo 3')),
    h('div.cadena', cadena.map((a) => h('span.chip', { style: `--c:${AFINIDADES[a].color}` }, AFINIDADES[a].icono)),
      h('small.suave', pares ? ` ${pares} combinaciones de Coro posibles` : ' Ninguna afinidad resuena: el Coro no subirá')),
    h('h3', 'Reserva'),
    h('p.suave', 'Entran en combate, por orden, cuando cae un activo.'),
    h('div.huecos.dos', hueco('reserva', 0, 'Reserva 1'), hueco('reserva', 1, 'Reserva 2')),
    h('div.fila-botones',
      h('button.btn', { onclick: () => { formacionAuto(est); toast('Banda organizada por poder.', 'ok'); app.hecho(); } }, 'Formación automática'),
      h('button.btn.sec', { onclick: () => app.ir('ecos') }, `❖ Ecos (${est.ecos.length})`),
    ),
    h('div.consejo', h('b', 'Coro: '), 'Llama → Raíz → Marea → Llama, y Sombra ↔ Alba. ', h('b', 'Oficios: '),
      `${OFICIOS.campana.icono} Campana vence a ${OFICIOS.cadena.icono} Cadena, que vence a ${OFICIOS.vela.icono} Vela, que vence a la Campana.`),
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
      etiqueta: est.banda.includes(e.uid) ? 'Activo' : est.reserva.includes(e.uid) ? 'Reserva' : `${fmt(poderEco(est, e))}`,
      onclick: () => { cerrar(); alElegir(e.uid); },
    }))),
  ));
}

// ---------------- Colección ----------------
let orden: 'poder' | 'nivel' | 'rareza' | 'reciente' = 'poder';
let filtro: Afinidad | null = null;
const RZ: Record<Rareza, number> = { L: 4, E: 3, R: 2, C: 1 };

export function pantallaEcos(): HTMLElement {
  const est = E();
  let lista = [...est.ecos];
  if (filtro) lista = lista.filter((e) => plantilla(e.tid).afinidad === filtro);
  lista.sort(orden === 'poder' ? ordenPoder
    : orden === 'nivel' ? (a, b) => b.nivel - a.nivel
      : orden === 'rareza' ? (a, b) => RZ[plantilla(b.tid).rareza] - RZ[plantilla(a.tid).rareza] || ordenPoder(a, b)
        : (a, b) => Number(b.uid.slice(1)) - Number(a.uid.slice(1)));
  return h('div.pantalla',
    h('button.volver', { onclick: () => app.ir('banda') }, '‹ Banda'),
    titulo('Ecos', `${est.ecos.length}/${LIMITE_ECOS} · Esencias: ${est.items.esencia ?? 0} · Toca un Eco para mejorarlo`),
    h('div.filtros',
      h('select', { onchange: (ev: Event) => { orden = (ev.target as HTMLSelectElement).value as typeof orden; app.render(); } },
        (['poder', 'nivel', 'rareza', 'reciente'] as const).map((o) => h('option', { value: o, selected: o === orden }, `Orden: ${o}`))),
      h('div.chips',
        h('button.chip', { class: filtro ? '' : 'activo', onclick: () => { filtro = null; app.render(); } }, 'Todas'),
        (Object.keys(AFINIDADES) as Afinidad[]).map((a) => h('button.chip', { class: filtro === a ? 'activo' : '', style: `--c:${AFINIDADES[a].color}`, onclick: () => { filtro = a; app.render(); } }, AFINIDADES[a].icono))),
    ),
    h('div.rejilla-cartas', lista.map((e) => cartaEco(e, {
      etiqueta: est.banda.includes(e.uid) ? 'Activo' : est.reserva.includes(e.uid) ? 'Reserva' : undefined,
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
  const dups = duplicados(est, e);
  let cerrar = () => {};
  const recargar = () => { cerrar(); app.hecho(); detalleEco(uid); };
  const rel = reliquiasDe(est, uid);
  const libres = (t: 'arma' | 'amuleto' | 'sello') => est.reliquias.filter((r) => r.tipo === t && !r.portador);
  cerrar = modal(h('div.detalle',
    fichaEco(e),
    h('div.acciones',
      h('button.btn', { disabled: e.nivel >= nivelMax(e), onclick: () => { cerrar(); pantallaOfrenda(uid); } }, '⬆ Ofrenda'),
      h('button.btn', { disabled: e.estrellas >= 3, onclick: () => { cerrar(); pantallaFusion(uid); } }, `✦ Fusión${dups.length ? ` (${dups.length})` : ''}`),
    ),
    h('h3', 'Reliquias'),
    h('div.huecos-reliquia', (['arma', 'amuleto', 'sello'] as const).map((t) => {
      const r = rel.find((x) => x.tipo === t);
      return r ? filaReliquia(r, null, () => { cerrar(); detalleReliquia(r); })
        : h('button.reliquia.vacia', { disabled: !libres(t).length, onclick: () => { cerrar(); elegirReliquia(uid, t); } },
          h('span.reliquia-ico', { 'data-tipo': t }, '+'), h('small', libres(t).length ? `Equipar ${t} (${libres(t).length})` : `Sin ${t}s libres`));
    })),
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { e.bloqueado = !e.bloqueado; recargar(); } }, e.bloqueado ? '🔓 Desproteger' : '🔒 Proteger'),
      h('button.btn.sec.peligro', {
        disabled: e.bloqueado || enFormacion(est, uid),
        onclick: async () => {
          const v = valorLiberar(e);
          if (!(await confirmar(`¿Liberar a ${p.nombre}? Recibirás ${fmt(v.ceniza)} Ceniza${v.esencias ? ` y ${v.esencias} Esencias` : ''}.`, 'Liberar'))) return;
          const r = liberar(est, [uid]);
          if (typeof r === 'string') { toast(r, 'error'); return; }
          cerrar(); toast(`+${fmt(r.ceniza)} Ceniza${r.esencias ? `, +${r.esencias} Esencias` : ''}`, 'ok'); app.hecho();
        },
      }, 'Liberar'),
    ),
  ));
}

function elegirReliquia(uid: string, tipo: 'arma' | 'amuleto' | 'sello') {
  const est = E();
  const lista = est.reliquias.filter((r) => r.tipo === tipo && !r.portador).sort((a, b) => 'LERC'.indexOf(a.rareza) - 'LERC'.indexOf(b.rareza) || b.mejora - a.mejora);
  const cerrar = modal(h('div.selector', h('h2', `Equipar ${tipo}`),
    h('div.lista-reliquias', lista.map((r) => filaReliquia(r, null, () => { r.portador = uid; cerrar(); sonido('click'); app.hecho(); detalleEco(uid); }))),
  ));
}

function pantallaOfrenda(uid: string) {
  const est = E();
  const obj = ecoPorUid(est, uid)!;
  const sel = new Set<string>();
  const candidatos = est.ecos.filter((x) => x.uid !== uid && !x.bloqueado && !enFormacion(est, x.uid))
    .sort((a, b) => RZ[plantilla(a.tid).rareza] - RZ[plantilla(b.tid).rareza] || a.nivel - b.nivel);
  const info = h('div.ofrenda-info');
  const rejilla = h('div.rejilla-cartas');
  const pintar = () => {
    const mats = [...sel].map((u) => ecoPorUid(est, u)!);
    const xp = mats.reduce((a, m) => a + xpDeOfrenda(obj, m), 0);
    let n = obj.nivel, x = obj.xp + xp;
    while (n < nivelMax(obj) && x >= XP_ECO(n)) { x -= XP_ECO(n); n++; }
    info.replaceChildren(
      h('div', `Seleccionados: ${sel.size}/10 · XP +${fmt(xp)}`),
      h('div', `Nivel ${obj.nivel} → `, h('b.dorado', String(n)), ` / ${nivelMax(obj)}`),
      h('div.suave', `Coste: ◆ ${fmt(costeOfrenda(mats))}`),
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
          if (typeof r === 'string') { toast(r, 'error'); return; }
          sonido('habilidad');
          toast(r.subidas ? `¡+${r.subidas} niveles!` : `+${fmt(r.xp)} XP`, 'ok');
          cerrar(); app.hecho(); detalleEco(uid);
        },
      }, 'Ofrecer'),
    ),
    rejilla,
  ));
}

function pantallaFusion(uid: string) {
  const est = E();
  const e = ecoPorUid(est, uid)!;
  const p = plantilla(e.tid);
  const dups = duplicados(est, e);
  let senda: Senda | null = e.senda;
  const cuerpo = h('div');
  const fusionarCon = async (material: string | null) => {
    if (e.estrellas === 0 && !senda) { toast('Elige antes una senda.', 'error'); return; }
    if (!(await confirmar(material ? '¿Fusionar? El duplicado se consumirá.' : `¿Fusionar usando ${esenciasFusion(e)} Esencias?`, 'Fusionar'))) return;
    const r = fusionar(est, uid, material, senda ?? undefined);
    if (r) { toast(r, 'error'); return; }
    sonido('legendario');
    toast(`¡${p.nombre} asciende a ${e.estrellas}★!`, 'ok');
    cerrar(); app.hecho(); detalleEco(uid);
  };
  const pintar = () => rellenar(cuerpo,
    e.nivel < nivelMax(e) ? h('p.consejo', `Primero llévalo al nivel máximo (${e.nivel}/${nivelMax(e)}). Cada estrella sube el límite 10 niveles y las estadísticas un 15 %.`) : null,
    e.estrellas === 0 ? h('div.sendas',
      h('p', 'Con la primera estrella eliges su senda para siempre:'),
      h('button.senda.alba', { class: senda === 'alba' ? 'marcada' : '', onclick: () => { senda = 'alba'; pintar(); } },
        h('b', '☀ Senda del Alba'), h('small', '+10 % Vida y Defensa, +15 % Sabiduría, curas y escudos +30 %.')),
      h('button.senda.ceniza', { class: senda === 'ceniza' ? 'marcada' : '', onclick: () => { senda = 'ceniza'; pintar(); } },
        h('b', '🜂 Senda de Ceniza'), h('small', '+12 % Ataque, +10 % Agilidad, daño de cantos +30 %.')),
    ) : h('p.suave', `Senda: ${e.senda === 'alba' ? '☀ Alba' : '🜂 Ceniza'}`),
    h('p.suave', `Coste: ◆ ${fmt(costeFusion(e))}`),
    h('h3', 'Con un duplicado'),
    dups.length ? h('div.rejilla-cartas', dups.map((d) => cartaEco(d, { onclick: () => void fusionarCon(d.uid) })))
      : h('p.suave', 'No tienes duplicados libres de este Eco.'),
    h('h3', 'Con Esencias'),
    h('button.btn.sec', { disabled: (est.items.esencia ?? 0) < esenciasFusion(e), onclick: () => void fusionarCon(null) },
      `Usar ${esenciasFusion(e)} Esencias (tienes ${est.items.esencia ?? 0})`),
  );
  pintar();
  const cerrar = modal(h('div.selector', h('h2', `Fusión de ${p.nombre}`), cuerpo));
}

function liberacionMasiva() {
  const est = E();
  const sel = new Set<string>();
  const candidatos = est.ecos.filter((x) => !x.bloqueado && !enFormacion(est, x.uid)).sort((a, b) => RZ[plantilla(a.tid).rareza] - RZ[plantilla(b.tid).rareza] || a.nivel - b.nivel);
  const rejilla = h('div.rejilla-cartas');
  const total = h('b');
  const pintar = () => {
    const v = [...sel].reduce((a, u) => { const x = valorLiberar(ecoPorUid(est, u)!); return { ceniza: a.ceniza + x.ceniza, esencias: a.esencias + x.esencias }; }, { ceniza: 0, esencias: 0 });
    total.textContent = `${sel.size} seleccionados · +${fmt(v.ceniza)} Ceniza${v.esencias ? ` · +${v.esencias} Esencias` : ''}`;
    rejilla.replaceChildren(...candidatos.map((c) => cartaEco(c, { marcada: sel.has(c.uid), onclick: () => { if (sel.has(c.uid)) sel.delete(c.uid); else sel.add(c.uid); pintar(); } })));
  };
  pintar();
  const cerrar = modal(h('div.selector',
    h('h2', 'Liberar Ecos'), h('p.suave', 'Vuelven a la Niebla y dejan Ceniza (los Épicos y Legendarios, también Esencias). Los protegidos y los de la banda no aparecen.'),
    total,
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { sel.clear(); for (const c of candidatos) if (plantilla(c.tid).rareza === 'C') sel.add(c.uid); pintar(); } }, 'Todos los comunes'),
      h('button.btn.peligro', {
        onclick: async () => {
          if (!sel.size) return;
          if (!(await confirmar(`¿Liberar ${sel.size} Ecos?`, 'Liberar'))) return;
          const r = liberar(est, [...sel]);
          if (typeof r === 'string') { toast(r, 'error'); return; }
          cerrar(); toast(`+${fmt(r.ceniza)} Ceniza`, 'ok'); app.hecho();
        },
      }, 'Liberar'),
    ),
    rejilla,
  ));
}
