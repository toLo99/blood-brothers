import { ECOS, ITEMS, RAREZAS } from '../../core/data';
import { atacarPlaga, clasificacion, COSTE_PLAGA, HITOS_PLAGA, luchaArena, nivelPlaga, rivales } from '../../core/meta';
import { Rng, semillaAleatoria } from '../../core/rng';
import { exportar, hpPlaga, importar } from '../../core/state';
import { plantilla, poderBanda } from '../../core/stats';
import { app, E } from '../app';
import { reproducirCombate } from '../battleView';
import { chipAfinidad, chipRareza, titulo } from '../comp';
import { barra, confirmar, fmt, h, modal, svg, toast } from '../dom';
import { retratoEco } from '../portrait';

export function pantallaMas(): HTMLElement {
  const op = (p: Parameters<typeof app.ir>[0], ico: string, t: string, d: string) =>
    h('button.tarjeta', { onclick: () => app.ir(p) }, h('b', `${ico} ${t}`), h('small', d));
  return h('div.pantalla',
    titulo('Más'),
    h('div.rejilla2',
      op('arena', '⚔', 'Arena', 'Reta a otros Custodios'),
      op('plaga', '☣', 'La Plaga Gris', 'Jefe de vida compartida'),
      op('tienda', '🛒', 'Tienda', 'Velas, cristales y elixires'),
      op('bestiario', '📖', 'Bestiario', 'Todos los Ecos conocidos'),
      op('ajustes', '⚙', 'Ajustes', 'Sonido, guardado y partida'),
    ),
  );
}

// ---------------- Arena ----------------
export function pantallaArena(): HTMLElement {
  const est = E();
  const rv = rivales(est);
  const tabla = clasificacion(est);
  const etiquetas = ['Asequible', 'Igualado', 'Arriesgado'];
  return h('div.pantalla',
    titulo('Arena de Vela Gris', `Desafíos hoy: ${est.diario.tickets}/5 · ${est.arena.puntos} puntos · ${est.arena.victorias}V ${est.arena.derrotas}D`),
    h('p.suave', `Tu poder: ${fmt(poderBanda(est))}. Las bandas rivales luchan con cuatro Ecos a la vez.`),
    h('div.rivales', rv.map((r, i) => h('div.rival',
      h('div.rival-ecos', r.banda.slice(0, 4).map((c) => svg(retratoEco(c.tid!), 'retrato mini'))),
      h('div', h('b', r.nombre), h('div.suave', `${etiquetas[i]} · poder ${fmt(r.poder)}`)),
      h('button.btn.peq', {
        disabled: est.diario.tickets <= 0,
        onclick: async () => {
          const res = luchaArena(est, r, new Rng(semillaAleatoria()));
          if (typeof res === 'string') return toast(res, 'error');
          app.guardar();
          await reproducirCombate(res.aliados, res.enemigos, res.res, {
            titulo: `Arena · ${r.nombre}`, activosEnemigos: 4,
            resumen: h('div.resumen', h('div', `${res.puntos >= 0 ? '+' : ''}${res.puntos} puntos`),
              res.ceniza ? h('div', `◆ +${fmt(res.ceniza)} Ceniza`) : null, res.ambar ? h('div.dorado', `⬣ +${res.ambar} Ámbar`) : null),
          });
          app.render();
        },
      }, 'Retar'),
    ))),
    h('h3', 'Clasificación'),
    h('ol.clasificacion', tabla.slice(0, 15).map((f) => h('li', { class: f.yo ? 'yo' : '' }, h('span', f.nombre), h('b', fmt(f.puntos))))),
    h('small.suave', 'Prototipo: los rivales los genera el juego. La Arena online llegará con el servidor.'),
  );
}

// ---------------- Plaga ----------------
export function pantallaPlaga(): HTMLElement {
  const est = E();
  const pl = est.plaga;
  const max = hpPlaga(pl.ciclo);
  return h('div.pantalla.plaga',
    titulo('La Plaga Gris', `Ciclo ${pl.ciclo} · Nivel ${nivelPlaga(pl.ciclo)}`),
    h('div.plaga-jefe', svg(retratoEco('plaga', { jefe: true }), 'retrato grande'),
      h('div',
        h('p', 'Un enjambre de olvidos que no muere en un solo asalto. Cada ataque dura 6 rondas y el daño se acumula.'),
        barra(pl.hpRestante, max, 'hp grande'),
        h('div', `${fmt(pl.hpRestante)} / ${fmt(max)}`),
        h('div.suave', `Daño total infligido: ${fmt(pl.danioTotal)}`),
      )),
    h('div.hitos', HITOS_PLAGA.map((hh, i) => h('div.hito-plaga', { class: pl.recompensas.includes(i) ? 'hecho' : '' },
      h('b', `${hh * 100} %`), h('small', `⬣ ${10 + i * 10}${i === 1 ? ' + Cristal de Filo' : i === 3 ? ' + Vela de Plata' : ''}`)))),
    h('button.btn.grande', {
      onclick: async () => {
        const r = atacarPlaga(est, new Rng(semillaAleatoria()));
        if (typeof r === 'string') return toast(r, 'error');
        app.guardar();
        await reproducirCombate(r.aliados, r.enemigos, r.res, {
          titulo: 'La Plaga Gris', activosEnemigos: 1, estiloFin: r.danio > 0 ? 'victoria' : 'derrota',
          textoVictoria: '¡La Plaga se disipa!', textoDerrota: r.derrotada ? '¡La Plaga se disipa!' : 'Asalto terminado',
          resumen: h('div.resumen', h('div', `Daño: ${fmt(r.danio)}`),
            ...r.hitos.map((x) => h('div.dorado', `Hito ${x.hito * 100} %: ⬣ +${x.ambar}${x.item ? ` y ${ITEMS[x.item].nombre}` : ''}`)),
            r.derrotada ? h('div.dorado', 'Una Plaga más fuerte se acerca…') : null),
        });
        app.render();
      },
    }, `Atacar (−${COSTE_PLAGA} ✦)`),
  );
}

