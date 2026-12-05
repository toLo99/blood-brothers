import { RAREZAS, TEMPERAMENTOS } from './data';
import { Rng } from './rng';
import { darEco, gastarItem, investigado, LIMITE_ECOS } from './state';
import { plantilla } from './stats';
import type { Eco, Estado, Rareza, RitoEnCurso, Temperamento } from './types';

/**
 * El Rito del Pacto: tras vencer a un Eco (o en una aldea) puedes hablar con él.
 * Dos preguntas según su temperamento; cada respuesta sube o baja su confianza.
 * Después puedes ofrecerle algo y, al final, la confianza es la probabilidad de que se una.
 */

interface Respuesta { texto: string; valor: number }
interface Pregunta { texto: string; respuestas: Respuesta[] }

const P = (texto: string, buena: string, media: string, mala: string): Pregunta => ({
  texto, respuestas: [{ texto: buena, valor: 30 }, { texto: media, valor: 5 }, { texto: mala, valor: -20 }],
});

export const BANCO: Record<Temperamento, Pregunta[]> = {
  melancolico: [
    P('¿Recuerdas a alguien que ya no está?', 'Cada día. Por eso sigo caminando.', 'A veces, cuando llueve.', 'Lo pasado, pasado está.'),
    P('La luz que buscas… ¿para quién es?', 'Para los que se quedaron a oscuras.', 'Para mi ciudad, supongo.', 'Para quien mejor la pague.'),
    P('Si voy contigo, ¿me dejarás descansar algún día?', 'Te lo prometo. Y cumplo mis promesas.', 'Cuando todo acabe, quizá.', 'Descansarás cuando yo lo diga.'),
    P('¿Tú también la oyes? La campana que ya no suena.', 'La oigo. Y la echo de menos.', 'No oigo nada, lo siento.', 'Mejor así; hacía mucho ruido.'),
  ],
  colerico: [
    P('¿Por qué debería seguir a alguien como tú?', 'Porque acabo de vencerte.', 'Porque juntos llegaremos más lejos.', 'Por favor… te lo ruego.'),
    P('Dime la verdad: ¿me tienes miedo?', 'Un poco. Y aun así sigo aquí.', 'Ninguno.', 'Muchísimo. No me hagas daño.'),
    P('¿Qué harás con quien robó el sol?', 'Romperle la hoz.', 'Hablar con él primero.', 'Nada. No es asunto mío.'),
    P('Pelea conmigo otra vez. Ahora mismo.', 'Cuando quieras, pero después de la batalla de verdad.', 'Ya lo hicimos. Te gané.', 'No quiero problemas.'),
  ],
  vanidoso: [
    P('¿Has visto alguna vez algo tan hermoso como yo?', 'Nunca. Y he visto el alba.', 'Alguna cosa, sí.', 'He visto espantapájaros más apuestos.'),
    P('Si me uno, ¿cantarán canciones sobre mí?', 'Escribiré la primera yo.', 'Si hacemos algo digno de cantarse.', 'Nadie canta sobre los Ecos.'),
    P('¿Dónde me pondrás en la batalla?', 'Delante, donde todos te vean.', 'Donde haga falta.', 'Detrás, que estorbas.'),
    P('Mi nombre. ¿Lo recordarás?', 'Lo grabaré en la campana mayor.', 'Lo intentaré.', '¿Tenías nombre?'),
  ],
  curioso: [
    P('¿Qué hay más allá de la Niebla?', 'No lo sé. Vamos a averiguarlo juntos.', 'Más niebla, supongo.', 'No me interesa.'),
    P('Te cambio un secreto por otro.', 'Trato hecho. Empiezo yo.', 'No tengo secretos.', 'Guárdate los tuyos.'),
    P('¿Por qué crees que el sol volvió roto?', 'Alguien lo rompió a propósito. Quiero saber quién.', 'Mala suerte.', 'Da igual, mientras alumbre.'),
    P('¿Me dejarás leer tus mapas?', 'Te dejaré dibujarlos.', 'Algunos.', 'Ni hablar.'),
  ],
};

