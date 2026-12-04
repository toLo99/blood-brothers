import { describe, expect, it } from 'vitest';
import { ALIENTO_MAX, ALIENTO_REGEN_MS, ECOS, PITY_L, ZONAS, multAfinidad } from '../src/core/data';
import { simularCombate } from '../src/core/battle';
import { avanzar, iniciarExpedicion, resolverCautivo, zonaDesbloqueada } from '../src/core/expedition';
import { fusionar, liberar, ofrendar, templar } from '../src/core/forge';
import { invocar } from '../src/core/gacha';
import { asignar, atacarPlaga, comprar, luchaArena, rivales } from '../src/core/meta';
import { bandaJugador, enemigo } from '../src/core/party';
import { Rng } from '../src/core/rng';
import { cargar, darEco, exportar, gastarAliento, guardar, importar, nuevoEstado, regenerarAliento, xpEco } from '../src/core/state';
import { nivelMax, statsEco } from '../src/core/stats';

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
const T0 = 1_700_000_000_000;

describe('datos', () => {
  it('ids únicos y habilidades válidas', () => {
    const ids = ECOS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const z of ZONAS) for (const t of [...z.enemigos, z.jefe]) expect(() => enemigo(t, 1, 0)).not.toThrow();
  });
  it('ciclo de afinidades', () => {
    expect(multAfinidad('llama', 'raiz')).toBe(1.5);
    expect(multAfinidad('raiz', 'llama')).toBe(0.75);
    expect(multAfinidad('sombra', 'alba')).toBeGreaterThan(1);
  });
});

describe('estado', () => {
  it('partida nueva, guardado y carga', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    expect(est.ecos.length).toBe(3);
    expect(est.banda.filter(Boolean).length).toBe(3);
    const mem = new Mem();
    guardar(est, mem);
    expect(cargar(mem)).toEqual(est);
    expect(importar(exportar(est))).toEqual(est);
    expect(importar('basura')).toBeNull();
  });
  it('el Aliento se regenera con el tiempo y no pasa del máximo', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    expect(gastarAliento(est, 10, T0)).toBe(true);
    regenerarAliento(est, T0 + ALIENTO_REGEN_MS * 4 + 10);
    expect(est.jugador.aliento).toBe(ALIENTO_MAX(1) - 6);
    regenerarAliento(est, T0 + ALIENTO_REGEN_MS * 1000);
    expect(est.jugador.aliento).toBe(ALIENTO_MAX(1));
  });
  it('xp de Eco respeta el nivel máximo', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    const e = darEco(est, 'rata_hollin');
    xpEco(e, 10_000_000);
    expect(e.nivel).toBe(nivelMax(e));
  });
});

describe('combate', () => {
  it('es determinista con la misma semilla', () => {
    const est = nuevoEstado('Ana', 'hoja', T0);
    const en = [enemigo('rata_hollin', 2, 0), enemigo('musgoso', 2, 1)];
    const a = simularCombate(bandaJugador(est), en, new Rng(42));
    const b = simularCombate(bandaJugador(est), en, new Rng(42));
    expect(a).toEqual(b);
    expect(a.eventos.at(-1)).toEqual({ t: 'fin', victoria: a.victoria });
  });
  it('una banda inicial gana a enemigos débiles casi siempre', () => {
    const est = nuevoEstado('Ana', 'verdugo', T0);
    let v = 0;
    for (let i = 0; i < 100; i++) if (simularCombate(bandaJugador(est), [enemigo('rata_hollin', 1, 0)], new Rng(i)).victoria) v++;
    expect(v).toBeGreaterThan(95);
  });
  it('entran reservas cuando cae un activo', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    const r = darEco(est, 'musgoso', 5);
    asignar(est, 'reserva', 0, r.uid);
    const jefe = enemigo('jefe_niebla', 40, 0, true);
    const res = simularCombate(bandaJugador(est), [jefe], new Rng(1));
    expect(res.victoria).toBe(false);
    expect(res.eventos.some((e) => e.t === 'entra' && e.id === r.uid)).toBe(true);
  });
});

