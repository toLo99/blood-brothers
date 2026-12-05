/**
 * Bot que juega a Pacto de Ceniza III de principio a fin para medir el ritmo de progresión.
 * Simula sesiones de juego (4 al día, cada 4 horas) con decisiones razonables pero no óptimas.
 * Ejecutar: npm run sim
 */
import { it } from 'vitest';
import { CAPITULOS, EDIFICIOS, INVESTIGACION, PACTOS } from '../src/core/data';
import { Rng } from '../src/core/rng';
import { actualizarDiario, alientoMax, ecoPorUid, enFormacion, nuevoEstado, recogerDiario, regenerarAliento, capituloDesbloqueado } from '../src/core/state';
import { capitulo, continuar, crearCombate, iniciarCampana, mover, resolverCombate, resolverEvento, usarTonico } from '../src/core/campana';
import { ofrecer, preguntaActual, responder, sellarPacto } from '../src/core/rito';
import { equipar, forjar, investigar, mejorarEdificio, mejorarReliquia, puedeInvestigar, puedeMejorar, recoger, desmontar } from '../src/core/ciudad';
import { duplicados, fusionar, liberar, ofrendar, pactar, puedeFusionar } from '../src/core/coleccion';
import { cambiar, LONJA, crearDuelo, crearEclipse, formacionAuto, resolverDuelo, resolverEclipse, rivales, eclipseAbierto } from '../src/core/meta';
import { nivelMax, plantilla, poderBanda, modsReliquia } from '../src/core/stats';
import type { Estado, Reliquia } from '../src/core/types';

const H = 3600000;

function puntuacionReliquia(r: Reliquia) {
  const m = modsReliquia(r);
  return (m.atk ?? 0) * 2.2 + (m.hp ?? 0) * 0.25 + (m.def ?? 0) * 1.6 + (m.agi ?? 0) * 1.2 + (m.sab ?? 0) * 1.2 + (m.brasa ?? 0) * 40 + (m.coro ?? 0) * 800;
}

function gestionarCiudad(est: Estado, rng: Rng, ahora: number) {
  recoger(est, ahora);
  if (est.recursos.ceniza > 20000) cambiar(est, 'hierro', Math.floor((est.recursos.ceniza - 20000) / 2 / LONJA.hierro));
  // Investigación: lo más barato disponible
  for (const n of [...INVESTIGACION].sort((a, b) => a.saber - b.saber)) if (!puedeInvestigar(est, n.id)) investigar(est, n.id);
  // Edificios: prioridad fija, reservando algo de Ceniza para ofrendas
  const prioridad = ['biblioteca', 'mercado', 'fundicion', 'forja', 'hospicio', 'cereria', 'campanario', 'consistorio'] as const;
  for (let vueltas = 0; vueltas < 6; vueltas++) {
    let hecho = false;
    for (const id of prioridad) {
      if (puedeMejorar(est, id)) continue;
      if (id !== 'consistorio' && est.recursos.ceniza < 1500 && est.edificios[id] >= 3) continue;
      mejorarEdificio(est, id, ahora); hecho = true; break;
    }
    if (!hecho) {
      const bloqueados = EDIFICIOS.filter((d) => puedeMejorar(est, d.id) === 'Mejora antes el Consistorio.');
      if (bloqueados.length && !puedeMejorar(est, 'consistorio')) { mejorarEdificio(est, 'consistorio', ahora); continue; }
      break;
    }
  }
  // Forja: forjar si hay hierro de sobra y equipar lo mejor
  while (est.recursos.hierro > 600 && est.reliquias.length < 40) { if (typeof forjar(est, rng) === 'string') break; }
  const activos = est.banda.filter(Boolean) as string[];
  for (const tipo of ['arma', 'amuleto', 'sello'] as const) {
    const libres = est.reliquias.filter((r) => r.tipo === tipo).sort((a, b) => puntuacionReliquia(b) - puntuacionReliquia(a));
    activos.forEach((uid, i) => { if (libres[i]) equipar(est, libres[i].uid, uid); });
  }
  for (const r of est.reliquias.filter((x) => x.portador)) mejorarReliquia(est, r.uid);
  const sobrantes = est.reliquias.filter((r) => !r.portador).sort((a, b) => puntuacionReliquia(a) - puntuacionReliquia(b)).slice(0, Math.max(0, est.reliquias.length - 15));
  if (sobrantes.length) desmontar(est, sobrantes.map((r) => r.uid));
}

