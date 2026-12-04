import type { Afinidad, ClaseCustodio, Habilidad, ItemDef, ItemId, PlantillaEco, Rareza, Stats, Zona } from './types';

const s = (hp: number, atk: number, def: number, agi: number, sab: number): Stats => ({ hp, atk, def, agi, sab });

export const AFINIDADES: Record<Afinidad, { nombre: string; color: string; color2: string; icono: string }> = {
  llama:  { nombre: 'Llama',  color: '#e2553b', color2: '#5a1408', icono: '🜂' },
  marea:  { nombre: 'Marea',  color: '#3b8fe2', color2: '#0a2448', icono: '🜄' },
  raiz:   { nombre: 'Raíz',   color: '#5bbf4f', color2: '#12360d', icono: '🜃' },
  sombra: { nombre: 'Sombra', color: '#9a5be2', color2: '#22093f', icono: '☾' },
  alba:   { nombre: 'Alba',   color: '#e8c548', color2: '#4a3605', icono: '☀' },
};

/** Multiplicador de daño atacante -> defensor. Ciclo Llama > Raíz > Marea > Llama; Sombra y Alba se dañan mutuamente. */
export function multAfinidad(a: Afinidad, d: Afinidad): number {
  const ciclo: Partial<Record<Afinidad, Afinidad>> = { llama: 'raiz', raiz: 'marea', marea: 'llama' };
  if (ciclo[a] === d) return 1.5;
  if (ciclo[d] === a) return 0.75;
  if ((a === 'sombra' && d === 'alba') || (a === 'alba' && d === 'sombra')) return 1.35;
  return 1;
}

export const RAREZAS: Record<Rareza, { nombre: string; color: string; nivelMax: number; xpOfrenda: number }> = {
  C: { nombre: 'Común',      color: '#9aa0a6', nivelMax: 20, xpOfrenda: 40 },
  R: { nombre: 'Raro',       color: '#4fa3ff', nivelMax: 30, xpOfrenda: 120 },
  E: { nombre: 'Épico',      color: '#c065ff', nivelMax: 40, xpOfrenda: 400 },
  L: { nombre: 'Legendario', color: '#ffb02e', nivelMax: 50, xpOfrenda: 1200 },
};

