import { describe, expect, it } from 'vitest';
import { CAPITULOS, ECOS, PITY_L, multOficio, resuena } from '../src/core/data';
import { Rng } from '../src/core/rng';
import { nuevoEstado, exportar, importar, alientoMax, darEco, hpEclipse } from '../src/core/state';
import { CombateTactico } from '../src/core/tactico';
import { bandaJugador, enemigo, opcionesJugador } from '../src/core/party';
import { crearCombate, encuentroNodo, generarMapa, iniciarCampana, mover, resolverCombate, resolverEvento, visibles, capitulo, continuar } from '../src/core/campana';
import { iniciarRito, ofrecer, preguntaActual, responder, sellarPacto } from '../src/core/rito';
import { costeMejora, equipar, forjar, investigar, mejorarEdificio, pendiente, recoger } from '../src/core/ciudad';
import { fusionar, ofrendar, pactar, liberar } from '../src/core/coleccion';
import { asignar, crearDuelo, crearEclipse, resolverDuelo, resolverEclipse, rivales } from '../src/core/meta';
import { nivelMax, statsEco } from '../src/core/stats';
import type { Estado } from '../src/core/types';

const T0 = new Date('2026-12-01T10:00:00').getTime();
const nuevo = () => nuevoEstado('Prueba', 'guardia', T0);

describe('reglas básicas', () => {
  it('resonancia del Coro y triángulo de oficios', () => {
    expect(resuena('llama', 'llama')).toBe(true);
    expect(resuena('llama', 'raiz')).toBe(true);
    expect(resuena('raiz', 'llama')).toBe(false);
    expect(resuena('sombra', 'alba')).toBe(true);
    expect(multOficio('campana', 'cadena')).toBeGreaterThan(1);
    expect(multOficio('cadena', 'campana')).toBeLessThan(1);
    expect(multOficio('vela', 'vela')).toBe(1);
  });

  it('partida nueva con banda inicial y recursos', () => {
    const est = nuevo();
    expect(est.banda.filter(Boolean)).toHaveLength(3);
    expect(est.recursos.ceniza).toBeGreaterThan(0);
    expect(est.jugador.aliento).toBe(alientoMax(est));
  });

  it('todos los Ecos tienen canto válido y 40 plantillas', () => {
    expect(ECOS).toHaveLength(40);
    expect(ECOS.filter((e) => e.nuevo)).toHaveLength(13);
  });
});

describe('combate táctico', () => {
  it('el Coro sube al encadenar afinidades que resuenan', () => {
    const est = nuevo();
    const aliados = bandaJugador(est);
    const c = new CombateTactico(aliados, [enemigo('espantajo', 1, 0)], new Rng(1));
    // espantajo (raíz) → rata (llama)? raíz→marea, no resuena; rata (llama) → espantajo (raíz) sí.
    const rata = aliados.find((u) => u.tid === 'rata_hollin')!;
    const esp = aliados.find((u) => u.tid === 'espantajo')!;
    expect(c.previsualizarCoro([rata.id, esp.id])).toEqual([0, 1]);
    expect(c.previsualizarCoro([esp.id, rata.id])).toEqual([0, 0]);
  });

  it('atacar da Brasa y el combate termina en victoria contra enemigos débiles', () => {
    const est = nuevo();
    const c = new CombateTactico(bandaJugador(est), [enemigo('rata_hollin', 1, 0), enemigo('farolillo', 1, 1)], new Rng(7), opcionesJugador(est));
    const brasa0 = c.brasa;
    c.jugarRonda(c.activos(0).map((u) => ({ actor: u.id, tipo: 'ataque' as const })));
    expect(c.brasa).toBeGreaterThan(brasa0);
    c.resolverAuto();
    expect(c.estado).toBe('victoria');
  });

  it('atar interrumpe la carga de un jefe', () => {
    const est = nuevo();
    const jefe = enemigo('jefe_rey_espantajos', 1, 0, true);
    const c = new CombateTactico(bandaJugador(est), [jefe], new Rng(3), { brasaInicial: 10 });
    c.ronda = 3; c.planificarEnemigos();
    expect(c.intencionDe(jefe.id)?.tipo).toBe('carga');
    jefe.atado = true;
    const ev = c.jugarRonda([]);
    expect(ev.some((e) => e.t === 'pierde' && e.id === jefe.id)).toBe(true);
    expect(jefe.cargado).toBe(false);
  });

  it('en una emboscada los enemigos actúan antes', () => {
    const est = nuevo();
    const c = new CombateTactico(bandaJugador(est), [enemigo('lobo_ceniza', 5, 0)], new Rng(5), { emboscada: true });
    const ev = c.jugarRonda([]);
    const primerTurno = ev.find((e) => e.t === 'turno') as { id: string };
    expect(primerTurno.id).toBe('x0');
  });

  it('es determinista con la misma semilla', () => {
    const jugar = () => {
      const est = nuevo();
      const c = new CombateTactico(bandaJugador(est), [enemigo('lobo_ceniza', 4, 0), enemigo('tuercas', 4, 1)], new Rng(99), opcionesJugador(est));
      return JSON.stringify(c.resolverAuto());
    };
    expect(jugar()).toBe(jugar());
  });
});

