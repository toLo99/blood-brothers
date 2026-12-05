import { AFINIDADES, BRASA_MAX, CORO_MAX, OFICIOS, multOficio, resuena } from '../core/data';
import { NECESITA_OBJETIVO, type Accion, type CombateTactico, type EventoT, type TipoAccion, type Unidad } from '../core/tactico';
import { app } from './app';
import { barra, esperar, fmt, h, rellenar, svg } from './dom';
import { retratoCustodio, retratoEco } from './portrait';
import { sonido } from './sound';

/**
 * Vista del combate táctico.
 * Fase de plan: tocas a tus unidades en el orden en que quieres que actúen y eliges su acción.
 * Si la acción necesita objetivo, tocas después al enemigo. «¡Adelante!» resuelve la ronda con animaciones.
 */

export interface OpcionesVista {
  titulo: string;
  subtitulo?: string;
  /** Texto del panel final; por defecto Victoria/Derrota. */
  finTexto?: (c: CombateTactico) => { titulo: string; clase: 'victoria' | 'derrota'; texto?: string };
  onFin: (c: CombateTactico) => void;
}

interface Disp { hp: number; escudo: number; activo: boolean; muerto: boolean }

const ICONO_ESTADO = { atado: '⛓', quemado: '🔥', furia: '💢', provoca: '🎯', limpio: '✨', defiende: '🛡', inmune: '⛨' } as const;

