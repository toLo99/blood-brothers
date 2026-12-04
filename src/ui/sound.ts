import { app } from './app';

/** Efectos de sonido sintetizados con WebAudio (sin archivos externos). */
let ctx: AudioContext | null = null;

type Efecto = 'golpe' | 'critico' | 'habilidad' | 'victoria' | 'derrota' | 'pacto' | 'legendario' | 'click' | 'paso';

const NOTAS: Record<Efecto, [number, number, OscillatorType, number][]> = {
  // [frecuencia, inicio(s), forma, duración]
  golpe: [[140, 0, 'square', 0.06]],
  critico: [[220, 0, 'sawtooth', 0.05], [110, 0.05, 'square', 0.08]],
  habilidad: [[520, 0, 'triangle', 0.08], [780, 0.07, 'triangle', 0.1]],
  victoria: [[392, 0, 'triangle', 0.15], [523, 0.15, 'triangle', 0.15], [659, 0.3, 'triangle', 0.3]],
  derrota: [[300, 0, 'sine', 0.25], [220, 0.25, 'sine', 0.25], [160, 0.5, 'sine', 0.4]],
  pacto: [[330, 0, 'sine', 0.2], [495, 0.12, 'sine', 0.25]],
  legendario: [[523, 0, 'triangle', 0.2], [659, 0.15, 'triangle', 0.2], [784, 0.3, 'triangle', 0.2], [1046, 0.45, 'triangle', 0.5]],
  click: [[660, 0, 'sine', 0.03]],
  paso: [[90, 0, 'sine', 0.12]],
};

export function sonido(e: Efecto) {
  if (!app.est?.ajustes.sonido) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [f, ini, forma, dur] of NOTAS[e]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = forma; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + ini);
      g.gain.exponentialRampToValueAtTime(0.08, t0 + ini + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
    }
  } catch { /* sin audio */ }
}
