import { EDIFICIO_MAX, EDIFICIOS, HORAS_ALMACEN, INVESTIGACION, MEJORA_MAX, RAREZAS } from '../../core/data';
import {
  COSTE_VELA, costeForjar, costeInvestigacion, costeMejora, costeMejoraReliquia, desmontar, equipar, fabricarVela, forjar, investigar,
  mejoraMaxima, mejorarEdificio, mejorarReliquia, pendiente, puedeInvestigar, puedeMejorar, recoger, ritmo, tierForja, valorDesmontar,
} from '../../core/ciudad';
import { Rng, semillaAleatoria } from '../../core/rng';
import { ecoPorUid, edificioDesbloqueado, investigado, LIMITE_RELIQUIAS } from '../../core/state';
import { plantilla } from '../../core/stats';
import type { Reliquia, TipoReliquia } from '../../core/types';
import { app, E } from '../app';
import { cartaEco, coste, filaReliquia, ICONO_RECURSO, ICONO_RELIQUIA, NOMBRE_RECURSO, titulo, volver } from '../comp';
import { confirmar, fmt, h, modal, toast } from '../dom';
import { sonido } from '../sound';

export function pantallaCiudad(): HTMLElement {
  const est = E();
  const pend = pendiente(est);
  const hayPend = Object.values(pend).some((v) => v > 0);
  return h('div.pantalla.ciudad',
    titulo('Vela Gris', 'La ciudad renace. Cada edificio trabaja aunque no estés.'),
    h('div.recursos',
      (Object.keys(est.recursos) as (keyof typeof est.recursos)[]).map((k) => h('div.recurso-caja', { title: NOMBRE_RECURSO[k] },
        h('span', ICONO_RECURSO[k]), h('b', fmt(est.recursos[k])), pend[k] ? h('small.mas', `+${fmt(pend[k])}`) : null)),
    ),
    h('button.btn.grande', { disabled: !hayPend, onclick: () => { recoger(est); sonido('pacto'); app.hecho(); } },
      hayPend ? 'Recoger la producción' : `Almacenes vacíos (guardan hasta ${HORAS_ALMACEN} h)`),
    h('div.fila-botones',
      h('button.btn.sec', { onclick: () => app.ir('investigacion') }, '📜 Investigación'),
      h('button.btn.sec', { onclick: () => app.ir('reliquias') }, '🔥 Forja y reliquias'),
    ),
    h('h3', 'Edificios'),
    h('div.edificios', EDIFICIOS.map((d) => {
      const n = est.edificios[d.id] ?? 0;
      const abierto = edificioDesbloqueado(est, d.desbloqueo);
      const err = puedeMejorar(est, d.id);
      return h('div.edificio', { class: abierto ? '' : 'bloqueado' },
        h('div.edificio-ico', d.icono),
        h('div.edificio-txt',
          h('b', d.nombre, h('span.suave', n ? ` · nivel ${n}` : ' · sin construir')),
          h('small', d.desc),
          d.produce && n ? h('small.dorado', `${ICONO_RECURSO[d.produce]} ${fmt(ritmo(est, d.id))}/h`) : null,
          !abierto ? h('small.suave', '🔒 Se desbloquea al avanzar en la campaña') : null,
        ),
        abierto && n < EDIFICIO_MAX ? h('div.col.edificio-accion',
          coste(costeMejora(est, d.id)),
          h('button.btn.peq', { disabled: !!err, title: err ?? '', onclick: () => { const e = mejorarEdificio(est, d.id); if (e) toast(e, 'error'); else { sonido('habilidad'); toast(`${d.nombre} mejorado`, 'ok'); app.hecho(); } } }, n ? 'Mejorar' : 'Construir'),
          err && err !== 'Faltan recursos.' ? h('small.suave', err) : null,
        ) : abierto ? h('small.dorado', 'Máx.') : null,
      );
    })),
    est.edificios.cereria ? h('div.tarjeta',
      h('b', '🕯 Cerería: fabricar Velas de Sebo'),
      h('small', `Tienes ${est.items.vela_sebo ?? 0}. Cada vela da confianza en un Rito.`),
      h('div.fila-botones',
        h('div', coste(COSTE_VELA)),
        h('button.btn.peq', { onclick: () => { const e = fabricarVela(est); if (e) toast(e, 'error'); else { toast('+1 Vela de Sebo', 'ok'); app.hecho(); } } }, 'Fabricar'),
      ),
    ) : null,
  );
}

export function pantallaInvestigacion(): HTMLElement {
  const est = E();
  const ramas = [['guerra', '⚔ Guerra'], ['pacto', '🕯 Pacto'], ['ciudad', '🏛 Ciudad']] as const;
  return h('div.pantalla',
    volver('ciudad', 'Ciudad'),
    titulo('Biblioteca', `Saber: 📜 ${fmt(est.recursos.saber)}. Cada descubrimiento es permanente.`),
    !est.edificios.biblioteca ? h('p.consejo', 'Construye la Biblioteca para empezar a investigar (se desbloquea tras el capítulo 1).') : null,
    ramas.map(([rama, nombre]) => h('div.rama',
      h('h3', nombre),
      INVESTIGACION.filter((n) => n.rama === rama).map((n) => {
        const hecho = investigado(est, n.id);
        const err = puedeInvestigar(est, n.id);
        return h('div.investigacion', { class: hecho ? 'hecho' : '' },
          h('div.edificio-txt', h('b', n.nombre), h('small', n.desc),
            n.requiere && !hecho ? h('small.suave', `Requiere: ${INVESTIGACION.find((x) => x.id === n.requiere)!.nombre}`) : null),
          hecho ? h('span.dorado', '✓') : h('div.col.edificio-accion',
            coste(costeInvestigacion(n.id)),
            h('button.btn.peq', { disabled: !!err, title: err ?? '', onclick: () => { const e = investigar(est, n.id); if (e) toast(e, 'error'); else { sonido('legendario'); toast(`Descubierto: ${n.nombre}`, 'ok'); app.hecho(); } } }, 'Investigar'),
          ),
        );
      }),
    )),
  );
}