export const HABILIDADES: Record<string, Habilidad> = {
  tajo:        { id: 'tajo', nombre: 'Tajo Hondo', tipo: 'golpe', poder: 1.8, prob: 0.3, desc: 'Golpe fuerte a un enemigo.' },
  mordisco:    { id: 'mordisco', nombre: 'Mordisco Voraz', tipo: 'drenaje', poder: 1.4, prob: 0.3, desc: 'Daña y recupera la mitad como vida.' },
  ascuas:      { id: 'ascuas', nombre: 'Lluvia de Ascuas', tipo: 'barrido', poder: 0.9, prob: 0.25, desc: 'Daña a todos los enemigos.' },
  oleaje:      { id: 'oleaje', nombre: 'Oleaje Negro', tipo: 'barrido', poder: 1.0, prob: 0.25, desc: 'Daña a todos los enemigos.' },
  espinas:     { id: 'espinas', nombre: 'Lecho de Espinas', tipo: 'barrido', poder: 0.85, prob: 0.3, desc: 'Daña a todos los enemigos.' },
  savia:       { id: 'savia', nombre: 'Savia Antigua', tipo: 'cura', poder: 1.6, prob: 0.35, desc: 'Cura al aliado más herido.' },
  himno:       { id: 'himno', nombre: 'Himno del Alba', tipo: 'cura_grupo', poder: 0.9, prob: 0.25, desc: 'Cura a todos los aliados.' },
  muralla:     { id: 'muralla', nombre: 'Muralla de Hollín', tipo: 'escudo', poder: 0.25, prob: 0.3, desc: 'Aumenta la defensa del grupo.' },
  rabia:       { id: 'rabia', nombre: 'Rabia Sorda', tipo: 'furia', poder: 0.35, prob: 0.3, desc: 'Aumenta su propio ataque.' },
  sudario:     { id: 'sudario', nombre: 'Sudario', tipo: 'drenaje', poder: 1.6, prob: 0.3, desc: 'Roba vida al enemigo.' },
  eclipse:     { id: 'eclipse', nombre: 'Eclipse Menor', tipo: 'barrido', poder: 1.3, prob: 0.25, desc: 'Gran daño a todos los enemigos.' },
  juicio:      { id: 'juicio', nombre: 'Juicio Dorado', tipo: 'golpe', poder: 2.6, prob: 0.28, desc: 'Golpe devastador a un enemigo.' },
  engranaje:   { id: 'engranaje', nombre: 'Engranaje Roto', tipo: 'golpe', poder: 2.0, prob: 0.3, desc: 'Golpe mecánico a un enemigo.' },
  // Custodios
  baluarte:    { id: 'baluarte', nombre: 'Baluarte', tipo: 'escudo', poder: 0.3, prob: 0.3, desc: 'Aumenta la defensa del grupo.' },
  danza:       { id: 'danza', nombre: 'Danza de Filos', tipo: 'barrido', poder: 1.0, prob: 0.3, desc: 'Daña a todos los enemigos.' },
  verbo:       { id: 'verbo', nombre: 'Verbo Velado', tipo: 'barrido', poder: 1.2, prob: 0.3, desc: 'Magia que daña a todos.' },
  ejecucion:   { id: 'ejecucion', nombre: 'Ejecución', tipo: 'golpe', poder: 2.4, prob: 0.3, desc: 'Golpe brutal a un enemigo.' },
  plegaria:    { id: 'plegaria', nombre: 'Plegaria', tipo: 'cura_grupo', poder: 1.0, prob: 0.3, desc: 'Cura a todos los aliados.' },
  saeta:       { id: 'saeta', nombre: 'Saeta Certera', tipo: 'golpe', poder: 2.1, prob: 0.35, desc: 'Disparo preciso a un enemigo.' },
};

export const CLASES: ClaseCustodio[] = [
  { id: 'guardia',  nombre: 'Guardia de Ceniza', desc: 'Escudo de la banda. Mucha vida y defensa.', afinidad: 'raiz',
    base: s(260, 22, 26, 10, 10), crec: s(30, 3, 4, 1, 1), habilidad: 'baluarte' },
  { id: 'hoja',     nombre: 'Hoja Errante', desc: 'Rápida y letal; golpea a todos a la vez.', afinidad: 'marea',
    base: s(190, 26, 14, 26, 12), crec: s(20, 4, 2, 4, 1), habilidad: 'danza' },
  { id: 'erudita',  nombre: 'Erudita Velada', desc: 'Sabiduría prohibida: habilidades frecuentes.', afinidad: 'sombra',
    base: s(170, 20, 12, 14, 30), crec: s(18, 3, 2, 2, 5), habilidad: 'verbo' },
  { id: 'verdugo',  nombre: 'Verdugo', desc: 'Ataque puro. Remata a los más fuertes.', afinidad: 'llama',
    base: s(210, 32, 16, 12, 8), crec: s(24, 5, 2, 1, 1), habilidad: 'ejecucion' },
  { id: 'peregrino',nombre: 'Peregrino', desc: 'Sana a la banda en los momentos críticos.', afinidad: 'alba',
    base: s(210, 18, 18, 14, 24), crec: s(24, 2, 3, 2, 4), habilidad: 'plegaria' },
  { id: 'cazadora', nombre: 'Cazadora', desc: 'Precisa y veloz; golpes críticos.', afinidad: 'raiz',
    base: s(180, 28, 13, 22, 14), crec: s(20, 4, 2, 3, 2), habilidad: 'saeta' },
];

function eco(id: string, nombre: string, epiteto: string, rareza: Rareza, afinidad: Afinidad, estirpe: PlantillaEco['estirpe'],
  base: Stats, habilidad: string, lore: string, kFijo?: number): PlantillaEco {
  const k = kFijo ?? { C: 0.08, R: 0.09, E: 0.1, L: 0.11 }[rareza];
  const crec = s(Math.round(base.hp * k), Math.max(1, Math.round(base.atk * k)), Math.max(1, Math.round(base.def * k)),
    Math.max(1, Math.round(base.agi * k * 0.6)), Math.max(1, Math.round(base.sab * k * 0.8)));
  return { id, nombre, epiteto, rareza, afinidad, estirpe, base, crec, habilidad, lore };
}

