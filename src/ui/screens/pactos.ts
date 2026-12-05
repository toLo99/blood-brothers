import { ITEMS, PACTOS, PITY_L, RAREZAS } from '../../core/data';
import { destacadoSemana, pactar, puedePactar, type ResultadoPacto } from '../../core/coleccion';
import { cambiar, comprar, LONJA, TIENDA, usarElixir } from '../../core/meta';
import { Rng, semillaAleatoria } from '../../core/rng';
import { plantilla } from '../../core/stats';
import type { ItemId, Rareza } from '../../core/types';
import { app, E } from '../app';
import { ICONO_RECURSO, NOMBRE_RECURSO, titulo, volver } from '../comp';
import { esperar, fmt, h, modal, svg, toast } from '../dom';
import { retratoEco } from '../portrait';
import { sonido } from '../sound';
import { detalleEco } from './banda';

export function pantallaPactos(): HTMLElement {
  const est = E();
  const dest = plantilla(destacadoSemana());
  return h('div.pantalla',
    titulo('Pactos', 'Ofrece Ceniza o Ámbar a la Niebla y un Eco responderá.'),
    h('div.destacado',
      svg(retratoEco(dest.id), 'retrato'),
      h('div', h('small.suave', 'Eclipse de esta semana'), h('b', dest.nombre), h('div.epiteto', `«${dest.epiteto}»`),
        h('small', 'En el Pacto del Eclipse, la mitad de los Legendarios serán este Eco.')),
    ),
    h('div.pactos', PACTOS.map((p) => {
      const c = p.coste.gratis ? 'Gratis' : p.coste.ambar ? `⬣ ${p.coste.ambar}` : `◆ ${fmt(p.coste.ceniza!)}`;
      const err = puedePactar(est, p);
      return h('div.pacto', { class: `pacto-${p.id}` },
        h('div.pacto-cab', h('h3', p.nombre), h('span.coste', c)),
        h('p', p.desc),
        h('div.chips', (Object.keys(p.prob) as Rareza[]).filter((r) => p.prob[r] > 0).map((r) =>
          h('span.chip', { style: `--c:${RAREZAS[r].color}` }, `${RAREZAS[r].nombre} ${(p.prob[r] * 100).toFixed(0)} %`))),
        h('button.btn', { disabled: !!err, title: err ?? '', onclick: () => void tirar(p.id) },
          p.coste.gratis && !est.diario.pactoGratis ? 'Vuelve mañana' : `Pactar ×${p.tiradas}`),
      );
    })),
    h('p.suave', `Pactos de Sangre y Eclipse desde el último Legendario: ${est.pity}/${PITY_L}. Las probabilidades son públicas y se aplican tal cual.`),
    h('button.btn.sec', { onclick: () => app.ir('tienda') }, '🛒 Ir a la tienda'),
  );
}

async function tirar(id: string) {
  const est = E();
  const r = pactar(est, id, new Rng(semillaAleatoria()));
  if (typeof r === 'string') { toast(r, 'error'); return; }
  app.guardar();
  await revelar(r);
  app.render();
}

async function revelar(r: ResultadoPacto) {
  const rejilla = h('div.revelado', { class: r.ecos.length > 1 ? 'multi' : '' });
  let cerrar = () => {};
  const btn = h('button.btn', { disabled: true, onclick: () => cerrar() }, 'Continuar');
  cerrar = modal(h('div.invocacion', h('h2', 'La Niebla responde…'), rejilla, btn), { cerrable: false, clase: 'oscuro' });
  const mejor = r.ecos.reduce((m, e) => Math.max(m, 'CREL'.indexOf(plantilla(e.tid).rareza)), 0);
  sonido(mejor >= 3 ? 'legendario' : 'pacto');
  r.ecos.forEach((e, i) => {
    const p = plantilla(e.tid);
    const carta = h('button.carta-rev', { class: `r-${p.rareza}`, onclick: () => detalleEco(e.uid) },
      h('div.dorso', '✦'),
      h('div.cara', svg(retratoEco(e.tid), 'retrato'), h('b', p.nombre), h('small', { style: `color:${RAREZAS[p.rareza].color}` }, RAREZAS[p.rareza].nombre), r.nuevos[i] ? h('span.nuevo', 'NUEVO') : null),
    );
    rejilla.append(carta);
  });
  for (const carta of Array.from(rejilla.children)) {
    await esperar(r.ecos.length > 1 ? 180 : 500);
    carta.classList.add('girada');
  }
  (btn as HTMLButtonElement).disabled = false;
}

export function pantallaTienda(): HTMLElement {
  const est = E();
  const fila = (id: ItemId) => {
    const it = ITEMS[id];
    const ofertas = TIENDA.filter((a) => a.item === id);
    return h('div.item',
      h('div', h('b', it.nombre, h('small.suave', ` · tienes ${est.items[id] ?? 0}`)), h('p', it.desc)),
      h('div.col',
        ofertas.map((a) => h(a.moneda === 'ambar' ? 'button.btn.peq.oro' : 'button.btn.peq', {
          disabled: a.moneda === 'ambar' ? est.jugador.ambar < a.precio : est.recursos.ceniza < a.precio,
          onclick: () => { const e = comprar(est, a); if (e) { toast(e, 'error'); return; } sonido('click'); toast(`Compras: ${it.nombre}`, 'ok'); app.hecho(); },
        }, `${a.moneda === 'ambar' ? '⬣' : '◆'} ${fmt(a.precio)}`)),
        id === 'elixir_aliento' && (est.items.elixir_aliento ?? 0) > 0
          ? h('button.btn.peq.sec', { onclick: () => { const e = usarElixir(est); if (e) toast(e, 'error'); else { sonido('cura'); toast('Aliento al máximo', 'ok'); app.hecho(); } } }, 'Usar') : null,
      ));
  };
  return h('div.pantalla',
    volver('mas', 'Más'),
    titulo('Tienda del Cerero'),
    h('div.items', (Object.keys(ITEMS) as ItemId[]).map(fila)),
    h('h3', 'Lonja'),
    h('p.suave', 'Cambia la Ceniza que te sobra por materiales escasos.'),
    h('div.items', (Object.keys(LONJA) as (keyof typeof LONJA)[]).map((k) => h('div.item',
      h('div', h('b', `${ICONO_RECURSO[k]} ${NOMBRE_RECURSO[k]}`), h('p', `${LONJA[k]} Ceniza por unidad · tienes ${fmt(est.recursos[k])}`)),
      h('div.col', [10, 100].map((n) => h('button.btn.peq.sec', {
        disabled: est.recursos.ceniza < LONJA[k] * n,
        onclick: () => { const e = cambiar(est, k, n); if (e) toast(e, 'error'); else { sonido('click'); app.hecho(); } },
      }, `+${n} (◆ ${fmt(LONJA[k] * n)})`))),
    ))),
    h('h3', 'Ámbar'),
    h('div.paquetes', [['Puñado', 60, '0,99 €'], ['Saco', 330, '4,99 €'], ['Cofre', 700, '9,99 €'], ['Relicario', 3800, '49,99 €']].map(([n, a, pr]) =>
      h('button.paquete', { onclick: () => modal(h('div', h('h2', 'Próximamente'), h('p', 'Las compras con dinero real llegarán con la versión para Google Play y App Store. En este prototipo el Ámbar se gana jugando: ofrenda diaria, capítulos, estrellas, duelos, Eclipse y subidas de nivel.'))) },
        h('b', String(n)), h('span.dorado', `⬣ ${a}`), h('small', String(pr))))),
  );
}