function gestionarEcos(est: Estado, rng: Rng, ahora: number) {
  // Pactos
  if (est.diario.pactoGratis) pactar(est, 'diario', rng, ahora);
  while (est.jugador.ambar >= 300 && est.ecos.length < 130) pactar(est, 'sangre10', rng, ahora);
  formacionAuto(est);
  // Fusiones con duplicados
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = ecoPorUid(est, uid);
    if (!e || puedeFusionar(est, e)) continue;
    const d = duplicados(est, e)[0];
    if (d) fusionar(est, e.uid, d.uid, plantilla(e.tid).canto.match(/savia|himno|muralla|cirio/) ? 'alba' : 'ceniza');
    else if ((est.items.esencia ?? 0) >= 8) fusionar(est, e.uid, null, 'ceniza');
  }
  // Ofrendas: los Ecos que no están en la banda alimentan a los que sí
  for (const uid of [...est.banda, ...est.reserva]) {
    const e = ecoPorUid(est, uid);
    if (!e || e.nivel >= nivelMax(e)) continue;
    const mats = est.ecos.filter((x) => !enFormacion(est, x.uid) && plantilla(x.tid).rareza !== 'L' && plantilla(x.tid).rareza !== 'E' && x.tid !== e.tid).slice(0, 6);
    if (mats.length && est.recursos.ceniza > 600) ofrendar(est, e.uid, mats.map((m) => m.uid));
  }
  if (est.ecos.length > 100) {
    const lib = est.ecos.filter((x) => !enFormacion(est, x.uid) && plantilla(x.tid).rareza === 'C').slice(0, 20);
    if (lib.length) liberar(est, lib.map((x) => x.uid));
  }
  formacionAuto(est);
}

function rito(est: Estado, rng: Rng) {
  while (est.rito && preguntaActual(est)) {
    const q = preguntaActual(est)!;
    const i = rng.chance(0.75) ? q.respuestas.findIndex((r) => r.valor >= 30) : rng.int(0, 2);
    responder(est, i);
  }
  if (!est.rito) return;
  const r = plantilla(est.rito.tid).rareza;
  if ((r === 'E' || r === 'L') && est.rito.confianza < 80 && (est.items.sello_sangre ?? 0) > 0) ofrecer(est, 'sello_sangre');
  else if (est.rito.confianza < 80 && (est.items.vela_sebo ?? 0) > 0) ofrecer(est, 'vela_sebo');
  sellarPacto(est, rng);
}

interface Registro { derrotas: number; combates: number; victoriasCap: Record<string, number> }

function jugarCampana(est: Estado, rng: Rng, ahora: number, reg: Registro) {
  let guardia = 0;
  while (est.campana && guardia++ < 200) {
    const c = est.campana;
    if (est.rito) { rito(est, rng); continue; }
    const enc = continuar(est);
    if (enc?.tipo === 'combate') {
      const vidaMedia = Object.values(c.hp).length ? Object.values(c.hp).reduce((a, b) => a + b, 0) : Infinity;
      if (enc.jefe && vidaMedia !== Infinity && (est.items.tonico ?? 0) > 0 && c.caidos.length) usarTonico(est);
      const comb = crearCombate(est);
      comb.resolverAuto();
      reg.combates++;
      const res = resolverCombate(est, comb, rng);
      if (!res.victoria) reg.derrotas++;
      if (res.fin?.victoria) reg.victoriasCap[res.fin.capitulo] = (reg.victoriasCap[res.fin.capitulo] ?? 0) + 1;
      continue;
    }
    if (enc) { resolverEvento(est, rng); continue; }
    // Elegir siguiente nodo
    const aqui = c.nodos[c.pos];
    const herido = c.caidos.length > 0;
    const opciones = aqui.vecinos.map((v) => {
      const n = c.nodos[v];
      let s = (n.x - aqui.x) * 30;
      if (!c.despejados.includes(v)) s += { combate: 3, elite: herido ? -4 : 3, cofre: 3, aldea: 3, santuario: herido ? 8 : 1, faro: 2, bastion: herido ? -2 : 5, campamento: -10 }[n.tipo];
      else s -= 2;
      if (c.heraldos.some((h) => h.nodo === v)) s -= herido ? 8 : 1;
      return { v, s: s + rng.next() };
    }).sort((a, b) => b.s - a.s);
    regenerarAliento(est, ahora);
    const r = mover(est, opciones[0].v, ahora);
    if (typeof r === 'string') {
      if ((est.items.elixir_aliento ?? 0) > 0 && r === 'Te falta Aliento.') { est.items.elixir_aliento!--; est.jugador.aliento = alientoMax(est); continue; }
      return; // sin Aliento: la campaña queda a medias hasta la próxima sesión
    }
  }
}