export const ECOS: PlantillaEco[] = [
  // Comunes
  eco('rata_hollin', 'Rata de Hollín', 'la que roe campanas', 'C', 'llama', 'bestia', s(90, 16, 8, 14, 4), 'mordisco', 'Anidan en los campanarios apagados y muerden el bronce hasta dejarlo mudo.'),
  eco('farolillo', 'Farolillo', 'luz sin dueño', 'C', 'alba', 'espectro', s(70, 12, 8, 12, 14), 'savia', 'Un candil que nadie sostiene. Sigue a los perdidos para alumbrarles el camino.'),
  eco('musgoso', 'Musgoso', 'guardián del pozo', 'C', 'raiz', 'golem', s(130, 12, 16, 5, 4), 'muralla', 'Piedras de pozo que el musgo unió con paciencia de siglos.'),
  eco('ahogadillo', 'Ahogadillo', 'niño del canal', 'C', 'marea', 'espectro', s(85, 15, 9, 11, 9), 'oleaje', 'Ríe bajo los puentes. Nadie recuerda su nombre, ni siquiera él.'),
  eco('cuervo_tinta', 'Cuervo de Tinta', 'escriba del tejado', 'C', 'sombra', 'bestia', s(75, 17, 6, 18, 8), 'tajo', 'Copia en las tejas los secretos que oye por las chimeneas.'),
  eco('tuercas', 'Tuercas', 'el sereno oxidado', 'C', 'marea', 'automata', s(110, 14, 14, 7, 4), 'engranaje', 'Hace la ronda nocturna aunque la guardia que lo construyó murió hace cien años.'),
  eco('espantajo', 'Espantajo', 'vigía del huerto', 'C', 'raiz', 'errante', s(95, 15, 10, 10, 6), 'espinas', 'Le pusieron un corazón de paja y, sin querer, una promesa.'),
  eco('brasero', 'Brasero', 'el que nunca se apaga', 'C', 'llama', 'golem', s(120, 14, 12, 6, 8), 'ascuas', 'Un brasero de plaza que se negó a enfriarse cuando llegó la Niebla.'),
  // Raros
  eco('dama_velo', 'Dama del Velo', 'novia sin boda', 'R', 'sombra', 'espectro', s(120, 22, 10, 16, 20), 'sudario', 'Espera en la escalinata de la catedral con un ramo que no se marchita.'),
  eco('lobo_ceniza', 'Lobo de Ceniza', 'sabueso de la muralla', 'R', 'llama', 'bestia', s(140, 26, 12, 20, 6), 'rabia', 'Su pelaje se deshace al correr y se rehace al detenerse.'),
  eco('relojero', 'El Relojero', 'maestro de horas', 'R', 'alba', 'automata', s(130, 20, 16, 12, 22), 'himno', 'Repara los relojes de la ciudad, aunque el tiempo ya no avance.'),
  eco('anguila_farol', 'Anguila Farol', 'luz del fondo', 'R', 'marea', 'bestia', s(125, 24, 11, 18, 14), 'oleaje', 'Atrae a los barqueros con su luz y después… nadie lo sabe.'),
  eco('hiedra_madre', 'Hiedra Madre', 'la que abraza', 'R', 'raiz', 'feerico', s(150, 18, 16, 10, 18), 'savia', 'Cubre las ruinas para que no sientan frío.'),
  eco('trasgo_fuelle', 'Trasgo Fuelle', 'atizador', 'R', 'llama', 'feerico', s(110, 25, 9, 22, 12), 'ascuas', 'Sopla las brasas de las forjas abandonadas para no aburrirse.'),
  eco('caballero_herrumbre', 'Caballero Herrumbre', 'juramento oxidado', 'R', 'raiz', 'errante', s(170, 22, 20, 8, 8), 'muralla', 'Juró proteger la puerta norte. La puerta cayó; el juramento no.'),
  eco('sirena_cisterna', 'Sirena de Cisterna', 'voz bajo la plaza', 'R', 'marea', 'feerico', s(115, 21, 10, 15, 22), 'himno', 'Canta en las cisternas. El agua le devuelve un coro.'),
  // Épicos
  eco('arconte_vela', 'Arconte de la Vela', 'obispo de cera', 'E', 'alba', 'espectro', s(170, 30, 16, 14, 32), 'juicio', 'Su cuerpo es cera de mil velas votivas; su voluntad, la de mil fieles.'),
  eco('quimera_tejado', 'Quimera de Tejado', 'la gárgola que despertó', 'E', 'sombra', 'golem', s(220, 32, 24, 12, 12), 'tajo', 'Bajó del alero de la catedral la noche en que dejó de sonar la última campana.'),
  eco('ciervo_brasa', 'Ciervo de Brasa', 'corona encendida', 'E', 'llama', 'bestia', s(180, 36, 14, 24, 14), 'ascuas', 'Sus astas arden sin consumirse. Dicen que guía hacia el amanecer.'),
  eco('marea_gris', 'Viuda de Marea', 'la que espera en el muelle', 'E', 'marea', 'errante', s(175, 33, 15, 18, 24), 'oleaje', 'Cada noche camina hasta el final del muelle y vuelve empapada.'),
  eco('raiz_profunda', 'Ent de Cripta', 'raíz de los muertos', 'E', 'raiz', 'feerico', s(240, 26, 26, 8, 20), 'himno', 'Sus raíces llegan hasta las criptas y conocen el nombre de cada difunto.'),
  eco('automata_coro', 'Autómata de Coro', 'voz de latón', 'E', 'alba', 'automata', s(200, 28, 22, 14, 26), 'muralla', 'Fue construido para cantar misas. Ahora canta para la banda.'),
  // Legendarios
  eco('primera_llama', 'Ilvane', 'la Primera Llama', 'L', 'llama', 'feerico', s(230, 44, 20, 26, 30), 'eclipse', 'Antes de la Niebla, encendía cada farol de la ciudad con un suspiro.'),
  eco('rey_ahogado', 'Morrow', 'el Rey Ahogado', 'L', 'marea', 'espectro', s(260, 42, 22, 20, 30), 'sudario', 'Gobernó desde el fondo del puerto cuando la ciudad le dio la espalda.'),
  eco('madre_raiz', 'Yeldra', 'Madre de Raíces', 'L', 'raiz', 'golem', s(320, 34, 32, 10, 28), 'himno', 'La colina sobre la que se fundó la ciudad. Despertó para ver qué quedaba.'),
  eco('sin_rostro', 'El Sin Rostro', 'hijo de la Niebla', 'L', 'sombra', 'errante', s(240, 48, 18, 28, 22), 'eclipse', 'Nadie ha visto su cara. Quien la ve, olvida la suya.'),
  eco('campanera', 'Aurel', 'la Última Campanera', 'L', 'alba', 'errante', s(250, 40, 22, 22, 34), 'juicio', 'Tocó la última campanada antes de la Noche. Aún tiene la cuerda en las manos.'),
];

