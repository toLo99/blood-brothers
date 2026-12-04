import { CLASES, HABILIDADES, ZONAS } from '../../core/data';
import { zonaDesbloqueada } from '../../core/expedition';
import { hpPlaga, nuevoEstado, recogerDiario } from '../../core/state';
import { clase, poderBanda, statsCustodio } from '../../core/stats';
import { app, E } from '../app';
import { chipAfinidad, tablaStats } from '../comp';
import { barra, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio } from '../portrait';
import { sonido } from '../sound';

export function pantallaTitulo(): HTMLElement {
  return h('div.portada',
    h('div.niebla'),
    h('div.portada-contenido',
      h('div.sello', '✦'),
      h('h1.logo', 'Pacto', h('span', 'de'), 'Ceniza'),
      h('p.lema', 'La noche no termina. Los recuerdos tienen hambre.'),
      app.est
        ? h('div.col',
          h('button.btn.grande', { onclick: () => app.ir('inicio') }, `Continuar (${app.est.jugador.nombre}, Nv ${app.est.jugador.nivel})`),
          h('button.btn.sec', { onclick: () => app.ir('ajustes') }, 'Ajustes'))
        : h('button.btn.grande', { onclick: crearPartida }, 'Nueva partida'),
      h('small.version', 'v0.1 · prototipo'),
    ),
  );
}

function crearPartida() {
  let elegida = CLASES[0].id;
  const nombre = h('input', { type: 'text', maxLength: 16, placeholder: 'Tu nombre', value: '' }) as HTMLInputElement;
  const lista = h('div.clases');
  const pintar = () => {
    lista.replaceChildren(...CLASES.map((c) => {
      const st = statsCustodio({ jugador: { clase: c.id, nivel: 1 } } as never);
      return h('button.clase', { class: c.id === elegida ? 'marcada' : '', onclick: () => { elegida = c.id; pintar(); } },
        svg(retratoCustodio(c.id), 'retrato'),
        h('div',
          h('b', c.nombre), chipAfinidad(c.afinidad),
          h('p', c.desc),
          h('small', `Habilidad: ${HABILIDADES[c.habilidad].nombre}`),
          c.id === elegida ? tablaStats(st) : null,
        ));
    }));
  };
  pintar();
  const cerrar = modal(h('div.crear',
    h('h2', 'Elige a tu Custodio'),
    h('p.suave', 'Tu Custodio lucha siempre en primera fila junto a tres Ecos. Crece al subir tu nivel.'),
    nombre, lista,
    h('button.btn.grande', {
      onclick: () => {
        const n = nombre.value.trim() || 'Custodio';
        app.est = nuevoEstado(n, elegida);
        app.guardar();
        cerrar();
        app.ir('inicio');
        introduccion();
      },
    }, 'Sellar el pacto'),
  ));
}

function introduccion() {
  modal(h('div.intro',
    h('h2', 'La Noche Larga'),
    h('p', 'Hace cien años sonó la última campana de Vela Gris y el sol no volvió a salir. Desde entonces la Niebla devora la ciudad, barrio a barrio, y con ella los recuerdos de quienes vivían allí.'),
    h('p', 'Esos recuerdos no mueren: se convierten en Ecos. Algunos están perdidos y otros furiosos. Unos pocos todavía aceptan un pacto.'),
    h('p', 'Eres un Custodio. Entra en la Niebla, vence a los Ecos que te salgan al paso y ofréceles una vela para que se unan a tu banda. Libera los barrios uno a uno hasta llegar al Corazón de la Niebla.'),
    h('p.dorado', 'Empieza por «Explorar» → El Arrabal.'),
  ));
}

export function pantallaInicio(): HTMLElement {
  const est = E();
  const c = clase(est.jugador.clase);
  const siguiente = ZONAS.find((z) => zonaDesbloqueada(est, z.id) && !est.zonasSuperadas.includes(z.id));
  const maxPlaga = hpPlaga(est.plaga.ciclo);
  return h('div.pantalla.inicio',
    h('div.heroe',
      svg(retratoCustodio(c.id), 'retrato grande'),
      h('div',
        h('h2', est.jugador.nombre), h('div.suave', c.nombre),
        h('div', `Poder de la banda: `, h('b.dorado', fmt(poderBanda(est)))),
        h('div.suave', `Zonas liberadas: ${est.zonasSuperadas.length}/${ZONAS.length} · Ecos: ${est.ecos.length}`),
      ),
    ),
    !est.diario.recogido ? h('button.tarjeta.destacada', {
      onclick: () => { const p = recogerDiario(est); if (p) { sonido('pacto'); toast(`+${p.ceniza} Ceniza, +${p.ambar} Ámbar y 1 Vela de Sebo`, 'ok'); app.hecho(); } },
    }, h('b', '🎁 Ofrenda diaria'), h('span', 'Recoge tu recompensa de hoy')) : null,
    est.expedicion
      ? h('button.tarjeta.principal', { onclick: () => app.ir('expedicion') }, h('b', '⚑ Continuar expedición'), h('span', ZONAS.find((z) => z.id === est.expedicion!.zona)?.nombre))
      : h('button.tarjeta.principal', { onclick: () => app.ir('zonas') }, h('b', '⚑ Explorar'),
        h('span', siguiente ? `Siguiente: ${siguiente.nombre}` : '¡Has liberado toda la ciudad! Sigue entrenando.')),
    h('div.rejilla2',
      h('button.tarjeta', { onclick: () => app.ir('plaga') },
        h('b', '☣ La Plaga Gris'), h('small', `Ciclo ${est.plaga.ciclo}`), barra(est.plaga.hpRestante, maxPlaga, 'hp')),
      h('button.tarjeta', { onclick: () => app.ir('arena') },
        h('b', '⚔ Arena'), h('small', `${est.diario.tickets}/5 desafíos · ${est.arena.puntos} pts`)),
      h('button.tarjeta', { onclick: () => app.ir('pactos') }, h('b', '✧ Pactos'), h('small', 'Invoca nuevos Ecos')),
      h('button.tarjeta', { onclick: () => app.ir('ecos') }, h('b', '❖ Forja'), h('small', 'Ofrenda, fusión y templado')),
    ),
    h('div.consejo', h('b', 'Consejo: '), consejo()),
  );
}

const CONSEJOS = [
  'Las afinidades forman un ciclo: Llama vence a Raíz, Raíz a Marea y Marea a Llama. Sombra y Alba se hieren mutuamente.',
  'Los Ecos de reserva entran en combate cuando cae uno de los activos.',
  'Las puertas con «?» pueden esconder cualquier cosa, incluso un cofre trampa.',
  'Ofrecer Ecos de la misma afinidad da un 50 % más de experiencia.',
  'Un Eco a nivel máximo puede fusionarse con un duplicado para ganar una estrella.',
  'Subir de nivel rellena todo tu Aliento.',
  'El primer Eco de cada fila recibe más golpes: pon delante a los más resistentes.',
];
function consejo() { return CONSEJOS[Math.floor(Date.now() / 60000) % CONSEJOS.length]; }