it('simulación de progresión completa', () => {
  const rng = new Rng(Number(process.env.SEMILLA ?? 20261205));
  const t0 = new Date('2026-12-01T08:00:00').getTime();
  const est = nuevoEstado('Bot', 'guardia', t0);
  const reg: Registro = { derrotas: 0, combates: 0, victoriasCap: {} };
  const hitos: string[] = [];
  let ahora = t0;
  let ultimoCap = '';
  let fallosSeguidos = 0;
  const DIAS = 30;
  for (let dia = 0; dia < DIAS; dia++) {
    for (let ses = 0; ses < 4; ses++) {
      ahora = t0 + dia * 24 * H + ses * 4 * H;
      actualizarDiario(est, ahora);
      recogerDiario(est);
      regenerarAliento(est, ahora);
      gestionarCiudad(est, rng, ahora);
      gestionarEcos(est, rng, ahora);
      // Campaña
      for (let intento = 0; intento < 2; intento++) {
        if (!est.campana) {
          const siguiente = CAPITULOS.find((cp) => !est.capitulos[cp.id].superado && capituloDesbloqueado(est, cp.id));
          let objetivo = siguiente?.id ?? CAPITULOS[CAPITULOS.length - 1].id;
          if (fallosSeguidos >= 2 && siguiente && siguiente.num > 1) objetivo = CAPITULOS[siguiente.num - 2].id;
          if (est.jugador.aliento < 10) break;
          iniciarCampana(est, objetivo, rng.int(1, 1e9));
          ultimoCap = objetivo;
        }
        const antes = { ...est.capitulos[ultimoCap] };
        jugarCampana(est, rng, ahora, reg);
        if (!est.campana) {
          const ahoraSup = est.capitulos[ultimoCap].superado;
          if (ahoraSup && !antes.superado) {
            hitos.push(`${capitulo(ultimoCap).nombre} (nv ${capitulo(ultimoCap).nivel}): día ${dia + 1}, sesión ${ses + 1} · jugador ${est.jugador.nivel} · poder ${poderBanda(est)} · banda ${[...est.banda, ...est.reserva].map((u) => ecoPorUid(est, u)).map((e) => e ? `${plantilla(e.tid).rareza}${e.nivel}${'*'.repeat(e.estrellas)}` : '-').join(' ')} · derrotas ${reg.derrotas}`);
            fallosSeguidos = 0;
          } else if (!ahoraSup) fallosSeguidos++;
          else if (fallosSeguidos >= 2) fallosSeguidos = 0;
        } else break;
      }
      // Duelos
      while (est.diario.tickets > 0) {
        const rv = rivales(est).sort((a, b) => a.poder - b.poder)[0];
        const comb = crearDuelo(est, rv, rng);
        if (typeof comb === 'string') break;
        comb.resolverAuto();
        resolverDuelo(est, rv, comb);
      }
      // Eclipse
      if (eclipseAbierto(est) && est.jugador.aliento >= 5 && !est.campana) {
        const comb = crearEclipse(est, rng, ahora);
        if (typeof comb !== 'string') { comb.resolverAuto(); resolverEclipse(est, comb, rng); }
      }
    }
    if (CAPITULOS.every((cp) => est.capitulos[cp.id].superado) && hitos.length === CAPITULOS.length && dia >= 13) break;
  }
  const banda = [...est.banda, ...est.reserva].map((u) => ecoPorUid(est, u)).filter(Boolean).map((e) => `${plantilla(e!.tid).nombre} ${e!.nivel}${'★'.repeat(e!.estrellas)}${e!.senda ? '(' + e!.senda + ')' : ''}`);
  console.log('\n=== Pacto de Ceniza III · simulación ===');
  for (const h of hitos) console.log('  ✔ ' + h);
  console.log(`  Capítulos: ${CAPITULOS.map((cp) => `${cp.id} ${est.capitulos[cp.id].estrellas.filter(Boolean).length}★`).join(' · ')}`);
  console.log(`  Jugador nivel ${est.jugador.nivel} · Ámbar ${est.jugador.ambar} · Ecos ${est.ecos.length} · reliquias ${est.reliquias.length}`);
  console.log(`  Combates ${reg.combates} · derrotas ${reg.derrotas} · coro máx ${est.stats.coroMax} · pactos por Rito ${est.stats.pactos}`);
  console.log(`  Duelos ${est.duelos.victorias}V/${est.duelos.derrotas}D (${est.duelos.puntos} pts) · Eclipse ciclo ${est.eclipse.ciclo} · daño total ${est.eclipse.danioTotal}`);
  console.log(`  Edificios: ${Object.entries(est.edificios).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  Investigado: ${est.investigado.length}/${INVESTIGACION.length} · Recursos: ${JSON.stringify(est.recursos)}`);
  console.log(`  Banda: ${banda.join(' | ')}`);
  console.log(`  Pactos disponibles: ${PACTOS.length}`);
}, 120000);