const MOD_RAREZA: Record<Rareza, number> = { C: 15, R: 0, E: -15, L: -30 };
const SALUDO: Record<Temperamento, string> = {
  melancolico: 'te mira en silencio, como quien espera una mala noticia.',
  colerico: 'escupe al suelo y se cruza de brazos.',
  vanidoso: 'se arregla el polvo de los hombros antes de mirarte.',
  curioso: 'ladea la cabeza y te rodea despacio.',
};

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export function confianzaInicial(est: Estado, tid: string): number {
  return Math.max(5, 10 + MOD_RAREZA[plantilla(tid).rareza] + (investigado(est, 'lengua_ecos') ? 10 : 0));
}

export function iniciarRito(est: Estado, tid: string, nivel: number, origen: RitoEnCurso['origen'], rng: Rng): RitoEnCurso {
  const t = plantilla(tid).temperamento;
  const idx = BANCO[t].map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = rng.int(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  est.rito = { tid, nivel, confianza: confianzaInicial(est, tid), paso: 0, preguntas: idx.slice(0, 2), ofrenda: false, origen };
  return est.rito;
}

export function saludoRito(r: RitoEnCurso): string {
  const p = plantilla(r.tid);
  return `${p.nombre} ${SALUDO[p.temperamento]}`;
}

export interface PreguntaVista { texto: string; respuestas: Respuesta[]; mejor: number | null }

/** Pregunta actual con las respuestas ya barajadas (orden estable por Eco y pregunta). */
export function preguntaActual(est: Estado): PreguntaVista | null {
  const r = est.rito;
  if (!r || r.paso >= r.preguntas.length) return null;
  const q = BANCO[plantilla(r.tid).temperamento][r.preguntas[r.paso]];
  const rot = hash(r.tid + r.paso + r.preguntas[r.paso]) % 3;
  const res = [...q.respuestas.slice(rot), ...q.respuestas.slice(0, rot)];
  const mejor = investigado(est, 'intuicion') ? res.findIndex((x) => x.valor >= 30) : null;
  return { texto: q.texto, respuestas: res, mejor };
}

export function responder(est: Estado, i: number): { valor: number; reaccion: string } | null {
  const q = preguntaActual(est);
  const r = est.rito;
  if (!q || !r || !q.respuestas[i]) return null;
  const v = q.respuestas[i].valor;
  r.confianza = Math.max(0, Math.min(100, r.confianza + v));
  r.paso++;
  const nombre = plantilla(r.tid).nombre;
  const reaccion = v >= 30 ? `${nombre} da un paso hacia ti.` : v > 0 ? `${nombre} se lo piensa.` : `${nombre} retrocede, desconfiado.`;
  return { valor: v, reaccion };
}

export const valorVela = (est: Estado) => (investigado(est, 'velas_votivas') ? 35 : 20);

export function ofrecer(est: Estado, item: 'vela_sebo' | 'sello_sangre'): string | null {
  const r = est.rito;
  if (!r) return 'No hay ningún Rito.';
  if (r.ofrenda) return 'Ya le has ofrecido algo.';
  if (!gastarItem(est, item)) return 'No te queda.';
  r.ofrenda = true;
  r.confianza = item === 'sello_sangre' ? 100 : Math.min(100, r.confianza + valorVela(est));
  return null;
}

/** Tirada final. Devuelve el Eco si acepta, null si se marcha. */
export function sellarPacto(est: Estado, rng: Rng): Eco | null | string {
  const r = est.rito;
  if (!r) return 'No hay ningún Rito.';
  if (est.ecos.length >= LIMITE_ECOS) return `Tu banda está llena (${LIMITE_ECOS} Ecos). Libera alguno antes.`;
  est.rito = null;
  if (rng.next() * 100 >= r.confianza) return null;
  est.stats.pactos++;
  return darEco(est, r.tid, nivelPacto(r.nivel));
}

/** Un Eco recién pactado pierde parte de su fuerza al cambiar de bando. */
export const nivelPacto = (nivelEnemigo: number) => Math.max(1, Math.floor(nivelEnemigo * 0.5));

export function abandonarRito(est: Estado) { est.rito = null; }

export const nombreTemperamento = (t: Temperamento) => TEMPERAMENTOS[t].nombre;
export const xpOfrendaRito = (tid: string) => RAREZAS[plantilla(tid).rareza].xpOfrenda;