describe('expedición', () => {
  it('se puede completar la primera zona y desbloquea la segunda', () => {
    let superada = false;
    for (let semilla = 1; semilla < 30 && !superada; semilla++) {
      const est = nuevoEstado('Ana', 'guardia', T0);
      est.jugador.aliento = 999;
      iniciarExpedicion(est, 'arrabal', semilla);
      for (let i = 0; i < 20 && est.expedicion; i++) {
        if (est.expedicion.cautivo) resolverCautivo(est, null);
        const r = avanzar(est, 0, T0);
        if (typeof r === 'string') throw new Error(r);
        if (r.zonaSuperada) { superada = true; expect(zonaDesbloqueada(est, 'campanarios')).toBe(true); }
      }
    }
    expect(superada).toBe(true);
  });
  it('gasta Aliento y bloquea sin él', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    iniciarExpedicion(est, 'arrabal', 5);
    est.jugador.aliento = 0;
    expect(avanzar(est, 0, T0)).toBe('No te queda Aliento suficiente.');
  });
  it('vela de plata captura siempre', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    iniciarExpedicion(est, 'arrabal', 5);
    est.expedicion!.cautivo = { tid: 'musgoso', nivel: 3 };
    const n = est.ecos.length;
    expect(resolverCautivo(est, 'vela_plata')).toBe(true);
    expect(est.ecos.length).toBe(n + 1);
    expect(est.items.vela_plata).toBe(0);
  });
  it('zonas bloqueadas', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    expect(iniciarExpedicion(est, 'canales')).toBe('Zona bloqueada.');
  });
});

describe('pactos', () => {
  it('cobra y entrega Ecos', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    const r = invocar(est, 'hueso', new Rng(3));
    expect(Array.isArray(r)).toBe(true);
    expect(est.jugador.ceniza).toBe(400);
    expect(invocar(est, 'hueso', new Rng(3))).toMatch(/suficiente/);
  });
  it('garantía de legendario y de épico en ×10', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    est.jugador.ambar = 1e6;
    let legend = 0;
    for (let i = 0; i < PITY_L; i++) {
      const r = invocar(est, 'sangre', new Rng(1000 + i)) as ReturnType<typeof darEco>[];
      legend += r.filter((e) => ECOS.find((x) => x.id === e.tid)!.rareza === 'L').length;
    }
    expect(legend).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) {
      const r = invocar(est, 'sangre10', new Rng(i)) as ReturnType<typeof darEco>[];
      if (typeof r === 'string') break;
      expect(r.some((e) => ['E', 'L'].includes(ECOS.find((x) => x.id === e.tid)!.rareza))).toBe(true);
    }
  });
});

describe('forja', () => {
  it('ofrenda, fusión, templado y liberar', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    est.jugador.ceniza = 1e6;
    const a = darEco(est, 'lobo_ceniza');
    const f1 = darEco(est, 'rata_hollin'); const f2 = darEco(est, 'brasero');
    const r = ofrendar(est, a.uid, [f1.uid, f2.uid]);
    expect(typeof r).toBe('object');
    expect(a.nivel).toBeGreaterThan(1);
    expect(est.ecos.find((e) => e.uid === f1.uid)).toBeUndefined();
    const dup = darEco(est, 'lobo_ceniza');
    expect(fusionar(est, a.uid, dup.uid)).toMatch(/nivel máximo/);
    xpEco(a, 1e9);
    const antes = statsEco(a).atk;
    expect(fusionar(est, a.uid, dup.uid)).toBeNull();
    expect(a.estrellas).toBe(1);
    expect(statsEco(a).atk).toBeGreaterThan(antes);
    est.items.cristal_atk = 1;
    expect(templar(est, a.uid, 'cristal_atk')).toBeNull();
    expect(a.templado.atk).toBe(3);
    expect(templar(est, a.uid, 'cristal_atk')).toMatch(/No te quedan/);
    const enBanda = est.banda[0]!;
    expect(liberar(est, [enBanda])).toMatch(/banda/);
  });
});

describe('meta', () => {
  it('tienda', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    expect(comprar(est, 'vela_sebo', 'ceniza', 2)).toBeNull();
    expect(est.items.vela_sebo).toBe(5);
    expect(comprar(est, 'vela_plata', 'ceniza')).toMatch(/moneda/);
  });
  it('arena consume desafíos', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    const rv = rivales(est, T0);
    expect(rv).toHaveLength(3);
    expect(rv[0].poder).toBeLessThan(rv[2].poder);
    for (let i = 0; i < 5; i++) expect(typeof luchaArena(est, rv[0], new Rng(i))).toBe('object');
    expect(luchaArena(est, rv[0], new Rng(9))).toMatch(/desafíos/);
  });
  it('la Plaga conserva su vida entre ataques', () => {
    const est = nuevoEstado('Ana', 'guardia', T0);
    const hp0 = est.plaga.hpRestante;
    const r = atacarPlaga(est, new Rng(1), T0);
    expect(typeof r).toBe('object');
    expect(est.plaga.hpRestante).toBe(hp0 - (r as { danio: number }).danio);
    expect(est.plaga.hpRestante).toBeLessThan(hp0);
  });
});