export function abrirCombate(comb: CombateTactico, op: OpcionesVista) {
  document.body.classList.add('sin-scroll');
  const raiz = h('div.combate');
  document.body.append(raiz);
  let plan: Accion[] = [];
  let eligiendo: { actor: string; tipo: TipoAccion } | null = null; // esperando objetivo
  let menuDe: string | null = null; // unidad con el menú de acciones abierto
  let animando = false;
  let auto = !!app.est?.ajustes.auto;
  let disp: Record<string, Disp> = {};
  let texto = comb.op.emboscada ? '¡Emboscada! Los enemigos actúan primero.' : comb.op.iniciativa ? '¡Iniciativa! Empiezas con Brasa extra.' : 'Elige el orden de tu banda.';
  const vel = () => app.est?.ajustes.velocidad ?? 1;
  const els: Record<string, HTMLElement> = {};

  const sincronizar = () => {
    disp = {};
    for (const u of comb.u) disp[u.id] = { hp: u.hp, escudo: u.escudo, activo: u.activo, muerto: u.hp <= 0 };
  };
  sincronizar();

  // ---------- plan ----------
  const brasaPrevista = (hasta = plan.length) => {
    let b = comb.brasa;
    for (const a of plan.slice(0, hasta)) {
      const u = comb.unidad(a.actor)!;
      if (a.tipo === 'ataque') b += 1;
      else if (a.tipo === 'defender') b += 1;
      else if (a.tipo === 'canto') b -= comb.cantoDe(u).coste;
      else if (a.tipo === 'himno') b -= BRASA_MAX;
      b = Math.min(BRASA_MAX, b);
    }
    return b;
  };
  const coroPlan = () => comb.previsualizarCoro(plan.map((a) => a.actor), new Set(plan.filter((a) => a.tipo === 'defender').map((a) => a.actor)));

  const quitarDelPlan = (id: string) => { plan = plan.filter((a) => a.actor !== id); };

  const elegirAccion = (u: Unidad, tipo: TipoAccion) => {
    sonido('click');
    menuDe = null;
    quitarDelPlan(u.id);
    const canto = tipo === 'canto' ? comb.cantoDe(u) : tipo === 'himno' ? comb.himnoDe(u) : null;
    const necesita = tipo === 'ataque' || (canto && NECESITA_OBJETIVO.has(canto.tipo));
    const enemigos = comb.activos(1);
    if (necesita && enemigos.length > 1) { eligiendo = { actor: u.id, tipo }; texto = 'Toca al enemigo objetivo.'; }
    else { plan.push({ actor: u.id, tipo, objetivo: enemigos[0]?.id }); texto = textoPlan(); }
    pintar();
  };

  const textoPlan = () => {
    const faltan = comb.activos(0).filter((u) => !plan.some((a) => a.actor === u.id) && !u.atado).length;
    return faltan ? `Faltan ${faltan} por ordenar (atacarán al final).` : 'Plan listo. ¡Adelante!';
  };

  const tocarUnidad = (u: Unidad) => {
    if (animando || comb.estado !== 'plan') return;
    if (u.lado === 1) {
      if (eligiendo) {
        plan.push({ actor: eligiendo.actor, tipo: eligiendo.tipo, objetivo: u.id });
        eligiendo = null; texto = textoPlan(); sonido('click');
      } else {
        const int = comb.intencionDe(u.id);
        texto = `${u.nombre} · ${OFICIOS[u.oficio].icono} ${OFICIOS[u.oficio].nombre} · ${describirIntencion(int, comb)}`;
      }
      pintar();
      return;
    }
    if (!u.activo || u.hp <= 0) return;
    eligiendo = null;
    if (plan.some((a) => a.actor === u.id)) { quitarDelPlan(u.id); menuDe = null; texto = textoPlan(); }
    else menuDe = menuDe === u.id ? null : u.id;
    pintar();
  };

  // ---------- pintado ----------
  function tarjetaUnidad(u: Unidad): HTMLElement {
    const d = disp[u.id];
    const enemigoLado = u.lado === 1;
    const idxPlan = plan.findIndex((a) => a.actor === u.id);
    const accion = plan[idxPlan];
    const int = enemigoLado ? comb.intencionDe(u.id) : undefined;
    const objetivoDe = plan.filter((a) => a.objetivo === u.id && enemigoLado && (a.tipo === 'ataque' || NECESITA_OBJETIVO.has(comb.cantoDe(comb.unidad(a.actor)!).tipo)));
    const retrato = u.clase ? retratoCustodio(u.clase) : retratoEco(u.tid!, { jefe: u.esJefe });
    const estados: string[] = [];
    if (u.atado) estados.push(ICONO_ESTADO.atado);
    if (u.quemadura) estados.push(ICONO_ESTADO.quemado);
    if (u.provoca) estados.push(ICONO_ESTADO.provoca);
    if (u.inmuneAtar > 0 && enemigoLado) estados.push(ICONO_ESTADO.inmune);
    if (u.cargado) estados.push('⚡');
    const el = h('button.unidad', {
      class: [enemigoLado ? 'enemigo' : 'aliado', u.esJefe && 'jefe', d.muerto && 'caido', menuDe === u.id && 'abierta', idxPlan >= 0 && 'en-plan',
        eligiendo && enemigoLado && !d.muerto && 'apuntable', int?.tipo === 'carga' || (int?.tipo === 'canto' && int.potente) ? 'peligro' : ''].filter(Boolean).join(' '),
      onclick: () => tocarUnidad(u),
      'data-id': u.id,
    },
      int && !d.muerto ? h('div.intencion', { class: `int-${int.tipo}${int.potente ? ' potente' : ''}` }, iconoIntencion(int, comb)) : null,
      idxPlan >= 0 ? h('div.orden', { style: `--c:${AFINIDADES[u.afinidad].color}` }, String(idxPlan + 1)) : null,
      svg(retrato, 'retrato'),
      h('div.unidad-of', OFICIOS[u.oficio].icono),
      estados.length ? h('div.estados', estados.join('')) : null,
      h('div.unidad-nombre', u.nombre),
      barra(d.hp, u.hpMax, 'hp'),
      d.escudo > 0 ? h('div.escudo-txt', `🛡 ${fmt(d.escudo)}`) : null,
      h('div.hp-txt', `${fmt(d.hp)}/${fmt(u.hpMax)}`),
      accion ? h('div.accion-tag', etiquetaAccion(accion, comb)) : null,
      objetivoDe.length ? h('div.mira', '◎'.repeat(objetivoDe.length)) : null,
    );
    els[u.id] = el;
    return el;
  }

  function menuAcciones(u: Unidad): HTMLElement {
    const idx = plan.length;
    const b = brasaPrevista(idx);
    const c = comb.cantoDe(u);
    const hm = comb.himnoDe(u);
    const prevCoro = comb.previsualizarCoro([...plan.map((a) => a.actor), u.id], new Set(plan.filter((a) => a.tipo === 'defender').map((a) => a.actor)));
    const coroSiguiente = prevCoro[prevCoro.length - 1];
    const objetivos = comb.activos(1);
    const ventaja = objetivos.some((o) => multOficio(u.oficio, o.oficio) > 1);
    return h('div.menu-acciones',
      h('div.menu-cab', h('b', u.nombre), h('span', `${AFINIDADES[u.afinidad].icono} ${coroSiguiente ? `Coro ${coroSiguiente} → ×${comb.multCoro(coroSiguiente).toFixed(2)}` : 'sin Coro'}`),
        ventaja ? h('span.ventaja', `${OFICIOS[u.oficio].icono} ventaja`) : null),
      h('div.menu-botones',
        h('button.btn.peq', { onclick: () => elegirAccion(u, 'ataque') }, '⚔ Atacar', h('small', '+1 🜂')),
        h('button.btn.peq.canto', { disabled: b < c.coste, onclick: () => elegirAccion(u, 'canto'), title: c.desc }, `✦ ${c.nombre}`, h('small', `−${c.coste} 🜂`)),
        h('button.btn.peq.sec', { onclick: () => elegirAccion(u, 'defender') }, '🛡 Defender', h('small', '½ daño · +1 🜂')),
        hm ? h('button.btn.peq.oro', { disabled: b < BRASA_MAX, onclick: () => elegirAccion(u, 'himno'), title: hm.desc }, `☀ ${hm.nombre}`, h('small', `−${BRASA_MAX} 🜂`)) : null,
      ),
      h('small.menu-desc', `${c.nombre}: ${c.desc}${hm ? ` · Himno: ${hm.desc}` : ''}`),
    );
  }

  function medidores(): HTMLElement {
    const b = animando ? comb.brasa : brasaPrevista();
    const coro = animando ? comb.coro : Math.max(comb.coro, ...coroPlan(), 0);
    return h('div.medidores',
      h('div.medidor.brasa', { title: 'Brasa: se gana atacando y defendiendo; se gasta en Cantos e Himnos' },
        h('span', '🜂'), h('div.pips', Array.from({ length: BRASA_MAX }, (_, i) => h('i', { class: i < comb.brasa ? (i < b ? 'lleno' : 'gasto') : i < b ? 'previsto' : '' }))), h('b', String(comb.brasa))),
      h('div.medidor.coro', { title: 'Coro: encadena afinidades que resuenan (Llama→Raíz→Marea→Llama, Sombra↔Alba)' },
        h('span', '♪'), h('div.pips', Array.from({ length: CORO_MAX }, (_, i) => h('i', { class: i < comb.coro ? 'lleno' : i < coro ? 'previsto' : '' }))), h('b', `×${comb.multCoro(coro).toFixed(2)}`)),
    );
  }

  function pintar() {
    const enemigos = comb.u.filter((u) => u.lado === 1 && disp[u.id].activo);
    const aliados = comb.u.filter((u) => u.lado === 0 && disp[u.id].activo);
    const resE = comb.u.filter((u) => u.lado === 1 && !disp[u.id].activo && !disp[u.id].muerto).length;
    const resA = comb.u.filter((u) => u.lado === 0 && !disp[u.id].activo && !disp[u.id].muerto).length;
    const abierta = menuDe ? comb.unidad(menuDe) : null;
    rellenar(raiz,
      h('div.combate-titulo', h('span', op.titulo), h('span.ronda', `Ronda ${comb.ronda}/${comb.op.maxRondas}`)),
      op.subtitulo ? h('div.combate-sub', op.subtitulo) : null,
      h('div.bando.rojo', h('span', 'Enemigos'), resE ? h('span.reservas', `+${resE} en reserva`) : null),
      h('div.fila-combate.enemigos', enemigos.map(tarjetaUnidad)),
      h('div.centro-combate', { id: 'centro' }, texto),
      medidores(),
      h('div.fila-combate.aliados', aliados.map(tarjetaUnidad)),
      h('div.bando', h('span', 'Tu banda'), resA ? h('span.reservas', `+${resA} en reserva`) : null),
      abierta && !animando ? menuAcciones(abierta) : null,
      comb.estado === 'plan' ? h('div.pie-combate',
        h('button.btn.sec.peq', { disabled: animando, onclick: () => { plan = comb.planAuto(); eligiendo = null; menuDe = null; texto = 'Plan sugerido. Puedes cambiarlo.'; pintar(); } }, '✧ Sugerir'),
        h('button.btn.sec.peq', { disabled: animando || !plan.length, onclick: () => { plan = []; eligiendo = null; menuDe = null; texto = 'Elige el orden de tu banda.'; pintar(); } }, '↺'),
        h('button.btn.sec.peq', { class: auto ? 'activo' : '', onclick: () => { auto = !auto; if (app.est) { app.est.ajustes.auto = auto; app.guardar(); } pintar(); if (auto && !animando) void ronda(); } }, auto ? '⏸ Auto' : '▶ Auto'),
        h('button.btn.sec.peq', { onclick: () => { if (!app.est) return; const v = app.est.ajustes.velocidad; app.est.ajustes.velocidad = v === 1 ? 2 : v === 2 ? 4 : 1; app.guardar(); pintar(); } }, `×${vel()}`),
        h('button.btn.adelante', { disabled: animando, onclick: () => void ronda() }, '¡Adelante!'),
      ) : null,
    );
  }

  // ---------- animación ----------
  function flotante(id: string, txt: string, clase = '') {
    const el = els[id];
    if (!el) return;
    const f = h('div.flotante', { class: clase }, txt);
    el.append(f);
    setTimeout(() => f.remove(), 1200);
  }
  function animar(id: string, clase: string) {
    const el = els[id];
    if (!el) return;
    el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase);
  }
  function refrescarHp(id: string) {
    const el = els[id];
    const u = comb.unidad(id);
    if (!el || !u) return;
    const d = disp[id];
    const r = el.querySelector('.barra.hp .relleno') as HTMLElement | null;
    if (r) r.style.width = `${Math.max(0, (d.hp / u.hpMax) * 100)}%`;
    const t = el.querySelector('.hp-txt');
    if (t) t.textContent = `${fmt(Math.max(0, d.hp))}/${fmt(u.hpMax)}`;
    const e = el.querySelector('.escudo-txt');
    if (e) e.textContent = d.escudo > 0 ? `🛡 ${fmt(d.escudo)}` : '';
    if (d.muerto) el.classList.add('caido');
  }
  const centro = (t: string) => { const c = document.getElementById('centro'); if (c) { c.textContent = t; c.classList.remove('pulso'); void c.offsetWidth; c.classList.add('pulso'); } };
  const nombre = (id: string) => comb.unidad(id)?.nombre ?? '';

  async function reproducir(ev: EventoT[]) {
    const p = (ms: number) => esperar(ms / vel());
    for (const e of ev) {
      switch (e.t) {
        case 'ronda': break;
        case 'turno': {
          const u = comb.unidad(e.id);
          if (u) animar(e.id, u.lado === 0 ? 'embiste-arriba' : 'embiste-abajo');
          await p(160);
          break;
        }
        case 'coro': centro(`♪ Coro ${e.nivel} · ×${e.mult.toFixed(2)}`); sonido('coro'); await p(220); break;
        case 'canto': centro(`${e.himno ? '☀ ' : '✦ '}${nombre(e.de)}: ${e.nombre}${e.potente ? '!!' : ''}`); sonido(e.himno ? 'himno' : 'habilidad'); animar(e.de, 'brilla'); await p(e.himno ? 650 : 380); break;
        case 'dano': {
          const d = disp[e.a];
          d.escudo = Math.max(0, d.escudo - e.absorbido);
          d.hp = Math.max(0, d.hp - e.valor);
          animar(e.a, 'golpeado');
          flotante(e.a, `${e.crit ? '¡' : ''}${fmt(e.valor)}${e.crit ? '!' : ''}`, [e.crit && 'critico', e.ventaja > 0 && 'eficaz', e.ventaja < 0 && 'debil'].filter(Boolean).join(' '));
          if (e.absorbido) flotante(e.a, `🛡 −${fmt(e.absorbido)}`, 'buff');
          sonido(e.crit ? 'critico' : 'golpe');
          refrescarHp(e.a);
          await p(260);
          break;
        }
        case 'cura': disp[e.a].hp += e.valor; flotante(e.a, `+${fmt(e.valor)}`, 'cura'); sonido('cura'); refrescarHp(e.a); await p(200); break;
        case 'escudo': disp[e.a].escudo += e.valor; flotante(e.a, `🛡 +${fmt(e.valor)}`, 'buff'); refrescarHp(e.a); await p(150); break;
        case 'estado': flotante(e.a, `${ICONO_ESTADO[e.estado]} ${{ atado: 'Atado', quemado: 'Arde', furia: 'Furia', provoca: 'Provoca', limpio: 'Limpio', defiende: 'Defiende', inmune: 'Inmune' }[e.estado]}`, 'buff'); await p(180); break;
        case 'pierde': flotante(e.id, '⛓ pierde el turno', 'buff'); centro(`${nombre(e.id)} está atado y no puede actuar`); await p(350); break;
        case 'carga': centro(`⚡ ${nombre(e.de)} carga «${e.nombre}»… ¡átalo o defiéndete!`); sonido('carga'); animar(e.de, 'brilla'); await p(600); break;
        case 'quemadura': disp[e.a].hp = Math.max(0, disp[e.a].hp - e.valor); flotante(e.a, `🔥 ${fmt(e.valor)}`, 'eficaz'); refrescarHp(e.a); await p(180); break;
        case 'muerte': disp[e.id].hp = 0; disp[e.id].muerto = true; refrescarHp(e.id); await p(250); break;
        case 'entra': disp[e.id].activo = true; pintar(); animar(e.id, 'entrando'); await p(250); break;
        case 'brasa': {
          const m = raiz.querySelector('.medidor.brasa b');
          if (m) m.textContent = String(e.valor);
          raiz.querySelectorAll('.medidor.brasa i').forEach((x, i) => { x.className = i < e.valor ? 'lleno' : ''; });
          break;
        }
        case 'fin': break;
      }
    }
  }

  async function ronda() {
    if (animando || comb.estado !== 'plan') return;
    animando = true;
    const usarPlan = auto ? comb.planAuto() : plan;
    plan = []; eligiendo = null; menuDe = null;
    sincronizar();
    texto = '';
    pintar();
    const ev = comb.jugarRonda(usarPlan);
    await reproducir(ev);
    animando = false;
    sincronizar();
    if (comb.estado !== 'plan') { terminar(); return; }
    texto = describirAmenazas(comb);
    pintar();
    if (auto) { await esperar(250 / vel()); if (auto && document.body.contains(raiz)) void ronda(); }
  }

  function terminar() {
    pintar();
    const f = op.finTexto?.(comb) ?? (comb.estado === 'victoria'
      ? { titulo: '¡Victoria!', clase: 'victoria' as const }
      : { titulo: 'Derrota', clase: 'derrota' as const, texto: 'Tu banda cae. Las llamas se apagan… por ahora.' });
    sonido(f.clase === 'victoria' ? 'victoria' : 'derrota');
    raiz.append(h('div.fin-combate', { class: f.clase },
      h('h2', f.titulo),
      f.texto ? h('p', f.texto) : null,
      comb.coroMax ? h('p.suave', `Coro máximo: ${comb.coroMax} · Daño total: ${fmt(comb.danioInfligido)}`) : null,
      h('button.btn.grande', { onclick: cerrar }, 'Continuar'),
    ));
  }

  function cerrar() {
    raiz.remove();
    document.body.classList.remove('sin-scroll');
    op.onFin(comb);
  }

  texto = comb.op.emboscada || comb.op.iniciativa ? texto : describirAmenazas(comb);
  pintar();
  if (auto) setTimeout(() => void ronda(), 500);
}

