import { CAPITULOS, ECOS, RAREZAS } from '../../core/data';
import {
  ALIENTO_ECLIPSE, crearDuelo, crearEclipse, eclipseAbierto, HITOS_ECLIPSE, rango, resolverDuelo, resolverEclipse, rivales, RONDAS_ECLIPSE,
} from '../../core/meta';
import { Rng, semillaAleatoria } from '../../core/rng';
import { exportar, hpEclipse, importar } from '../../core/state';
import { clase, plantilla, poderBanda } from '../../core/stats';
import { app, E } from '../app';
import { abrirCombate } from '../combate';
import { bloqueCanto, chipAfinidad, chipOficio, chipRareza, filaReliquia, titulo } from '../comp';
import { dialogo } from '../dialogo';
import { barra, confirmar, fmt, h, modal, svg, toast } from '../dom';
import { retratoCustodio, retratoEco } from '../portrait';
import { PROLOGO } from './inicio';

export function pantallaMas(): HTMLElement {
  const op = (p: Parameters<typeof app.ir>[0], ico: string, t: string, d: string) =>
    h('button.tarjeta', { onclick: () => app.ir(p) }, h('b', `${ico} ${t}`), h('small', d));
  return h('div.pantalla',
    titulo('Más'),
    h('div.rejilla2',
      op('duelos', '⚔', 'Duelos', 'Reta a otros Custodios'),
      op('eclipse', '◐', 'Eclipse', 'El Sol Negro no muere de un golpe'),
      op('tienda', '🛒', 'Tienda', 'Velas, sellos, elixires y lonja'),
      op('bestiario', '📖', 'Bestiario', 'Todos los Ecos conocidos'),
      op('historia', '📜', 'Historia', 'Vuelve a leer los capítulos'),
      op('ajustes', '⚙', 'Ajustes', 'Sonido, guardado y partida'),
    ),
  );
}

// ---------------- Duelos ----------------
export function pantallaDuelos(): HTMLElement {
  const est = E();
  const rv = rivales(est);
  const etiquetas = ['Asequible', 'Igualado', 'Arriesgado'];
  return h('div.pantalla',
    titulo('Duelos de Campanarios', `${rango(est.duelos.puntos)} · ${est.duelos.puntos} puntos · ${est.duelos.victorias}V ${est.duelos.derrotas}D`),
    h('p.suave', `Duelos hoy: ${est.diario.tickets}. Tu poder: ${fmt(poderBanda(est))}. Combate táctico: tú decides el orden.`),
    h('div.rivales', rv.map((r, i) => h('div.rival',
      svg(retratoCustodio(r.clase), 'retrato mini'),
      h('div', h('b', r.nombre), h('div.suave', `${etiquetas[i]} · ${clase(r.clase).nombre} Nv ${r.nivel} · poder ${fmt(r.poder)} · ${r.puntos} pts`),
        h('div.rival-ecos', r.ecos.map((e) => svg(retratoEco(e.tid), 'retrato mini')))),
      h('button.btn.peq', {
        disabled: est.diario.tickets <= 0,
        onclick: () => {
          const comb = crearDuelo(est, r, new Rng(semillaAleatoria()));
          if (typeof comb === 'string') { toast(comb, 'error'); return; }
          app.guardar();
          abrirCombate(comb, {
            titulo: `Duelo · ${r.nombre}`,
            onFin: (cb) => {
              const res = resolverDuelo(est, r, cb);
              app.hecho();
              modal(h('div.resultado', h('h2', { class: res.puntos > 0 ? 'dorado' : '' }, res.puntos > 0 ? 'Victoria' : 'Derrota'),
                h('div.resumen', h('div', `${res.puntos >= 0 ? '+' : ''}${res.puntos} puntos → ${rango(est.duelos.puntos)}`),
                  h('div', `◆ +${fmt(res.ceniza)} Ceniza`), res.ambar ? h('div.dorado', `⬣ +${res.ambar} Ámbar`) : null)));
            },
          });
        },
      }, 'Retar'),
    ))),
    h('small.suave', 'Prototipo: los rivales los genera el juego a partir de tu progreso. Los duelos en línea llegarán con el servidor.'),
  );
}