describe('campaña', () => {
  it('el mapa es conexo y termina en el Bastión', () => {
    for (const cap of CAPITULOS) {
      const nodos = generarMapa(cap, new Rng(cap.num * 11));
      const vistos = new Set([0]);
      const cola = [0];
      while (cola.length) for (const v of nodos[cola.shift()!].vecinos) if (!vistos.has(v)) { vistos.add(v); cola.push(v); }
      expect(vistos.size).toBe(nodos.length);
      expect(nodos[nodos.length - 1].tipo).toBe('bastion');
      expect(nodos.some((n) => n.tipo === 'santuario')).toBe(true);
    }
  });

  it('moverse cuesta Aliento, revela el mapa y abre encuentros', () => {
    const est = nuevo();
    expect(iniciarCampana(est, 'caminos', 1234)).toBeNull();
    const c = est.campana!;
    expect(c.heraldos.length).toBe(capitulo('caminos').heraldos);
    const vis0 = visibles(c).size;
    const a0 = est.jugador.aliento;
    const destino = c.nodos[0].vecinos[0];
    const enc = mover(est, destino, T0);
    expect(typeof enc).not.toBe('string');
    expect(est.jugador.aliento).toBe(a0 - 1);
    expect(visibles(c).size).toBeGreaterThan(vis0);
    expect(c.encuentro?.tipo).toBe('combate');
    expect(mover(est, c.nodos[destino].vecinos[0], T0)).toBe('Resuelve antes lo que tienes delante.');
  });

  it('el capítulo 1 se puede completar con una banda fuerte', () => {
    const est = nuevo();
    for (const e of est.ecos) e.nivel = 15;
    est.jugador.nivel = 15;
    est.jugador.aliento = 99;
    iniciarCampana(est, 'caminos', 42);
    const rng = new Rng(8);
    let pasos = 0;
    while (est.campana && pasos++ < 60) {
      const c = est.campana;
      est.rito = null;
      const enc = continuar(est);
      if (enc?.tipo === 'combate') {
        const comb = crearCombate(est);
        comb.resolverAuto();
        resolverCombate(est, comb, rng);
        continue;
      }
      if (enc) { resolverEvento(est, rng); continue; }
      // avanza hacia la derecha
      const sig = [...c.nodos[c.pos].vecinos].sort((a, b) => c.nodos[b].x - c.nodos[a].x)[0];
      est.jugador.aliento = 99;
      mover(est, sig, T0);
    }
    expect(est.campana).toBeNull();
    expect(est.capitulos.caminos.superado).toBe(true);
    expect(est.capitulos.caminos.estrellas[0]).toBe(true);
  });

  it('encuentroNodo es estable para el mismo nodo', () => {
    const est = nuevo();
    iniciarCampana(est, 'caminos', 77);
    est.campana!.pos = est.campana!.nodos[0].vecinos[0];
    expect(JSON.stringify(encuentroNodo(est))).toBe(JSON.stringify(encuentroNodo(est)));
  });
});