let filtroTipo: TipoReliquia | 'todas' = 'todas';

export function pantallaReliquias(): HTMLElement {
  const est = E();
  const lista = est.reliquias.filter((r) => filtroTipo === 'todas' || r.tipo === filtroTipo)
    .sort((a, b) => (b.portador ? 1 : 0) - (a.portador ? 1 : 0) || 'LERC'.indexOf(a.rareza) - 'LERC'.indexOf(b.rareza) || b.mejora - a.mejora);
  const forjarTipo = (t?: TipoReliquia) => {
    const r = forjar(est, new Rng(semillaAleatoria()), t);
    if (typeof r === 'string') { toast(r, 'error'); return; }
    sonido(r.rareza === 'L' ? 'legendario' : 'habilidad');
    app.hecho();
    detalleReliquia(r);
  };
  return h('div.pantalla',
    volver('ciudad', 'Ciudad'),
    titulo('Forja', `Nivel ${est.edificios.forja}: reliquias de grado ${tierForja(est)}, mejorables hasta +${mejoraMaxima(est)}.`),
    h('div.tarjeta',
      h('b', '🔥 Forjar una reliquia'),
      h('small', 'Armas: ataque. Amuletos: vida y defensa. Sellos: agilidad y sabiduría (los épicos dan Brasa).'),
      h('div', coste(costeForjar(est))),
      h('div.fila-botones',
        h('button.btn.peq', { onclick: () => forjarTipo() }, 'Al azar'),
        (['arma', 'amuleto', 'sello'] as const).map((t) => h('button.btn.peq.sec', { onclick: () => forjarTipo(t) }, ICONO_RELIQUIA[t])),
      ),
    ),
    h('div.chips.filtro', (['todas', 'arma', 'amuleto', 'sello'] as const).map((t) =>
      h('button.chip', { class: filtroTipo === t ? 'activo' : '', onclick: () => { filtroTipo = t; app.render(); } }, t === 'todas' ? 'Todas' : `${ICONO_RELIQUIA[t]} ${t}`))),
    h('p.suave', `${est.reliquias.length}/${LIMITE_RELIQUIAS} reliquias`),
    lista.length ? h('div.lista-reliquias', lista.map((r) => filaReliquia(r,
      r.portador ? h('small.portador', plantilla(ecoPorUid(est, r.portador)?.tid ?? 'farolillo').nombre) : null,
      () => detalleReliquia(r)))) : h('p.consejo', 'Aún no tienes reliquias. Fórjalas aquí o encuéntralas en élites, jefes y cofres.'),
  );
}

export function detalleReliquia(r: Reliquia) {
  const est = E();
  let cerrar = () => {};
  const refrescar = () => { cerrar(); app.hecho(); detalleReliquia(est.reliquias.find((x) => x.uid === r.uid) ?? r); };
  const candidatos = [...est.banda, ...est.reserva].map((u) => ecoPorUid(est, u)).filter(Boolean);
  const existe = est.reliquias.some((x) => x.uid === r.uid);
  cerrar = modal(h('div.detalle-reliquia',
    h('h2', { style: `color:${RAREZAS[r.rareza].color}` }, `${ICONO_RELIQUIA[r.tipo]} ${r.nombre}${r.mejora ? ` +${r.mejora}` : ''}`),
    h('div.suave', `${RAREZAS[r.rareza].nombre} · ${r.tipo}`),
    filaReliquia(r),
    existe ? [
      r.mejora < MEJORA_MAX ? h('div.fila-botones',
        h('div', coste(costeMejoraReliquia(r))),
        h('button.btn.peq', { disabled: r.mejora >= mejoraMaxima(est), onclick: () => { const e = mejorarReliquia(est, r.uid); if (e) toast(e, 'error'); else { sonido('habilidad'); refrescar(); } } }, `Mejorar a +${r.mejora + 1}`),
      ) : h('p.dorado', 'Mejora máxima'),
      h('h3', 'Equipar a'),
      h('div.rejilla-cartas', candidatos.map((e) => cartaEco(e!, {
        marcada: r.portador === e!.uid,
        etiqueta: r.portador === e!.uid ? 'Equipada' : undefined,
        onclick: () => { equipar(est, r.uid, r.portador === e!.uid ? null : e!.uid); sonido('click'); refrescar(); },
      }))),
      h('small.suave', 'Cada Eco puede llevar un arma, un amuleto y un sello.'),
      h('button.btn.sec.peligro', {
        onclick: async () => {
          if (r.portador) { toast('Quítasela antes al Eco.', 'error'); return; }
          if (!(await confirmar(`¿Desmontar ${r.nombre}? Recuperas ⚒ ${valorDesmontar(r)} de Hierro.`, 'Desmontar'))) return;
          desmontar(est, [r.uid]); cerrar(); app.hecho();
        },
      }, `Desmontar (⚒ +${valorDesmontar(r)})`),
    ] : null,
  ));
}