// ---------------- Eclipse ----------------
export function pantallaEclipse(): HTMLElement {
  const est = E();
  const ec = est.eclipse;
  const max = hpEclipse(ec.ciclo);
  const jefe = plantilla('sol_negro');
  if (!eclipseAbierto(est)) return h('div.pantalla', titulo('Eclipse'), h('p.consejo', 'Supera el capítulo 1 de la campaña para enfrentarte al Sol Negro.'));
  return h('div.pantalla.eclipse',
    titulo(jefe.nombre, `Ciclo ${ec.ciclo} · «${jefe.epiteto}»`),
    h('div.plaga-jefe', svg(retratoEco('sol_negro', { jefe: true }), 'retrato grande'),
      h('div',
        h('p', `Un eclipse con voluntad propia. Cada asalto dura ${RONDAS_ECLIPSE} rondas y su herida no se cierra: el daño se acumula entre intentos.`),
        barra(ec.hpRestante, max, 'hp grande'),
        h('div', `${fmt(ec.hpRestante)} / ${fmt(max)}`),
        h('div.suave', `Daño total infligido: ${fmt(ec.danioTotal)}`),
      )),
    h('div.hitos', HITOS_ECLIPSE.map((x, i) => h('div.hito-plaga', { class: ec.recompensas.includes(i) ? 'hecho' : '' },
      h('b', `${x * 100} %`), h('small', i < 3 ? `⬣ ${15 + ec.ciclo * 5} + ⚒ ${100 * ec.ciclo}` : '⬣ 60 + 🩸 + reliquia épica')))),
    h('p.suave', 'Consejo: el Sol Negro carga su golpe cada tres rondas. Átalo o defiéndete, y guarda la Brasa para el Himno.'),
    h('button.btn.grande', {
      onclick: () => {
        const comb = crearEclipse(est, new Rng(semillaAleatoria()));
        if (typeof comb === 'string') { toast(comb, 'error'); return; }
        app.guardar();
        const hpAntes = est.eclipse.hpRestante;
        abrirCombate(comb, {
          titulo: `◐ ${jefe.nombre}`,
          subtitulo: `Ciclo ${ec.ciclo} · ${RONDAS_ECLIPSE} rondas`,
          finTexto: (cb) => {
            const d = hpAntes - cb.lado(1)[0].hp;
            return cb.estado === 'victoria' ? { titulo: '¡El Sol Negro cae!', clase: 'victoria' }
              : { titulo: 'El eclipse se retira', clase: d > 0 ? 'victoria' : 'derrota', texto: `Daño de este asalto: ${fmt(d)}` };
          },
          onFin: (cb) => {
            const res = resolverEclipse(est, cb, new Rng(semillaAleatoria()));
            app.hecho();
            modal(h('div.resultado', h('h2.dorado', `Daño: ${fmt(res.danio)}`),
              h('div.resumen', h('div', `◆ +${fmt(res.ceniza)} Ceniza`),
                res.premios.map((p) => h('div.dorado', p)),
                res.reliquia ? filaReliquia(res.reliquia) : null,
                res.derrotado ? h('div.dorado', 'Un eclipse más oscuro asoma por el horizonte…') : null)));
          },
        });
      },
    }, `Enfrentarlo (−${ALIENTO_ECLIPSE} ✦)`),
  );
}

// ---------------- Bestiario ----------------
export function pantallaBestiario(): HTMLElement {
  const est = E();
  const nuevos = ECOS.filter((p) => p.nuevo).length;
  return h('div.pantalla',
    titulo('Bestiario', `${ECOS.filter((p) => est.vistos.includes(p.id)).length}/${ECOS.length} Ecos conocidos · ${nuevos} nuevos en el III`),
    h('div.rejilla-cartas', ECOS.map((p) => {
      const visto = est.vistos.includes(p.id);
      return h('button.carta', { class: `r-${p.rareza} ${visto ? '' : 'desconocido'}`, onclick: () => visto && fichaBestiario(p.id) },
        svg(retratoEco(p.id, { silueta: !visto }), 'retrato'),
        p.nuevo ? h('div.carta-info', h('span'), h('span.nuevo', 'III')) : null,
        h('div.carta-nombre', visto ? p.nombre : '???'));
    })),
  );
}

