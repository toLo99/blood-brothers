import { AFINIDADES, ITEMS, RAREZAS, TEMPERAMENTOS } from '../core/data';
import { Rng, semillaAleatoria } from '../core/rng';
import { abandonarRito, nivelPacto, ofrecer, preguntaActual, responder, saludoRito, sellarPacto, valorVela } from '../core/rito';
import { plantilla } from '../core/stats';
import { app, E } from './app';
import { chipAfinidad, chipOficio, chipRareza } from './comp';
import { barra, esperar, h, rellenar, svg, toast } from './dom';
import { retratoEco } from './portrait';
import { sonido } from './sound';

/** Modal del Rito del Pacto. Se resuelve cuando el Rito termina (con o sin pacto). */
export function abrirRito(): Promise<void> {
  return new Promise((resolver) => {
    const est = E();
    if (!est.rito) { resolver(); return; }
    const p = plantilla(est.rito.tid);
    const fondo = h('div.modal-fondo.oscuro');
    const caja = h('div.modal.rito', { style: `--c:${AFINIDADES[p.afinidad].color}` });
    fondo.append(caja);
    document.body.append(fondo);
    let reaccion = saludoRito(est.rito);
    const cerrar = () => { fondo.remove(); app.hecho(); resolver(); };

    const cabecera = () => {
      const r = est.rito!;
      return h('div.rito-cab',
        svg(retratoEco(p.id), 'retrato grande'),
        h('div',
          h('div.suave', 'Rito del Pacto'),
          h('h2', p.nombre), h('div.epiteto', `«${p.epiteto}»`),
          h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), chipOficio(p.oficio)),
          h('div.suave', `${TEMPERAMENTOS[p.temperamento].nombre}: ${TEMPERAMENTOS[p.temperamento].desc}`),
          h('div.confianza', h('span', 'Confianza'), barra(r.confianza, 100, 'confianza'), h('b', `${r.confianza} %`)),
        ),
      );
    };

    const pintar = () => {
      const r = est.rito;
      if (!r) return;
      const q = preguntaActual(est);
      const cuerpo: (HTMLElement | null)[] = [cabecera(), h('p.reaccion', reaccion)];
      if (q) {
        cuerpo.push(h('div.pregunta', h('p', `«${q.texto}»`),
          h('div.respuestas', q.respuestas.map((res, i) => h('button.respuesta', {
            class: q.mejor === i ? 'intuida' : '',
            onclick: () => { const v = responder(est, i); if (v) { reaccion = v.reaccion; sonido(v.valor > 0 ? 'cura' : 'golpe'); } pintar(); },
          }, res.texto, q.mejor === i ? h('small', ' ✧ intuición') : null)))));
      } else {
        const velas = est.items.vela_sebo ?? 0;
        const sellos = est.items.sello_sangre ?? 0;
        cuerpo.push(
          h('p.suave', r.ofrenda ? 'Has hecho tu ofrenda. Es el momento de sellar el pacto.' : 'Puedes hacerle una ofrenda antes de sellar el pacto.'),
          h('div.ofrendas',
            h('button.btn.sec', { disabled: r.ofrenda || !velas, onclick: () => { const e = ofrecer(est, 'vela_sebo'); if (e) toast(e, 'error'); else { reaccion = `${p.nombre} contempla la llama.`; sonido('pacto'); } pintar(); } },
              `🕯 ${ITEMS.vela_sebo.nombre} (${velas})`, h('small', ` +${valorVela(est)}`)),
            h('button.btn.sec', { disabled: r.ofrenda || !sellos, onclick: () => { const e = ofrecer(est, 'sello_sangre'); if (e) toast(e, 'error'); else { reaccion = `${p.nombre} acepta el sello. Ya no hay vuelta atrás.`; sonido('pacto'); } pintar(); } },
              `🩸 ${ITEMS.sello_sangre.nombre} (${sellos})`, h('small', ' pacto seguro')),
          ),
          h('div.fila-botones',
            h('button.btn.sec', { onclick: () => { abandonarRito(est); cerrar(); } }, 'Dejarlo marchar'),
            h('button.btn', { onclick: () => void sellar() }, `Sellar el pacto (${r.confianza} %)`),
          ),
          h('small.suave', `Si acepta, se unirá a nivel ${nivelPacto(r.nivel)}.`),
        );
      }
      rellenar(caja, cuerpo);
    };

    const sellar = async () => {
      const res = sellarPacto(est, new Rng(semillaAleatoria()));
      if (typeof res === 'string') { toast(res, 'error'); return; }
      caja.replaceChildren(h('div.rito-tirada', svg(retratoEco(p.id), 'retrato grande latiendo'), h('p', 'Las velas parpadean…')));
      await esperar(900);
      if (res) {
        sonido(p.rareza === 'L' ? 'legendario' : 'pacto');
        caja.replaceChildren(h('div.rito-final.exito',
          svg(retratoEco(p.id), 'retrato grande'),
          h('h2', `${p.nombre} se une a tu banda`),
          h('p.lore', p.lore),
          h('div', { style: `color:${RAREZAS[p.rareza].color}` }, `${RAREZAS[p.rareza].nombre} · Nivel ${res.nivel}`),
          h('button.btn.grande', { onclick: cerrar }, 'Continuar'),
        ));
      } else {
        sonido('derrota');
        caja.replaceChildren(h('div.rito-final',
          svg(retratoEco(p.id, { silueta: true }), 'retrato grande'),
          h('h2', `${p.nombre} se desvanece en la niebla`),
          h('p.suave', 'No confiaba lo bastante en ti. Quizá la próxima vez.'),
          h('button.btn.grande.sec', { onclick: cerrar }, 'Continuar'),
        ));
      }
    };
    pintar();
  });
}
