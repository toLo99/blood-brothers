import { AFINIDADES, ITEMS, RAREZAS, ZONAS } from '../../core/data';
import { abandonar, avanzar, costePaso, iniciarExpedicion, probCaptura, resolverCautivo, usarTonico, zona, zonaDesbloqueada, type ResultadoPaso } from '../../core/expedition';
import { bandaJugador } from '../../core/party';
import { plantilla } from '../../core/stats';
import { app, E } from '../app';
import { reproducirCombate } from '../battleView';
import { chipAfinidad, chipRareza, titulo } from '../comp';
import { barra, confirmar, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio, retratoEco } from '../portrait';
import { sonido } from '../sound';

export function pantallaZonas(): HTMLElement {
  const est = E();
  return h('div.pantalla',
    titulo('Explorar', 'Cada paso cuesta Aliento. Al final de cada zona aguarda un guardián.'),
    est.expedicion ? h('button.tarjeta.principal', { onclick: () => app.ir('expedicion') }, h('b', '⚑ Continuar expedición'), h('span', zona(est.expedicion.zona).nombre)) : null,
    h('div.zonas', ZONAS.map((z, i) => {
      const abierta = zonaDesbloqueada(est, z.id);
      const hecha = est.zonasSuperadas.includes(z.id);
      return h('button.zona', {
        class: [!abierta && 'bloqueada', hecha && 'hecha'].filter(Boolean).join(' '),
        style: `--c:${AFINIDADES[z.afinidad].color}`,
        onclick: () => {
          if (!abierta) return toast('Libera antes la zona anterior.', 'error');
          if (est.expedicion && est.expedicion.zona !== z.id) return toast('Termina o abandona antes tu expedición actual.', 'error');
          if (!est.expedicion) { const err = iniciarExpedicion(est, z.id); if (err) return toast(err, 'error'); app.guardar(); }
          app.ir('expedicion');
        },
      },
        h('div.zona-num', String(i + 1)),
        h('div.zona-txt', h('b', z.nombre), h('small', abierta ? z.desc : '???'),
          h('div.chips', chipAfinidad(z.afinidad), h('span.chip', `Nv ${z.nivelEnemigo}+`), h('span.chip', `${z.pasos} pasos`))),
        h('div.zona-estado', hecha ? '✔' : abierta ? '›' : '🔒'),
      );
    })),
  );
}

const PISTAS: Record<string, [string, string]> = {
  '?': ['❔', 'Desconocido'], combate: ['⚔', 'Presencia hostil'], cofre: ['▣', 'Un cofre'], descanso: ['✚', 'Refugio'], jefe: ['☠', 'Guardián'],
};

export function pantallaExpedicion(): HTMLElement {
  const est = E();
  const ex = est.expedicion;
  if (!ex) { setTimeout(() => app.ir('zonas')); return h('div'); }
  const z = zona(ex.zona);
  const banda = bandaJugador(est, ex.hp);
  const coste = costePaso(est);

  const puertas = ex.cautivo ? panelCautivo() : h('div.puertas', ex.opciones.map((p, i) =>
    h('button.puerta', { class: p.pista === 'jefe' ? 'jefe' : '', onclick: () => paso(i) },
      h('span.puerta-ico', PISTAS[p.pista][0]), h('span', PISTAS[p.pista][1]), h('small', `−${coste} ✦`))));

  return h('div.pantalla.expedicion', { style: `--c:${AFINIDADES[z.afinidad].color}` },
    h('div.exp-cab', h('h2', z.nombre), h('small', `Paso ${ex.paso + 1} de ${z.pasos}`)),
    h('div.camino', Array.from({ length: z.pasos }, (_, i) =>
      h('span.hito', { class: i < ex.paso ? 'hecho' : i === ex.paso ? 'actual' : i === z.pasos - 1 ? 'jefe' : '' }))),
    h('div.banda-mini', banda.slice(0, 7).map((c) => h('div.mini', { class: c.hp <= 0 ? 'caido' : '' },
      svg(c.clase ? retratoCustodio(c.clase) : retratoEco(c.tid!), 'retrato'),
      barra(c.hp, c.hpMax, 'hp')))),
    h('p.narracion', ex.cautivo ? '' : '¿Qué camino tomas?'),
    puertas,
    h('div.botin', `Botín: ${fmt(ex.botin.ceniza)} Ceniza · ${ex.botin.xp} XP · ${ex.botin.ecos.length} Ecos`),
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => { const e = usarTonico(est); if (e) return toast(e, 'error'); toast('La banda recupera toda su vida.', 'ok'); app.hecho(); } }, `Tónico (${est.items.tonico ?? 0})`),
      h('button.btn.sec.peligro', { onclick: async () => { if (await confirmar('¿Abandonar la expedición? Conservas el botín ya conseguido.', 'Abandonar')) { abandonar(est); app.guardar(); app.ir('zonas'); } } }, 'Abandonar'),
    ),
  );
}

