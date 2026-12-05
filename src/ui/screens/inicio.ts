import { CAPITULOS, CLASES, PACTOS } from '../../core/data';
import { pendiente, recoger } from '../../core/ciudad';
import { eclipseAbierto } from '../../core/meta';
import { capituloDesbloqueado, hpEclipse, nuevoEstado, recogerDiario } from '../../core/state';
import { clase, poderBanda, statsCustodio } from '../../core/stats';
import { app, E } from '../app';
import { bloqueCanto, chipAfinidad, chipOficio, ICONO_RECURSO, tablaStats } from '../comp';
import { dialogo } from '../dialogo';
import { barra, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio } from '../portrait';
import { sonido } from '../sound';

export function pantallaTitulo(): HTMLElement {
  return h('div.portada',
    h('div.niebla'),
    h('div.sol-roto'),
    h('div.portada-contenido',
      h('div.sello', '☀'),
      h('h1.logo', 'Pacto', h('span', 'de'), 'Ceniza'),
      h('div.logo-iii', 'III'),
      h('div.subtitulo-logo', 'El Alba Rota'),
      h('p.lema', 'El sol volvió, pero volvió roto. Alguien está cosechando la luz.'),
      app.est
        ? h('div.col',
          h('button.btn.grande', { onclick: () => app.ir('inicio') }, `Continuar (${app.est.jugador.nombre}, Nv ${app.est.jugador.nivel})`),
          h('button.btn.sec', { onclick: () => app.ir('ajustes') }, 'Ajustes'))
        : h('button.btn.grande', { onclick: crearPartida }, 'Nueva partida'),
      h('small.version', 'v0.3 · III · prototipo jugable'),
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
          h('b', c.nombre), h('div.chips', chipAfinidad(c.afinidad), chipOficio(c.oficio)),
          h('p', c.desc),
          c.id === elegida ? [tablaStats(st), bloqueCanto(c.canto), bloqueCanto(c.himno, 'Himno')] : null,
        ));
    }));
  };
  pintar();
  const cerrar = modal(h('div.crear',
    h('h2', 'Elige a tu Custodio'),
    h('p.suave', 'Tu Custodio lucha junto a tres Ecos y es el único que puede entonar un Himno cuando la Brasa llega a 10.'),
    nombre, lista,
    h('button.btn.grande', {
      onclick: async () => {
        const n = nombre.value.trim() || 'Custodio';
        app.est = nuevoEstado(n, elegida);
        app.est.historiaVista.push('prologo');
        app.guardar();
        cerrar();
        app.ir('inicio');
        await dialogo(PROLOGO, 'Prólogo');
        app.render();
      },
    }, 'Sellar el pacto'),
  ));
}

export const PROLOGO = [
  { quien: 'Aurel', texto: 'Hace un año rompimos la Noche Larga. La última campana de Vela Gris volvió a sonar y, por fin, amaneció.' },
  { quien: 'Aurel', texto: 'Pero el sol que salió no estaba entero. Mira el cielo: está agrietado. Cada día alumbra un poco menos.' },
  { quien: 'Aurel', texto: 'Ahora la ciudad es nuestra para reconstruirla. Mercado, fundición, biblioteca… levántala y te dará con qué luchar.' },
  { quien: 'Tú', texto: '¿Y los Ecos?' },
  { quien: 'Aurel', texto: 'Ya no basta con ofrecerles una vela. Tendrás que hablar con ellos: cada uno quiere oír algo distinto.' },
  { quien: 'Aurel', texto: 'Y en combate tendrás que ordenarlos tú. Encadena voces que se entiendan y el Coro hará temblar a la Niebla.' },
];

