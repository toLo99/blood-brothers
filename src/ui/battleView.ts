import type { Combatiente, ResultadoCombate } from '../core/battle';
import { E } from './app';
import { barra, esperar, h, svg } from './dom';
import { retratoCustodio, retratoEco } from './portrait';
import { sonido } from './sound';

interface Ficha { c: Combatiente; el: HTMLElement; hp: number; hpEl: HTMLElement; txt: HTMLElement }

/**
 * Reproduce un combate ya simulado. Resuelve cuando el jugador pulsa «Continuar».
 * `resumen` se muestra al final (botín, etc.).
 */
export function reproducirCombate(
  aliados: Combatiente[], enemigos: Combatiente[], res: ResultadoCombate,
  opts: { titulo?: string; activosAliados?: number; activosEnemigos?: number; resumen?: HTMLElement; textoVictoria?: string; textoDerrota?: string; estiloFin?: 'victoria' | 'derrota' } = {},
): Promise<void> {
  const est = E();
  const nA = opts.activosAliados ?? 4;
  const nE = opts.activosEnemigos ?? 3;
  let vel = est.ajustes.velocidad;
  let saltar = false;

  const filaE = h('div.fila-combate.enemigos');
  const filaA = h('div.fila-combate.aliados');
  const centro = h('div.centro-combate');
  const ronda = h('div.ronda');
  const fichas = new Map<string, Ficha>();

  const crear = (c: Combatiente): Ficha => {
    const hpEl = barra(c.hp, c.hpMax, 'hp');
    const txt = h('small.hp-txt', `${c.hp}/${c.hpMax}`);
    const el = h('div.unidad', { class: [c.esJefe && 'jefe', c.hp <= 0 && 'caido', enemigos.includes(c) && 'enemigo'].filter(Boolean).join(' ') },
      svg(c.clase ? retratoCustodio(c.clase) : retratoEco(c.tid!, { jefe: c.esJefe }), 'retrato'),
      h('div.unidad-nombre', c.nombre),
      hpEl, txt,
    );
    const f = { c, el, hp: c.hp, hpEl, txt };
    fichas.set(c.id, f);
    return f;
  };

  const montar = (lista: Combatiente[], n: number, fila: HTMLElement) => {
    let k = 0;
    for (const c of lista) { if (c.hp > 0 && k < n) { fila.append(crear(c).el); k++; } }
  };
  montar(enemigos, nE, filaE);
  montar(aliados, nA, filaA);
  const reservasE = h('div.reservas');
  const reservasA = h('div.reservas');
  const actReservas = () => {
    const re = enemigos.filter((c) => !fichas.has(c.id) && c.hp > 0).length;
    const ra = aliados.filter((c) => !fichas.has(c.id) && c.hp > 0).length;
    reservasE.textContent = re ? `+${re} en reserva` : '';
    reservasA.textContent = ra ? `+${ra} en reserva` : '';
  };
  actReservas();

  const btnVel = h('button.btn.peq.sec', { onclick: () => { vel = vel === 1 ? 2 : vel === 2 ? 4 : 1; est.ajustes.velocidad = vel; btnVel.textContent = `×${vel}`; } }, `×${vel}`);
  const btnSaltar = h('button.btn.peq.sec', { onclick: () => { saltar = true; } }, 'Saltar ⏭');
  const pie = h('div.pie-combate', btnVel, btnSaltar);
  const capa = h('div.combate', h('div.combate-titulo', opts.titulo ?? 'Combate', ronda),
    h('div.bando.rojo', 'Enemigos', reservasE), filaE, centro, filaA, h('div.bando', 'Tu banda', reservasA), pie);
  document.body.append(capa);
  document.body.classList.add('sin-scroll');

  const pausa = (ms: number) => (saltar ? Promise.resolve() : esperar(ms / vel));

  const flotar = (id: string, texto: string, clase: string) => {
    const f = fichas.get(id);
    if (!f || saltar) return;
    const n = h('div.flotante', { class: clase }, texto);
    f.el.append(n);
    setTimeout(() => n.remove(), 1100);
  };
  const setHp = (id: string, hp: number) => {
    const f = fichas.get(id);
    if (!f) return;
    f.hp = Math.max(0, Math.min(f.c.hpMax, hp));
    (f.hpEl.firstChild as HTMLElement).style.width = `${(f.hp / f.c.hpMax) * 100}%`;
    f.txt.textContent = `${f.hp}/${f.c.hpMax}`;
  };
  const anim = (id: string, clase: string) => {
    const f = fichas.get(id);
    if (!f || saltar) return;
    f.el.classList.remove(clase); void f.el.offsetWidth; f.el.classList.add(clase);
  };

  return (async () => {
    for (const ev of res.eventos) {
      switch (ev.t) {
        case 'ronda': ronda.textContent = `Ronda ${ev.n}`; break;
        case 'habilidad': {
          const f = fichas.get(ev.de);
          centro.textContent = `${f?.c.nombre ?? ''}: ${ev.nombre}`;
          centro.classList.remove('pulso'); void centro.offsetWidth; centro.classList.add('pulso');
          anim(ev.de, 'brilla');
          sonido('habilidad');
          await pausa(420);
          break;
        }
        case 'ataque': {
          anim(ev.de, fichas.get(ev.de)?.el.parentElement === filaA ? 'embiste-arriba' : 'embiste-abajo');
          await pausa(160);
          anim(ev.a, 'golpeado');
          const f = fichas.get(ev.a);
          if (f) setHp(ev.a, f.hp - ev.danio);
          flotar(ev.a, `${ev.danio}${ev.crit ? '!' : ''}`, [ev.crit && 'critico', ev.mult > 1 && 'eficaz', ev.mult < 1 && 'debil'].filter(Boolean).join(' '));
          sonido(ev.crit ? 'critico' : 'golpe');
          await pausa(300);
          break;
        }
        case 'cura': { const f = fichas.get(ev.a); if (f) setHp(ev.a, f.hp + ev.valor); flotar(ev.a, `+${ev.valor}`, 'cura'); await pausa(200); break; }
        case 'buff': for (const id of ev.a) flotar(id, ev.tipo === 'def' ? '▲DEF' : '▲ATQ', 'buff'); await pausa(250); break;
        case 'muerte': {
          const f = fichas.get(ev.id);
          if (f) { setHp(ev.id, 0); f.el.classList.add('caido'); }
          await pausa(350);
          if (f) { f.el.classList.add('fuera'); setTimeout(() => f.el.remove(), saltar ? 0 : 400 / vel); }
          break;
        }
        case 'entra': {
          const c = [...aliados, ...enemigos].find((x) => x.id === ev.id);
          if (c) {
            const f = crear(c);
            f.el.classList.add('entrando');
            (aliados.includes(c) ? filaA : filaE).append(f.el);
            actReservas();
          }
          await pausa(250);
          break;
        }
        case 'fin': break;
      }
    }
    // Estado final coherente aunque se haya saltado
    for (const [id, f] of fichas) { setHp(id, res.hp[id] ?? f.hp); if ((res.hp[id] ?? 1) <= 0) f.el.classList.add('caido'); }
    pie.replaceChildren();
    centro.textContent = '';
    capa.querySelectorAll('.flotante').forEach((n) => n.remove());
    sonido(res.victoria ? 'victoria' : 'derrota');
    await new Promise<void>((ok) => {
      const fin = h('div.fin-combate', { class: opts.estiloFin ?? (res.victoria ? 'victoria' : 'derrota') },
        h('h2', res.victoria ? (opts.textoVictoria ?? 'Victoria') : (opts.textoDerrota ?? 'Derrota')),
        opts.resumen ?? null,
        h('button.btn', { onclick: () => { capa.remove(); document.body.classList.remove('sin-scroll'); ok(); } }, 'Continuar'),
      );
      capa.append(fin);
    });
  })();
}