// Enemigos exclusivos (no capturables)
export const JEFES: PlantillaEco[] = [
  eco('jefe_guardian_puerta', 'Guardián de la Puerta', 'cerrojo vivo', 'E', 'raiz', 'golem', s(420, 24, 18, 8, 10), 'muralla', '', 0.05),
  eco('jefe_madre_ratas', 'Madre de las Ratas', 'reina del hollín', 'E', 'llama', 'bestia', s(600, 30, 16, 16, 12), 'mordisco', '', 0.05),
  eco('jefe_ahogador', 'El Ahogador', 'mano del canal', 'E', 'marea', 'espectro', s(800, 36, 18, 18, 20), 'oleaje', '', 0.05),
  eco('jefe_obispo', 'Obispo Hueco', 'sermón vacío', 'L', 'sombra', 'espectro', s(1000, 42, 22, 16, 30), 'sudario', '', 0.05),
  eco('jefe_coloso', 'Coloso de Campanas', 'bronce furioso', 'L', 'alba', 'automata', s(1300, 48, 26, 12, 20), 'juicio', '', 0.05),
  eco('jefe_brasa', 'Corazón de Brasa', 'horno del mundo', 'L', 'llama', 'golem', s(1600, 54, 28, 14, 26), 'ascuas', '', 0.05),
  eco('jefe_bosque', 'El Bosque que Camina', 'raíz sin fin', 'L', 'raiz', 'feerico', s(2000, 58, 32, 12, 30), 'espinas', '', 0.05),
  eco('jefe_niebla', 'Corazón de la Niebla', 'lo que nos devoró', 'L', 'sombra', 'errante', s(2500, 64, 34, 20, 36), 'eclipse', '', 0.05),
  eco('plaga', 'La Plaga Gris', 'enjambre de olvidos', 'L', 'sombra', 'espectro', s(9000, 50, 30, 10, 20), 'eclipse', '', 0.05),
];