function fichaBestiario(tid: string) {
  const p = plantilla(tid);
  modal(h('div.ficha',
    h('div.ficha-cab', svg(retratoEco(tid), 'retrato grande'),
      h('div', h('h2', p.nombre), h('div.epiteto', `«${p.epiteto}»`),
        h('div.chips', chipRareza(p.rareza), chipAfinidad(p.afinidad), chipOficio(p.oficio)),
        h('small', `Nivel máximo ${RAREZAS[p.rareza].nivelMax} (+10 por estrella)`))),
    bloqueCanto(p.canto),
    h('p.lore', p.lore)));
}

// ---------------- Historia ----------------
export function pantallaHistoria(): HTMLElement {
  const est = E();
  return h('div.pantalla',
    titulo('Historia', 'Lo que has vivido hasta ahora.'),
    h('div.col',
      h('button.tarjeta', { onclick: () => void dialogo(PROLOGO, 'Prólogo') }, h('b', 'Prólogo'), h('small', 'El Alba Rota')),
      CAPITULOS.flatMap((cp) => [
        est.historiaVista.includes(`intro_${cp.id}`) ? h('button.tarjeta', { onclick: () => void dialogo(cp.intro, `Capítulo ${cp.num}`) }, h('b', `${cp.num}. ${cp.nombre}`), h('small', 'Comienzo')) : null,
        est.historiaVista.includes(`final_${cp.id}`) ? h('button.tarjeta', { onclick: () => void dialogo(cp.final, cp.nombre) }, h('b', `${cp.num}. ${cp.nombre}`), h('small', 'Desenlace')) : null,
      ]),
    ),
  );
}

// ---------------- Ajustes ----------------
export function pantallaAjustes(): HTMLElement {
  const est = app.est;
  return h('div.pantalla',
    titulo('Ajustes'),
    est ? h('div.col',
      h('label.ajuste', h('span', 'Sonido'), h('input', { type: 'checkbox', checked: est.ajustes.sonido, onchange: (e: Event) => { est.ajustes.sonido = (e.target as HTMLInputElement).checked; app.hecho(); } })),
      h('label.ajuste', h('span', 'Combate automático por defecto'), h('input', { type: 'checkbox', checked: est.ajustes.auto, onchange: (e: Event) => { est.ajustes.auto = (e.target as HTMLInputElement).checked; app.hecho(); } })),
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
      h('div.suave', `Combates: ${est.stats.combates} · Victorias: ${est.stats.victorias} · Pactos de altar: ${est.stats.invocaciones} · Ritos sellados: ${est.stats.pactos} · Coro máximo: ${est.stats.coroMax}`),
      h('h3', 'Zona de peligro'),
      h('button.btn.peligro', { onclick: async () => { if (await confirmar('Se borrará tu partida para siempre. ¿Continuar?', 'Borrar')) app.borrarPartida(); } }, 'Borrar partida'),
    ) : h('button.btn.sec', { onclick: importarPartida }, 'Importar partida'),
    h('h3', 'Acerca de'),
    h('p.suave', 'Pacto de Ceniza III: El Alba Rota · prototipo v0.3. Juego original: mundo, personajes, textos y arte creados para este proyecto.'),
    !est ? h('button.btn', { onclick: () => app.ir('titulo') }, 'Volver') : null,
  );
}

function importarPartida() {
  const ta = h('textarea', { rows: 6, placeholder: 'Pega aquí el código' }) as HTMLTextAreaElement;
  const cerrar = modal(h('div', h('h2', 'Importar partida'), ta, h('button.btn', {
    onclick: async () => {
      const est = importar(ta.value);
      if (!est) { toast('Código no válido.', 'error'); return; }
      if (app.est && !(await confirmar('Esto reemplazará tu partida actual. ¿Seguro?', 'Reemplazar'))) return;
      app.est = est; app.guardar(); cerrar(); toast('Partida importada', 'ok'); app.ir('inicio');
    },
  }, 'Importar')));
}
