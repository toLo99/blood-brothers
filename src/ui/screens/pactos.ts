import { ECOS, ITEMS, PACTOS, PITY_L, RAREZAS } from '../../core/data';
import { invocar, puedePagar } from '../../core/gacha';
import { comprar } from '../../core/meta';
import { Rng, semillaAleatoria } from '../../core/rng';
import { plantilla } from '../../core/stats';
import type { Eco, ItemId, Rareza } from '../../core/types';
import { app, E } from '../app';
import { titulo } from '../comp';
import { esperar, fmt, h, modal, svg, toast } from '../dom';
import { retratoEco } from '../portrait';
import { sonido } from '../sound';
import { detalleEco } from './banda';

export function pantallaPactos(): HTMLElement {
  const est = E();
  return h('div.pantalla',
    titulo('Pactos', 'Ofrece Ceniza o Ámbar a la Niebla y un Eco responderá.'),
    h('div.pactos', PACTOS.map((p) => {
      const coste = p.coste.ambar ? `⬣ ${p.coste.ambar}` : `◆ ${fmt(p.coste.ceniza!)}`;
      return h('div.pacto', { class: `pacto-${p.id}` },
        h('div.pacto-cab', h('h3', p.nombre), h('span.coste', coste)),
        h('p', p.desc),
        h('div.probs', (Object.keys(p.prob) as Rareza[]).filter((r) => p.prob[r] > 0).map((r) =>
          h('span.chip', { style: `--c:${RAREZAS[r].color}` }, `${RAREZAS[r].nombre} ${(p.prob[r] * 100).toFixed(0)} %`))),
        h('button.btn', { disabled: !puedePagar(est, p), onclick: () => tirar(p.id) }, `Invocar ×${p.tiradas}`),
      );
    })),
    h('p.suave', `Pactos de Sangre desde el último Legendario: ${est.pity}/${PITY_L}. Las probabilidades son públicas y se aplican tal cual.`),
    h('button.btn.sec', { onclick: () => app.ir('tienda') }, '🛒 Ir a la tienda'),
  );
}

async function tirar(id: string) {
  const est = E();
  const r = invocar(est, id, new Rng(semillaAleatoria()));
  if (typeof r === 'string') return toast(r, 'error');
  app.guardar();
  await revelar(r);
  app.render();
}

async function revelar(ecos: Eco[]) {
  const est = E();
  const rejilla = h('div.revelado', { class: ecos.length > 1 ? 'multi' : '' });
  let cerrar = () => {};
  const btn = h('button.btn', { disabled: true, onclick: () => cerrar() }, 'Continuar');
  cerrar = modal(h('div.invocacion', h('h2', 'La Niebla responde…'), rejilla, btn), { cerrable: false, clase: 'oscuro' });
  const mejor = ecos.reduce((m, e) => Math.max(m, 'CREL'.indexOf(plantilla(e.tid).rareza)), 0);
  sonido(mejor >= 3 ? 'legendario' : 'pacto');
  for (const e of ecos) {
    const p = plantilla(e.tid);
    const nuevo = est.ecos.filter((x) => x.tid === e.tid).length === 1;
    const carta = h('button.carta-rev', { class: `r-${p.rareza}`, onclick: () => detalleEco(e.uid) },
      h('div.dorso', '✦'),
      h('div.cara', svg(retratoEco(e.tid), 'retrato'), h('b', p.nombre), h('small', { style: `color:${RAREZAS[p.rareza].color}` }, RAREZAS[p.rareza].nombre), nuevo ? h('span.nuevo', 'NUEVO') : null),
    );
    rejilla.append(carta);
    await esperar(ecos.length > 1 ? 180 : 500);
    carta.classList.add('girada');
  }
  (btn as HTMLButtonElement).disabled = false;
}

export function pantallaTienda(): HTMLElement {
  const est = E();
  const fila = (id: ItemId) => {
    const it = ITEMS[id];
    return h('div.item',
      h('div', h('b', it.nombre, h('small.suave', ` · tienes ${est.items[id] ?? 0}`)), h('p', it.desc)),
      h('div.col',
        it.precioCeniza ? h('button.btn.peq', { disabled: est.jugador.ceniza < it.precioCeniza, onclick: () => compra(id, 'ceniza') }, `◆ ${fmt(it.precioCeniza)}`) : null,
        it.precioAmbar ? h('button.btn.peq.oro', { disabled: est.jugador.ambar < it.precioAmbar, onclick: () => compra(id, 'ambar') }, `⬣ ${it.precioAmbar}`) : null,
      ));
  };
  return h('div.pantalla',
    titulo('Tienda del Cerero'),
    h('div.items', (Object.keys(ITEMS) as ItemId[]).map(fila)),
    h('h3', 'Ámbar'),
    h('div.paquetes', [['Puñado', 60, '0,99 €'], ['Saco', 330, '4,99 €'], ['Cofre', 700, '9,99 €'], ['Relicario', 3800, '49,99 €']].map(([n, a, pr]) =>
      h('button.paquete', { onclick: () => modal(h('div', h('h2', 'Próximamente'), h('p', 'Las compras con dinero real llegarán con la versión para Google Play y App Store. En este prototipo el Ámbar se gana jugando: ofrenda diaria, guardianes, Arena, Plaga y subidas de nivel.'))) },
        h('b', String(n)), h('span.dorado', `⬣ ${a}`), h('small', String(pr))))),
  );
}

function compra(id: ItemId, moneda: 'ceniza' | 'ambar') {
  const r = comprar(E(), id, moneda);
  if (r) return toast(r, 'error');
  sonido('click');
  toast(`Compras: ${ITEMS[id].nombre}`, 'ok');
  app.hecho();
}

export const TOTAL_ECOS = ECOS.length;