export const TODAS: Record<string, PlantillaEco> = Object.fromEntries([...ECOS, ...JEFES].map((e) => [e.id, e]));

export const ZONAS: Zona[] = [
  { id: 'arrabal', nombre: 'El Arrabal', desc: 'Callejas bajas junto a la muralla. La Niebla aún es fina.', pasos: 6, nivelEnemigo: 1,
    enemigos: ['rata_hollin', 'farolillo', 'espantajo', 'musgoso'], jefe: 'jefe_guardian_puerta', afinidad: 'raiz' },
  { id: 'campanarios', nombre: 'Barrio de Campanarios', desc: 'Torres mudas y tejados donde anidan cosas.', pasos: 7, nivelEnemigo: 4,
    enemigos: ['rata_hollin', 'cuervo_tinta', 'brasero', 'trasgo_fuelle'], jefe: 'jefe_madre_ratas', afinidad: 'llama' },
  { id: 'canales', nombre: 'Los Canales', desc: 'Agua negra bajo puentes de piedra.', pasos: 8, nivelEnemigo: 8,
    enemigos: ['ahogadillo', 'tuercas', 'anguila_farol', 'sirena_cisterna'], jefe: 'jefe_ahogador', afinidad: 'marea' },
  { id: 'catedral', nombre: 'Catedral Hundida', desc: 'Naves inclinadas y velas que arden sin fieles.', pasos: 9, nivelEnemigo: 13,
    enemigos: ['dama_velo', 'cuervo_tinta', 'farolillo', 'arconte_vela'], jefe: 'jefe_obispo', afinidad: 'sombra' },
  { id: 'relojes', nombre: 'Torre de los Relojes', desc: 'Engranajes que giran sin dar la hora.', pasos: 9, nivelEnemigo: 18,
    enemigos: ['tuercas', 'relojero', 'automata_coro', 'caballero_herrumbre'], jefe: 'jefe_coloso', afinidad: 'alba' },
  { id: 'forjas', nombre: 'Forjas Frías', desc: 'Hornos apagados que algo mantiene tibios.', pasos: 10, nivelEnemigo: 24,
    enemigos: ['brasero', 'trasgo_fuelle', 'lobo_ceniza', 'ciervo_brasa'], jefe: 'jefe_brasa', afinidad: 'llama' },
  { id: 'jardines', nombre: 'Jardines de Cripta', desc: 'Flores pálidas sobre tumbas sin nombre.', pasos: 10, nivelEnemigo: 30,
    enemigos: ['hiedra_madre', 'espantajo', 'raiz_profunda', 'caballero_herrumbre'], jefe: 'jefe_bosque', afinidad: 'raiz' },
  { id: 'corazon', nombre: 'Corazón de la Niebla', desc: 'El centro de la ciudad. Aquí empezó todo.', pasos: 12, nivelEnemigo: 37,
    enemigos: ['quimera_tejado', 'marea_gris', 'dama_velo', 'sin_rostro'], jefe: 'jefe_niebla', afinidad: 'sombra' },
];