describe('Rito del Pacto', () => {
  it('las respuestas cambian la confianza y el Sello asegura el pacto', () => {
    const est = nuevo();
    iniciarRito(est, 'lobo_ceniza', 5, 'campana', new Rng(1));
    const c0 = est.rito!.confianza;
    const q = preguntaActual(est)!;
    const mejor = q.respuestas.findIndex((r) => r.valor >= 30);
    responder(est, mejor);
    expect(est.rito!.confianza).toBe(Math.min(100, c0 + 30));
    expect(ofrecer(est, 'sello_sangre')).toBeNull();
    expect(est.rito!.confianza).toBe(100);
    const n = est.ecos.length;
    const eco = sellarPacto(est, new Rng(2));
    expect(typeof eco).toBe('object');
    expect(est.ecos.length).toBe(n + 1);
    expect(est.rito).toBeNull();
  });
});

describe('ciudad', () => {
  it('produce con el tiempo y el almacén tiene tope', () => {
    const est = nuevo();
    const p1 = pendiente(est, T0 + 3600000);
    expect(p1.ceniza).toBe(60);
    const p24 = pendiente(est, T0 + 24 * 3600000);
    expect(p24.ceniza).toBe(60 * 8);
    recoger(est, T0 + 3600000);
    expect(pendiente(est, T0 + 3600000).ceniza).toBe(0);
  });

  it('ningún edificio supera al Consistorio', () => {
    const est = nuevo();
    est.recursos = { ceniza: 1e6, hierro: 1e6, cera: 1e6, saber: 1e6 };
    expect(mejorarEdificio(est, 'mercado', T0)).toBe('Mejora antes el Consistorio.');
    const c = costeMejora(est, 'consistorio');
    expect(mejorarEdificio(est, 'consistorio', T0)).toBeNull();
    expect(est.recursos.ceniza).toBe(1e6 - (c.ceniza ?? 0));
    expect(mejorarEdificio(est, 'mercado', T0)).toBeNull();
    expect(est.edificios.mercado).toBe(2);
  });

  it('investigar requiere Biblioteca y la rama anterior', () => {
    const est = nuevo();
    est.recursos = { ceniza: 1e6, hierro: 1e6, cera: 1e6, saber: 1e6 };
    expect(investigar(est, 'filo_templado')).toBe('Necesitas una Biblioteca.');
    est.edificios.biblioteca = 1;
    expect(investigar(est, 'coro_resonante')).toBe('Investiga antes el anterior.');
    expect(investigar(est, 'filo_templado')).toBeNull();
    expect(investigar(est, 'coro_resonante')).toBeNull();
  });

  it('las reliquias se equipan una por tipo y suben las estadísticas', () => {
    const est = nuevo();
    est.recursos.hierro = 1e5; est.recursos.ceniza = 1e5;
    const eco = est.ecos[0];
    const antes = statsEco(est, eco).st.atk;
    const r = forjar(est, new Rng(4), 'arma');
    if (typeof r === 'string') throw new Error(r);
    equipar(est, r.uid, eco.uid);
    expect(statsEco(est, eco).st.atk).toBeGreaterThan(antes);
    const r2 = forjar(est, new Rng(5), 'arma');
    if (typeof r2 === 'string') throw new Error(r2);
    equipar(est, r2.uid, eco.uid);
    expect(est.reliquias.filter((x) => x.portador === eco.uid)).toHaveLength(1);
  });
});

