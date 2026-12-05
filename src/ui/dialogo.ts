import type { LineaDialogo } from '../core/types';
import { E } from './app';
import { h, svg } from './dom';
import { retratoCustodio, retratoEco } from './portrait';

/** Escena de diálogo a pantalla completa. Toca para avanzar. */
export function dialogo(lineas: LineaDialogo[], titulo?: string): Promise<void> {
  return new Promise((resolver) => {
    let i = 0;
    const est = E();
    const caja = h('div.dialogo-caja');
    const fondo = h('div.dialogo', { role: 'dialog' },
      titulo ? h('div.dialogo-titulo', titulo) : null,
      caja,
      h('button.dialogo-saltar', { onclick: (ev: Event) => { ev.stopPropagation(); fin(); } }, 'Saltar ›'),
    );
    const fin = () => { fondo.remove(); resolver(); };
    const pintar = () => {
      const l = lineas[i];
      const esJugador = l.quien === 'Tú';
      const retrato = esJugador ? retratoCustodio(est.jugador.clase) : retratoEco('campanera');
      caja.replaceChildren(
        h('div.dialogo-linea', { class: esJugador ? 'jugador' : '' },
          svg(retrato, 'retrato'),
          h('div.dialogo-texto', h('b', esJugador ? est.jugador.nombre : l.quien), h('p', l.texto)),
        ),
        h('small.dialogo-pie', `${i + 1}/${lineas.length} · toca para seguir`),
      );
    };
    fondo.addEventListener('click', () => { i++; if (i >= lineas.length) fin(); else pintar(); });
    pintar();
    document.body.append(fondo);
  });
}
