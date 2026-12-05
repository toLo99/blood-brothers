import { AFINIDADES, CAPITULOS, EDIFICIOS } from '../../core/data';
import {
  capitulo, continuar, costeMover, crearCombate, iniciarCampana, limiteMovs, mover, NODO_INFO, resolverCombate, resolverEvento,
  retirarse, usarTonico, visibles, type ResultadoCombate, type ResumenCampana,
} from '../../core/campana';
import { bandaJugador } from '../../core/party';
import { Rng, semillaAleatoria } from '../../core/rng';
import { capituloDesbloqueado, ecoPorUid, regenerarAliento } from '../../core/state';
import { plantilla } from '../../core/stats';
import type { Capitulo, Estado } from '../../core/types';
import { app, E } from '../app';
import { estrellas, filaReliquia, titulo } from '../comp';
import { abrirCombate } from '../combate';
import { dialogo } from '../dialogo';
import { barra, confirmar, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio, retratoEco } from '../portrait';
import { abrirRito } from '../ritoVista';
import { sonido } from '../sound';

// ---------------- Lista de capítulos ----------------
export function pantallaCampana(): HTMLElement {
  const est = E();
  return h('div.pantalla',
    titulo('Campaña', 'Persigue al Cosechador de Albas. Cada capítulo es un mapa nuevo.'),
    est.campana ? h('button.tarjeta.principal', { onclick: () => app.ir('mapa') }, h('b', '⚑ Continuar'), h('span', capitulo(est.campana.cap).nombre)) : null,
    h('div.zonas', CAPITULOS.map((cp) => {
      const abierto = capituloDesbloqueado(est, cp.id);
      const reg = est.capitulos[cp.id];
      return h('button.zona', {
        class: [reg.superado && 'hecha', !abierto && 'bloqueada'].filter(Boolean).join(' '),
        style: `--c:${AFINIDADES[cp.afinidad].color}`,
        disabled: !abierto,
        onclick: () => detalleCapitulo(cp),
      },
        h('span.zona-num', String(cp.num)),
        h('div.zona-txt', h('b', cp.nombre), h('small', abierto ? `Nivel ${cp.nivel}+ · ${cp.desc}` : 'Supera el capítulo anterior')),
        h('span.zona-estado.dorado', estrellas(reg.estrellas.filter(Boolean).length)),
      );
    })),
  );
}

function detalleCapitulo(cp: Capitulo) {
  const est = E();
  const reg = est.capitulos[cp.id];
  const jefe = plantilla(cp.jefe);
  let cerrar = () => {};
  cerrar = modal(h('div.detalle-cap',
    h('h2', `${cp.num}. ${cp.nombre}`),
    h('p.lore', cp.desc),
    h('div.jefe-fila', svg(retratoEco(cp.jefe, { jefe: true }), 'retrato'), h('div', h('small.suave', 'Jefe'), h('b', jefe.nombre), h('div.suave', `«${jefe.epiteto}»`))),
    h('div.enemigos-mini', [...new Set(cp.enemigos)].map((t) => svg(retratoEco(t, { silueta: !est.vistos.includes(t) }), 'retrato mini'))),
    h('ul.objetivos',
      h('li', { class: reg.estrellas[0] ? 'hecho' : '' }, '★ Derrota al jefe'),
      h('li', { class: reg.estrellas[1] ? 'hecho' : '' }, '★ Sin que caiga nadie de la banda'),
      h('li', { class: reg.estrellas[2] ? 'hecho' : '' }, `★ En ${limiteMovs(cp)} movimientos o menos`),
    ),
    h('p.suave', `Nivel recomendado: ${cp.nivel}. Heraldos: ${cp.heraldos}. Moverse cuesta 1 ✦ (el Bastión, 3).`),
    est.campana
      ? h('p.dorado', 'Ya tienes una campaña en curso.')
      : h('button.btn.grande', { onclick: async () => {
        const err = iniciarCampana(est, cp.id, semillaAleatoria());
        if (err) { toast(err, 'error'); return; }
        cerrar();
        app.hecho();
        const clave = `intro_${cp.id}`;
        if (!est.historiaVista.includes(clave)) { est.historiaVista.push(clave); app.guardar(); await dialogo(cp.intro, `Capítulo ${cp.num}`); }
        app.ir('mapa');
      } }, reg.superado ? 'Volver a recorrerlo' : 'Partir'),
  ));
}