// ---------------- Bestiario ----------------
export function pantallaBestiario(): HTMLElement {
  const est = E();
  return h('div.pantalla',
    titulo('Bestiario', `${est.vistos.length}/${ECOS.length} Ecos conocidos`),
    h('div.rejilla-cartas', ECOS.map((p) => {
      const visto = est.vistos.includes(p.id);
      return h('button.carta', { class: `r-${p.rareza} ${visto ? '' : 'desconocido'}`, onclick: () => visto && fichaBestiario(p.id) },
        svg(retratoEco(p.id, { silueta: !visto }), 'retrato'),
        h('div.carta-nombre', visto ? p.nombre : '???'));
    })),
  );
}

function fichaBestiario(tid: string) {
  const p = plantilla(tid);
  modal(h('div.ficha',
    h('div.ficha-cab', svg(retratoEco(tid), 'retrato grande'),
      h('div', h('h2', p.nombre), h('div.epiteto', `«${p.epiteto}»`), h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), h('span.chip', p.estirpe)),
        h('small', `Nivel máximo ${RAREZAS[p.rareza].nivelMax} (+10 por estrella)`))),
    h('p.lore', p.lore)));
}

// ---------------- Ajustes ----------------
export function pantallaAjustes(): HTMLElement {
  const est = app.est;
  return h('div.pantalla',
    titulo('Ajustes'),
    est ? h('div.col',
      h('label.ajuste', h('span', 'Sonido'), h('input', { type: 'checkbox', checked: est.ajustes.sonido, onchange: (e: Event) => { est.ajustes.sonido = (e.target as HTMLInputElement).checked; app.hecho(); } })),
      h('label.ajuste', h('span', 'Velocidad de combate'),
        h('select', { onchange: (e: Event) => { est.ajustes.velocidad = Number((e.target as HTMLSelectElement).value) as 1 | 2 | 4; app.hecho(); } },
          [1, 2, 4].map((v) => h('option', { value: v, selected: est.ajustes.velocidad === v }, `×${v}`)))),
      h('h3', 'Copia de seguridad'),
      h('p.suave', 'La partida se guarda sola en este dispositivo. Para pasarla a otro, copia el código y pégalo allí.'),
      h('div.fila-botones',
        h('button.btn.sec', { onclick: () => {
          const codigo = exportar(est);
          const ta = h('textarea', { readOnly: true, rows: 6 }, codigo) as HTMLTextAreaElement;
          modal(h('div', h('h2', 'Código de partida'), ta, h('button.btn', { onclick: () => { ta.select(); void navigator.clipboard?.writeText(codigo); toast('Copiado', 'ok'); } }, 'Copiar')));
        } }, 'Exportar'),
        h('button.btn.sec', { onclick: importarPartida }, 'Importar'),
      ),
      h('h3', 'Estadísticas'),
      h('div.suave', `Combates: ${est.stats.combates} · Victorias: ${est.stats.victorias} · Pactos: ${est.stats.invocaciones} · Capturas: ${est.stats.capturas}`),
      h('h3', 'Zona de peligro'),
      h('button.btn.peligro', { onclick: async () => { if (await confirmar('Se borrará tu partida para siempre. ¿Continuar?', 'Borrar')) app.borrarPartida(); } }, 'Borrar partida'),
    ) : h('button.btn.sec', { onclick: importarPartida }, 'Importar partida'),
    h('h3', 'Acerca de'),
    h('p.suave', 'Pacto de Ceniza · prototipo v0.1. Juego original: mundo, personajes, textos y arte creados para este proyecto.'),
    !est ? h('button.btn', { onclick: () => app.ir('titulo') }, 'Volver') : null,
  );
}

function importarPartida() {
  const ta = h('textarea', { rows: 6, placeholder: 'Pega aquí el código' }) as HTMLTextAreaElement;
  const cerrar = modal(h('div', h('h2', 'Importar partida'), ta, h('button.btn', {
    onclick: async () => {
      const est = importar(ta.value);
      if (!est) return toast('Código no válido.', 'error');
      if (app.est && !(await confirmar('Esto reemplazará tu partida actual. ¿Seguro?', 'Reemplazar'))) return;
      app.est = est; app.guardar(); cerrar(); toast('Partida importada', 'ok'); app.ir('inicio');
    },
  }, 'Importar')));
}