export const ITEMS: Record<ItemId, ItemDef> = {
  vela_sebo:      { id: 'vela_sebo', nombre: 'Vela de Sebo', desc: 'Ofrécela a un Eco vencido: 45 % de sellar un pacto.', precioCeniza: 300, precioAmbar: 5 },
  vela_plata:     { id: 'vela_plata', nombre: 'Vela de Plata', desc: 'Pacto asegurado con un Eco vencido.', precioAmbar: 25 },
  elixir_aliento: { id: 'elixir_aliento', nombre: 'Elixir de Aliento', desc: 'Recupera todo el Aliento.', precioAmbar: 20 },
  tonico:         { id: 'tonico', nombre: 'Tónico Amargo', desc: 'Cura a toda la banda durante una expedición.', precioCeniza: 400, precioAmbar: 4 },
  cristal_hp:     { id: 'cristal_hp', nombre: 'Cristal de Vigor', desc: 'Templa a un Eco: +12 Vida.', precioAmbar: 8 },
  cristal_atk:    { id: 'cristal_atk', nombre: 'Cristal de Filo', desc: 'Templa a un Eco: +3 Ataque.', precioAmbar: 8 },
  cristal_def:    { id: 'cristal_def', nombre: 'Cristal de Coraza', desc: 'Templa a un Eco: +3 Defensa.', precioAmbar: 8 },
  cristal_agi:    { id: 'cristal_agi', nombre: 'Cristal de Viento', desc: 'Templa a un Eco: +3 Agilidad.', precioAmbar: 8 },
  cristal_sab:    { id: 'cristal_sab', nombre: 'Cristal de Saber', desc: 'Templa a un Eco: +3 Sabiduría.', precioAmbar: 8 },
};

export const CRISTAL_STAT: Partial<Record<ItemId, { stat: keyof Stats; valor: number }>> = {
  cristal_hp: { stat: 'hp', valor: 12 }, cristal_atk: { stat: 'atk', valor: 3 }, cristal_def: { stat: 'def', valor: 3 },
  cristal_agi: { stat: 'agi', valor: 3 }, cristal_sab: { stat: 'sab', valor: 3 },
};
export const TEMPLE_MAX = 20; // cristales por stat

export interface Pacto {
  id: string; nombre: string; desc: string; coste: { ceniza?: number; ambar?: number }; tiradas: number;
  prob: Record<Rareza, number>; garantiaE?: boolean;
}
export const PACTOS: Pacto[] = [
  { id: 'hueso', nombre: 'Pacto de Hueso', desc: 'Un pacto humilde, pagado con Ceniza.', coste: { ceniza: 600 }, tiradas: 1,
    prob: { C: 0.8, R: 0.18, E: 0.02, L: 0 } },
  { id: 'sangre', nombre: 'Pacto de Sangre', desc: 'Ecos poderosos responden. Legendario garantizado cada 60 pactos.', coste: { ambar: 30 }, tiradas: 1,
    prob: { C: 0, R: 0.7, E: 0.25, L: 0.05 } },
  { id: 'sangre10', nombre: 'Pacto de Sangre ×10', desc: 'Diez pactos con al menos un Épico asegurado.', coste: { ambar: 270 }, tiradas: 10,
    prob: { C: 0, R: 0.7, E: 0.25, L: 0.05 }, garantiaE: true },
];
export const PITY_L = 60;

export const NOMBRES_RIVALES = ['Odrán', 'Selvia', 'Marcús', 'Tea la Gris', 'Bastián', 'Irune', 'Cornelio', 'Vela Rota', 'Albor', 'Nísida', 'Faustino', 'Greta', 'Ulmo', 'Ysolda'];

export const XP_JUGADOR = (n: number) => Math.round(60 * Math.pow(n, 1.55));
export const XP_ECO = (n: number) => Math.round(30 * Math.pow(n, 1.6));
export const ALIENTO_MAX = (n: number) => 20 + Math.floor(n / 2) * 2;
export const ALIENTO_REGEN_MS = 3 * 60 * 1000;
export const NIVEL_MAX_JUGADOR = 60;
export const ESTRELLAS_MAX = 3;