function iconoIntencion(i: NonNullable<ReturnType<CombateTactico['intencionDe']>>, comb: CombateTactico): string {
  const obj = i.objetivo ? comb.unidad(i.objetivo)?.nombre.split(' ')[0] : '';
  switch (i.tipo) {
    case 'carga': return '⚡ CARGA';
    case 'canto': return `${i.potente ? '💥' : '✦'} ${obj || 'todos'}`;
    case 'defender': return '🛡';
    default: return `⚔ ${obj}`;
  }
}

function describirIntencion(i: ReturnType<CombateTactico['intencionDe']>, comb: CombateTactico): string {
  if (!i) return 'sin intención';
  const u = comb.unidad(i.actor)!;
  const obj = i.objetivo ? comb.unidad(i.objetivo)?.nombre : null;
  switch (i.tipo) {
    case 'carga': return `está cargando «${comb.cantoDe(u).nombre}»: lo lanzará la próxima ronda. Átalo para interrumpirlo.`;
    case 'canto': return `va a usar «${comb.cantoDe(u).nombre}»${i.potente ? ' con toda su fuerza' : ''}${obj ? ` contra ${obj}` : ''}.`;
    case 'defender': return 'se va a defender.';
    default: return `va a atacar a ${obj ?? 'alguien'}.`;
  }
}

function describirAmenazas(comb: CombateTactico): string {
  const peligro = comb.intenciones.find((i) => i.tipo === 'carga' || (i.tipo === 'canto' && i.potente));
  if (peligro) return `⚠ ${comb.unidad(peligro.actor)?.nombre} ${describirIntencion(peligro, comb)}`;
  const aliados = comb.activos(0);
  for (let i = 0; i < aliados.length; i++) for (let j = 0; j < aliados.length; j++)
    if (i !== j && resuena(aliados[i].afinidad, aliados[j].afinidad)) return `Pista: ${aliados[i].nombre} → ${aliados[j].nombre} encadenan Coro.`;
  return 'Toca a tus unidades en el orden en que quieres que actúen.';
}

function etiquetaAccion(a: Accion, comb: CombateTactico): string {
  const u = comb.unidad(a.actor)!;
  const obj = a.objetivo ? comb.unidad(a.objetivo)?.nombre.split(' ')[0] : '';
  switch (a.tipo) {
    case 'ataque': return `⚔ ${obj}`;
    case 'canto': return `✦ ${comb.cantoDe(u).nombre}`;
    case 'himno': return `☀ ${comb.himnoDe(u)?.nombre}`;
    default: return '🛡';
  }
}