export function pantallaInicio(): HTMLElement {
  const est = E();
  const c = clase(est.jugador.clase);
  const siguiente = CAPITULOS.find((cp) => capituloDesbloqueado(est, cp.id) && !est.capitulos[cp.id].superado);
  const pend = pendiente(est);
  const hayPend = Object.values(pend).some((v) => v > 0);
  const totalEstrellas = CAPITULOS.reduce((a, cp) => a + est.capitulos[cp.id].estrellas.filter(Boolean).length, 0);
  return h('div.pantalla.inicio',
    h('div.heroe',
      svg(retratoCustodio(c.id), 'retrato grande'),
      h('div',
        h('h2', est.jugador.nombre), h('div.suave', c.nombre),
        h('div', 'Poder de la banda: ', h('b.dorado', fmt(poderBanda(est)))),
        h('div.suave', `Capítulos: ${CAPITULOS.filter((cp) => est.capitulos[cp.id].superado).length}/${CAPITULOS.length} · ★ ${totalEstrellas}/${CAPITULOS.length * 3} · Ecos: ${est.ecos.length}`),
      ),
    ),
    !est.diario.recogido ? h('button.tarjeta.destacada', {
      onclick: () => { const p = recogerDiario(est); if (p) { sonido('pacto'); toast(`+${fmt(p.ceniza)} Ceniza, +${p.ambar} Ámbar y 1 Vela de Sebo`, 'ok'); app.hecho(); } },
    }, h('b', '🎁 Ofrenda diaria'), h('span', 'Recoge tu recompensa de hoy')) : null,
    est.campana
      ? h('button.tarjeta.principal', { onclick: () => app.ir('mapa') }, h('b', '⚑ Continuar la campaña'), h('span', CAPITULOS.find((x) => x.id === est.campana!.cap)?.nombre))
      : h('button.tarjeta.principal', { onclick: () => app.ir('campana') }, h('b', '⚑ Campaña'),
        h('span', siguiente ? `Capítulo ${siguiente.num}: ${siguiente.nombre}` : 'Has recompuesto el Alba. Consigue todas las estrellas.')),
    hayPend ? h('button.tarjeta', { onclick: () => { const r = recoger(est); sonido('pacto'); toast(Object.entries(r).filter(([, v]) => v).map(([k, v]) => `${ICONO_RECURSO[k as keyof typeof r]} +${fmt(v)}`).join('  '), 'ok'); app.hecho(); } },
      h('b', '🏛 La ciudad ha producido'), h('span', Object.entries(pend).filter(([, v]) => v).map(([k, v]) => `${ICONO_RECURSO[k as keyof typeof pend]} ${fmt(v)}`).join('  '))) : null,
    h('div.rejilla2',
      h('button.tarjeta', { onclick: () => app.ir('pactos') }, h('b', '✧ Pactos'), h('small', est.diario.pactoGratis ? '¡Pacto gratis disponible!' : `${PACTOS.length} altares`)),
      h('button.tarjeta', { onclick: () => app.ir('duelos') }, h('b', '⚔ Duelos'), h('small', `${est.diario.tickets} hoy · ${est.duelos.puntos} pts`)),
      h('button.tarjeta', { onclick: () => app.ir('eclipse'), disabled: !eclipseAbierto(est) },
        h('b', '◐ Eclipse'), eclipseAbierto(est) ? [h('small', `Ciclo ${est.eclipse.ciclo}`), barra(est.eclipse.hpRestante, hpEclipse(est.eclipse.ciclo), 'hp')] : h('small', 'Supera el capítulo 1')),
      h('button.tarjeta', { onclick: () => app.ir('ciudad') }, h('b', '🏛 Ciudad'), h('small', 'Edificios, investigación y forja')),
    ),
    h('div.consejo', h('b', 'Consejo: '), consejo()),
  );
}

const CONSEJOS = [
  'El Coro sube cuando una afinidad resuena con la anterior: Llama→Raíz→Marea→Llama, y Sombra con Alba. ¡Y se mantiene entre rondas!',
  'Oficios: la Campana rompe Cadenas, la Cadena ata a la Vela y la Vela funde la Campana. Golpear con ventaja hace un 30 % más.',
  'Si un jefe está CARGANDO, átalo con un canto de cadenas o defiéndete: su golpe es un 60 % más fuerte.',
  'Entrar tú en el nodo de un Heraldo te da la iniciativa (+3 de Brasa). Si te alcanza él, te embosca.',
  'El Faro ilumina el mapa y deja ciegos a los Heraldos durante tres pasos.',
  'En el Rito, piensa en el temperamento del Eco: al colérico le gusta la franqueza y al vanidoso, los halagos.',
  'Las reliquias de tipo Sello pueden dar Brasa inicial a toda la banda.',
  'Al ganar la primera estrella, un Eco elige senda: el Alba refuerza curas y escudos y la Ceniza, el daño.',
  'La Lonja de la tienda cambia Ceniza sobrante por Hierro, Cera o Saber.',
];
function consejo() { return CONSEJOS[Math.floor(Date.now() / 60000) % CONSEJOS.length]; }
