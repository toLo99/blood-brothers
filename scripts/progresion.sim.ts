import { it } from 'vitest';
import { ZONAS } from '../src/core/data';
import { avanzar, iniciarExpedicion, resolverCautivo, zonaDesbloqueada } from '../src/core/expedition';
import { liberar, ofrendar } from '../src/core/forge';
import { invocar } from '../src/core/gacha';
import { formacionAuto } from '../src/core/meta';
import { Rng } from '../src/core/rng';
import { enFormacion, recogerDiario, actualizarDiario } from '../src/core/state';
import { nuevoEstado } from '../src/core/state';
import { poderBanda } from '../src/core/stats';

it('progresión', () => {
  for (const clase of ['guardia', 'verdugo', 'peregrino']) {
    const est = nuevoEstado('Bot', clase, 0);
    const rng = new Rng(7);
    let t = 0, exps = 0;
    const log: string[] = [];
    while (exps < 400 && est.zonasSuperadas.length < ZONAS.length) {
      const z = [...ZONAS].reverse().find((z) => zonaDesbloqueada(est, z.id))!;
      if (est.jugador.aliento < z.pasos + 3) { t += 60 * 60 * 1000; est.jugador.aliento = Math.min(est.jugador.aliento + 20, 999); }
      if (t % (24*3600e3) < 3600e3) { actualizarDiario(est, t); recogerDiario(est); }
      iniciarExpedicion(est, z.id, rng.int(1, 1e9)); exps++;
      while (est.expedicion) {
        if (est.expedicion.cautivo) resolverCautivo(est, (est.items.vela_sebo ?? 0) > 0 ? 'vela_sebo' : null, rng);
        const r = avanzar(est, rng.int(0, est.expedicion.opciones.length - 1), t);
        if (typeof r === 'string') { est.expedicion = null; break; }
        if (r.zonaSuperada && r.primeraVez) log.push(`${z.id}:exp${exps}:nv${est.jugador.nivel}:poder${poderBanda(est)}`);
      }
      while (est.jugador.ambar >= 30 && typeof invocar(est, 'sangre', rng) !== 'string');
      while (est.jugador.ceniza > 3000 && typeof invocar(est, 'hueso', rng) !== 'string');
      formacionAuto(est);
      for (const uid of [...est.banda]) {
        if (!uid) continue;
        const fodder = est.ecos.filter((e) => !enFormacion(est, e.uid)).sort((a,b)=>a.nivel-b.nivel).slice(0, 5).map((e) => e.uid);
        if (fodder.length >= 3) ofrendar(est, uid, fodder);
      }
      formacionAuto(est);
      if (est.ecos.length > 100) { const sobran = est.ecos.filter((e) => !enFormacion(est, e.uid)).sort((a,b)=>a.nivel-b.nivel).slice(0, 40).map(e=>e.uid); liberar(est, sobran); }
    }
    console.log(clase, 'expediciones', exps, 'nivel', est.jugador.nivel, 'ecos', est.ecos.length, '\n  ' + log.join('\n  '));
  }
});