// ---------------- Mapa ----------------
export function pantallaMapa(): HTMLElement {
  const est = E();
  const c = est.campana;
  if (!c) { setTimeout(() => app.ir('campana')); return h('div'); }
  regenerarAliento(est);
  const cap = capitulo(c.cap);
  const vis = visibles(c);
  const W = 340, H = 520, M = 28;
  const px = (n: { y: number }) => M + n.y * (W - 2 * M);
  const py = (n: { x: number }) => M + (1 - n.x) * (H - 2 * M);
  const aqui = c.nodos[c.pos];
  const lineas: string[] = [];
  for (const n of c.nodos) for (const v of n.vecinos) {
    if (v < n.id) continue;
    const m = c.nodos[v];
    const ver = vis.has(n.id) && vis.has(v);
    const andado = c.visitados.includes(n.id) && c.visitados.includes(v);
    lineas.push(`<line x1="${px(n)}" y1="${py(n)}" x2="${px(m)}" y2="${py(m)}" class="${ver ? (andado ? 'andado' : 'visible') : 'niebla'}"/>`);
  }
  const svgMapa = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="mapa-svg">
    <defs><radialGradient id="nieblaG"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs>
    ${lineas.join('')}
  </svg>`;
  const nodos = c.nodos.map((n) => {
    const visible = vis.has(n.id);
    const adyacente = aqui.vecinos.includes(n.id);
    const heraldo = c.heraldos.find((x) => x.nodo === n.id);
    const info = NODO_INFO[n.tipo];
    const despejado = c.despejados.includes(n.id);
    return h('button.nodo', {
      class: [`t-${n.tipo}`, !visible && 'oculto', despejado && 'despejado', n.id === c.pos && 'actual', adyacente && 'alcanzable', heraldo && visible && 'con-heraldo'].filter(Boolean).join(' '),
      style: `left:${(px(n) / W) * 100}%;top:${(py(n) / H) * 100}%`,
      title: visible ? info.nombre : 'Niebla',
      onclick: () => (adyacente ? void avanzar(n.id) : visible ? toast(`${info.icono} ${info.nombre}: ${info.desc}`) : toast('La Niebla oculta este lugar.')),
    },
      h('span.nodo-ico', visible ? info.icono : '?'),
      adyacente ? h('span.nodo-coste', `${costeMover(c, n.id)}✦`) : null,
      heraldo && visible ? h('span.heraldo', { title: 'Heraldo' }, '☠') : null,
      n.id === c.pos ? h('span.yo', svg(retratoCustodio(est.jugador.clase), 'retrato mini')) : null,
    );
  });
  const unidades = bandaJugador(est, c.hp);
  const heraldosVisibles = c.heraldos.filter((x) => vis.has(x.nodo)).length;
  return h('div.pantalla.mapa', { style: `--c:${AFINIDADES[cap.afinidad].color}` },
    h('div.mapa-cab',
      h('div', h('b', `${cap.num}. ${cap.nombre}`), h('div.suave', `Movimientos ${c.movs}/${limiteMovs(cap)} · Heraldos ${heraldosVisibles}/${c.heraldos.length} visibles${c.quietos ? ` · cegados ${c.quietos}` : ''}`)),
      h('div.col', { style: 'align-items:flex-end;gap:.3rem' },
        h('button.btn.sec.peq', { onclick: () => void tonico() }, `🧪 Tónico (${est.items.tonico ?? 0})`),
        h('button.btn.sec.peq.peligro', { onclick: () => void retirada() }, 'Retirarse'),
      ),
    ),
    h('div.mapa', svg(svgMapa, 'mapa-fondo'), nodos),
    h('div.banda-mini', unidades.map((u) => h('div.mini', { class: u.hp <= 0 ? 'caido' : '', title: u.nombre },
      svg(u.clase ? retratoCustodio(u.clase) : retratoEco(u.tid!, { senda: ecoPorUid(est, u.id)?.senda }), 'retrato'),
      barra(u.hp, u.hpMax, 'hp')))),
    h('p.suave.leyenda', 'Toca un lugar contiguo para avanzar. Cada paso tuyo, los Heraldos ☠ dan otro hacia ti.'),
    h('div.botin', `Botín: ◆ ${fmt(c.botin.ceniza)} · XP ${fmt(c.botin.xp)} · reliquias ${c.botin.reliquias}`),
  );
}

async function tonico() {
  const err = usarTonico(E());
  if (err) { toast(err, 'error'); return; }
  sonido('cura'); toast('La banda se recupera por completo.', 'ok'); app.hecho();
}

async function retirada() {
  if (!(await confirmar('¿Retirarte? Conservas lo ganado, pero el capítulo no contará como superado.', 'Retirarse'))) return;
  const r = retirarse(E());
  app.guardar();
  await mostrarResumen(r, true);
  app.ir('campana');
}

async function avanzar(destino: number) {
  const est = E();
  const r = mover(est, destino);
  if (typeof r === 'string') { toast(r, 'error'); return; }
  sonido('paso');
  app.hecho();
  await procesar();
}

/** Resuelve en orden todo lo que haya pendiente en el nodo: Rito, combate o evento. */
async function procesar(): Promise<void> {
  const est = E();
  if (est.rito) { await abrirRito(); return procesar(); }
  if (!est.campana) return;
  const enc = continuar(est);
  app.guardar();
  if (!enc) { app.render(); return; }
  if (enc.tipo === 'combate') {
    const cap = capitulo(est.campana.cap);
    const comb = crearCombate(est);
    const tituloComb = enc.jefe ? `☠ ${plantilla(cap.jefe).nombre}` : enc.heraldo !== undefined ? '☠ Heraldo' : enc.elite ? 'Élite' : 'Combate';
    await new Promise<void>((fin) => abrirCombate(comb, {
      titulo: tituloComb,
      subtitulo: enc.emboscada ? '¡Emboscada!' : enc.iniciativa ? 'Tienes la iniciativa' : undefined,
      onFin: async (cb) => {
        const res = resolverCombate(est, cb, new Rng(semillaAleatoria()));
        app.guardar();
        await mostrarResultado(res);
        if (res.fin) {
          if (res.fin.victoria && res.fin.primeraVez) {
            const clave = `final_${cap.id}`;
            if (!est.historiaVista.includes(clave)) { est.historiaVista.push(clave); app.guardar(); await dialogo(cap.final, cap.nombre); }
          }
          await mostrarResumen(res.fin);
          app.ir('campana');
        }
        fin();
      },
    }));
    if (est.campana) return procesar();
    return;
  }
  const res = resolverEvento(est, new Rng(semillaAleatoria()));
  app.guardar();
  if (res) {
    sonido(enc.tipo === 'santuario' ? 'cura' : 'pacto');
    await new Promise<void>((fin) => {
      const info = NODO_INFO[enc.tipo];
      let cerrar = () => {};
      cerrar = modal(h('div.evento',
        h('div.evento-ico', info.icono), h('h2', info.nombre), h('p', res.texto),
        res.reliquia ? filaReliquia(res.reliquia) : null,
        h('button.btn.grande', { onclick: () => { cerrar(); fin(); } }, res.rito ? 'Acercarte' : 'Continuar'),
      ), { cerrable: false });
    });
  }
  return procesar();
}

function mostrarResultado(res: ResultadoCombate): Promise<void> {
  if (!res.victoria) return Promise.resolve();
  return new Promise((fin) => {
    const est = E();
    const subidas = Object.entries(res.subidasEcos).map(([uid, n]) => {
      const e = ecoPorUid(est, uid);
      return e ? `${plantilla(e.tid).nombre} +${n} nv` : '';
    }).filter(Boolean);
    let cerrar = () => {};
    cerrar = modal(h('div.resultado',
      h('h2.dorado', 'Botín'),
      h('div.resumen',
        h('div', `◆ +${fmt(res.ceniza)} Ceniza · ✧ +${fmt(res.xp)} XP`),
        res.subidas ? h('div.dorado', `¡Subes a nivel ${est.jugador.nivel}! Aliento al máximo.`) : null,
        subidas.length ? h('div.suave', subidas.join(' · ')) : null,
        res.reliquia ? [h('small.suave', 'Reliquia encontrada:'), filaReliquia(res.reliquia)] : null,
        res.rito ? h('div.rito-aviso', '🕯 Uno de los Ecos vencidos no se desvanece… quiere hablar contigo.') : null,
      ),
      h('button.btn.grande', { onclick: () => { cerrar(); fin(); } }, 'Continuar'),
    ), { cerrable: false });
  });
}

export function mostrarResumen(r: ResumenCampana, retirada = false): Promise<void> {
  return new Promise((fin) => {
    const cap = capitulo(r.capitulo);
    let cerrar = () => {};
    const est: Estado = E();
    const ESTR = ['Derrota al jefe', 'Nadie cae', `${limiteMovs(cap)} movimientos o menos`];
    cerrar = modal(h('div.resultado',
      h('h2', { class: r.victoria ? 'dorado' : '' }, r.victoria ? `${cap.nombre}: superado` : retirada ? 'Retirada' : 'Tu banda ha caído'),
      h('div.estrellas-fin', r.estrellas.map((e, i) => h('div', { class: [e && 'hecha', r.nuevas[i] && 'nueva'].filter(Boolean).join(' ') }, h('span', e ? '★' : '☆'), h('small', ESTR[i])))),
      h('div.resumen',
        h('div', `Movimientos: ${r.movs} · Ceniza ganada: ${fmt(r.botin.ceniza)} · Reliquias: ${r.botin.reliquias}`),
        r.ambar ? h('div.dorado', `⬣ +${r.ambar} Ámbar${r.primeraVez && cap.num < CAPITULOS.length ? ' y un Sello de Sangre' : ''}`) : null,
        r.desbloqueos.length ? h('div.dorado', `🏛 Nuevo en la ciudad: ${r.desbloqueos.join(', ')}`) : null,
        r.primeraVez && cap.num < CAPITULOS.length ? h('div', `Se abre el capítulo ${cap.num + 1}: ${CAPITULOS[cap.num].nombre}`) : null,
        r.primeraVez && cap.num === CAPITULOS.length ? h('div.dorado', '¡Has recompuesto el Alba! El Eclipse y los Duelos te esperan.') : null,
        !r.victoria ? h('div.suave', 'Mejora tu banda en la ciudad y vuelve a intentarlo.') : null,
        h('small.suave', `Edificios disponibles: ${EDIFICIOS.filter((d) => !d.desbloqueo || est.capitulos[d.desbloqueo]?.superado).length}/${EDIFICIOS.length}`),
      ),
      h('button.btn.grande', { onclick: () => { cerrar(); fin(); } }, 'Continuar'),
    ), { cerrable: false });
  });
}
