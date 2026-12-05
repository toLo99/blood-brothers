import { borrar, cargar, guardar } from '../core/state';
import type { Estado } from '../core/types';

export type Pantalla =
  | 'titulo' | 'inicio' | 'campana' | 'mapa' | 'ciudad' | 'investigacion' | 'reliquias' | 'banda' | 'ecos' | 'pactos'
  | 'tienda' | 'duelos' | 'eclipse' | 'bestiario' | 'historia' | 'ajustes' | 'mas';

const almacen = (() => {
  try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; }
  catch {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  }
})();

export const app = {
  est: cargar(almacen) as Estado | null,
  pantalla: 'titulo' as Pantalla,
  render: () => {},
  guardar() { if (this.est) guardar(this.est, almacen); },
  ir(p: Pantalla) { this.pantalla = p; window.scrollTo(0, 0); this.render(); },
  /** Guarda y repinta tras una acción. */
  hecho() { this.guardar(); this.render(); },
  borrarPartida() { borrar(almacen); this.est = null; this.ir('titulo'); },
};

export function E(): Estado {
  if (!app.est) throw new Error('Sin partida');
  return app.est;
}