describe('colección', () => {
  it('el Pacto de Sangre garantiza un Legendario a las 60 tiradas', () => {
    const est = nuevo();
    est.jugador.ambar = 1e6;
    let legendarios = 0;
    for (let i = 0; i < PITY_L; i++) {
      const r = pactar(est, 'sangre', new Rng(1000 + i), T0);
      if (typeof r === 'string') throw new Error(r);
      if (r.ecos.some((e) => ECOS.find((p) => p.id === e.tid)!.rareza === 'L')) legendarios++;
    }
    expect(legendarios).toBeGreaterThanOrEqual(1);
  });

  it('el pacto ×10 trae al menos un Épico', () => {
    const est = nuevo();
    est.jugador.ambar = 270;
    const r = pactar(est, 'sangre10', new Rng(3), T0);
    if (typeof r === 'string') throw new Error(r);
    expect(r.ecos).toHaveLength(10);
    expect(r.ecos.some((e) => 'EL'.includes(ECOS.find((p) => p.id === e.tid)!.rareza))).toBe(true);
  });

  it('el pacto gratis solo una vez al día', () => {
    const est = nuevo();
    expect(typeof pactar(est, 'diario', new Rng(1), T0)).toBe('object');
    expect(pactar(est, 'diario', new Rng(1), T0)).toBe('Ya has hecho el pacto de hoy.');
  });

  it('ofrenda, fusión con senda y liberación', () => {
    const est = nuevo();
    est.recursos.ceniza = 1e6;
    const obj = est.ecos[0];
    const mat = darEco(est, 'rata_hollin', 5);
    const r = ofrendar(est, obj.uid, [mat.uid]);
    expect(typeof r).toBe('object');
    obj.nivel = nivelMax(obj);
    const dup = darEco(est, obj.tid, 1);
    expect(fusionar(est, obj.uid, dup.uid)).toBe('Elige una senda: Alba o Ceniza.');
    const atkAntes = statsEco(est, obj).st.atk;
    expect(fusionar(est, obj.uid, dup.uid, 'ceniza')).toBeNull();
    expect(obj.estrellas).toBe(1);
    expect(obj.senda).toBe('ceniza');
    expect(statsEco(est, obj).st.atk).toBeGreaterThan(atkAntes);
    const sobra = darEco(est, 'farolillo', 3);
    const lib = liberar(est, [sobra.uid]);
    expect(typeof lib).toBe('object');
  });

  it('asignar intercambia huecos de la formación', () => {
    const est = nuevo();
    const [a, b] = est.banda;
    asignar(est, 'banda', 0, b);
    expect(est.banda[0]).toBe(b);
    expect(est.banda[1]).toBe(a);
  });
});

describe('duelos y Eclipse', () => {
  it('los rivales son estables y el duelo gasta un ticket', () => {
    const est = nuevo();
    expect(JSON.stringify(rivales(est))).toBe(JSON.stringify(rivales(est)));
    const r = rivales(est)[0];
    const t = est.diario.tickets;
    const comb = crearDuelo(est, r, new Rng(1));
    if (typeof comb === 'string') throw new Error(comb);
    expect(est.diario.tickets).toBe(t - 1);
    comb.resolverAuto();
    const res = resolverDuelo(est, r, comb);
    expect(res.ceniza).toBeGreaterThan(0);
  });

  it('el Eclipse conserva la vida entre intentos', () => {
    const est = nuevo();
    est.capitulos.caminos.superado = true;
    for (const e of est.ecos) e.nivel = 20;
    const comb = crearEclipse(est, new Rng(1), T0);
    if (typeof comb === 'string') throw new Error(comb);
    comb.resolverAuto();
    const res = resolverEclipse(est, comb, new Rng(2));
    expect(res.danio).toBeGreaterThan(0);
    expect(est.eclipse.hpRestante).toBe(hpEclipse(1) - res.danio);
  });
});

describe('guardado', () => {
  it('exportar e importar conservan la partida', () => {
    const est: Estado = nuevo();
    est.recursos.ceniza = 4321;
    const copia = importar(exportar(est))!;
    expect(copia.recursos.ceniza).toBe(4321);
    expect(copia.jugador.nombre).toBe('Prueba');
    expect(importar('basura')).toBeNull();
  });
});