async function paso(i: number) {
  const est = E();
  const r = avanzar(est, i);
  if (typeof r === 'string') {
    toast(r, 'error');
    if (r.includes('Aliento')) ofrecerElixir();
    return;
  }
  sonido('paso');
  app.guardar();
  await mostrarResultado(r);
  app.render();
}

function ofrecerElixir() {
  const est = E();
  if ((est.items.elixir_aliento ?? 0) <= 0) return;
  void confirmar(`¿Usar un Elixir de Aliento? (tienes ${est.items.elixir_aliento})`, 'Usar').then((si) => {
    if (!si) return;
    est.items.elixir_aliento!--;
    est.jugador.aliento = Math.max(est.jugador.aliento, 20 + Math.floor(est.jugador.nivel / 2) * 2);
    app.hecho();
  });
}

function resumenBotin(r: ResultadoPaso): HTMLElement {
  return h('div.resumen',
    r.texto ? h('p', r.texto) : null,
    r.ceniza ? h('div', `◆ +${fmt(r.ceniza)} Ceniza`) : null,
    r.ambar ? h('div.dorado', `⬣ +${r.ambar} Ámbar`) : null,
    r.item ? h('div', `▣ ${ITEMS[r.item].nombre}`) : null,
    r.nivelesJugador ? h('div.dorado', `¡Subes a nivel ${E().jugador.nivel}! Aliento restaurado.`) : null,
  );
}

async function mostrarResultado(r: ResultadoPaso) {
  if (r.combate) {
    await reproducirCombate(r.combate.aliados, r.combate.enemigos, r.combate.res, {
      titulo: r.evento === 'jefe' ? 'Guardián' : 'Combate',
      resumen: resumenBotin(r),
      textoVictoria: r.zonaSuperada ? 'Zona liberada' : 'Victoria',
    });
    if (r.zonaSuperada || r.derrota) app.ir(r.zonaSuperada ? 'zonas' : 'inicio');
    return;
  }
  if (r.cautivo) return; // se muestra el panel de cautivo
  await new Promise<void>((ok) => {
    const c = modal(h('div.evento',
      h('div.evento-ico', ({ ceniza: '◆', cofre: '▣', descanso: '✚', trampa: '⚠', nada: '…' } as Record<string, string>)[r.evento] ?? '✦'),
      resumenBotin(r),
      h('button.btn', { onclick: () => { c(); ok(); } }, 'Seguir'),
    ), { cerrable: false });
  });
}

function panelCautivo(): HTMLElement {
  const est = E();
  const c = est.expedicion!.cautivo!;
  const p = plantilla(c.tid);
  const visto = est.vistos.includes(c.tid);
  const intentar = (vela: 'vela_sebo' | 'vela_plata' | null) => {
    const r = resolverCautivo(est, vela);
    if (typeof r === 'string') return toast(r, 'error');
    if (r) { sonido(p.rareza === 'L' ? 'legendario' : 'pacto'); toast(`¡${p.nombre} sella un pacto contigo!${visto ? '' : ' (nuevo)'}`, 'ok'); }
    else toast(vela ? `${p.nombre} rechaza la vela y se desvanece.` : `Dejas que ${p.nombre} se pierda en la Niebla.`, 'info');
    app.hecho();
  };
  return h('div.cautivo',
    svg(retratoEco(c.tid), 'retrato grande'),
    h('div',
      h('h3', p.nombre, visto ? null : h('span.nuevo', 'NUEVO')),
      h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), h('span.chip', `Nv ${c.nivel}`)),
      h('p.suave', 'Te mira desde el suelo. Ofrécele una vela para sellar un pacto.'),
      h('div.col',
        h('button.btn', { disabled: !(est.items.vela_sebo ?? 0), onclick: () => intentar('vela_sebo') },
          `Vela de Sebo (${est.items.vela_sebo ?? 0}) · ${Math.round(probCaptura(c.tid, 'vela_sebo') * 100)} %`),
        h('button.btn.oro', { disabled: !(est.items.vela_plata ?? 0), onclick: () => intentar('vela_plata') },
          `Vela de Plata (${est.items.vela_plata ?? 0}) · 100 %`),
        h('button.btn.sec', { onclick: () => intentar(null) }, 'Dejarlo ir'),
      ),
      h('small', { style: `color:${RAREZAS[p.rareza].color}` }, `Rareza ${RAREZAS[p.rareza].nombre}: cuanto más rara, más difícil.`),
    ),
  );
}
