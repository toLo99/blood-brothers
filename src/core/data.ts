import type {
  Afinidad, Canto, Capitulo, ClaseCustodio, EdificioId, Estirpe, ItemDef, ItemId, Oficio, PlantillaEco, Rareza, Recursos,
  Stats, Temperamento,
} from './types';

const s = (hp: number, atk: number, def: number, agi: number, sab: number): Stats => ({ hp, atk, def, agi, sab });

// ---------------- Afinidades, oficios, rarezas ----------------
export const AFINIDADES: Record<Afinidad, { nombre: string; color: string; color2: string; icono: string }> = {
  llama:  { nombre: 'Llama',  color: '#e2553b', color2: '#5a1408', icono: '🜂' },
  marea:  { nombre: 'Marea',  color: '#3b8fe2', color2: '#0a2448', icono: '🜄' },
  raiz:   { nombre: 'Raíz',   color: '#5bbf4f', color2: '#12360d', icono: '🜃' },
  sombra: { nombre: 'Sombra', color: '#9a5be2', color2: '#22093f', icono: '☾' },
  alba:   { nombre: 'Alba',   color: '#e8c548', color2: '#4a3605', icono: '☀' },
};

/** Resonancia del Coro: misma afinidad, o la siguiente en el ciclo Llama→Raíz→Marea→Llama; Sombra y Alba resuenan entre sí. */
export function resuena(a: Afinidad, b: Afinidad): boolean {
  if (a === b) return true;
  const sig: Partial<Record<Afinidad, Afinidad>> = { llama: 'raiz', raiz: 'marea', marea: 'llama', sombra: 'alba', alba: 'sombra' };
  return sig[a] === b;
}

export const OFICIOS: Record<Oficio, { nombre: string; icono: string; vence: Oficio; desc: string }> = {
  campana: { nombre: 'Campana', icono: '🔔', vence: 'cadena', desc: 'El tañido rompe las cadenas.' },
  cadena:  { nombre: 'Cadena',  icono: '⛓', vence: 'vela', desc: 'Atan al que dispara antes de que apunte.' },
  vela:    { nombre: 'Vela',    icono: '🕯', vence: 'campana', desc: 'El fuego funde el bronce.' },
};
export function multOficio(a: Oficio, d: Oficio): number {
  if (OFICIOS[a].vence === d) return 1.3;
  if (OFICIOS[d].vence === a) return 0.8;
  return 1;
}

export const RAREZAS: Record<Rareza, { nombre: string; color: string; nivelMax: number; xpOfrenda: number; esencias: number }> = {
  C: { nombre: 'Común',      color: '#9aa0a6', nivelMax: 20, xpOfrenda: 40, esencias: 1 },
  R: { nombre: 'Raro',       color: '#4fa3ff', nivelMax: 30, xpOfrenda: 120, esencias: 2 },
  E: { nombre: 'Épico',      color: '#c065ff', nivelMax: 40, xpOfrenda: 400, esencias: 4 },
  L: { nombre: 'Legendario', color: '#ffb02e', nivelMax: 50, xpOfrenda: 1200, esencias: 8 },
};

export const TEMPERAMENTOS: Record<Temperamento, { nombre: string; desc: string }> = {
  melancolico: { nombre: 'Melancólico', desc: 'Busca a alguien que entienda su pérdida.' },
  colerico:    { nombre: 'Colérico', desc: 'Solo respeta la fuerza y la franqueza.' },
  vanidoso:    { nombre: 'Vanidoso', desc: 'Quiere ser admirado y recordado.' },
  curioso:     { nombre: 'Curioso', desc: 'Le mueven las preguntas y los secretos.' },
};

// ---------------- Cantos ----------------
const c = (id: string, nombre: string, tipo: Canto['tipo'], poder: number, coste: number, desc: string): Canto => ({ id, nombre, tipo, poder, coste, desc });
export const CANTOS: Record<string, Canto> = Object.fromEntries([
  c('tajo', 'Tajo Hondo', 'golpe', 1.9, 3, 'Golpe fuerte a un enemigo.'),
  c('mordisco', 'Mordisco Voraz', 'drenaje', 1.5, 3, 'Daña y recupera la mitad como vida.'),
  c('ascuas', 'Lluvia de Ascuas', 'quemar', 0.8, 4, 'Daña a todos y los deja ardiendo.'),
  c('oleaje', 'Oleaje Negro', 'barrido', 1.0, 4, 'Daña a todos los enemigos.'),
  c('espinas', 'Lecho de Espinas', 'barrido', 0.9, 3, 'Daña a todos los enemigos.'),
  c('savia', 'Savia Antigua', 'cura', 1.6, 3, 'Cura al aliado más herido.'),
  c('himno', 'Himno Quedo', 'cura_grupo', 1.0, 5, 'Cura a toda la banda.'),
  c('muralla', 'Muralla de Hollín', 'escudo', 1.0, 4, 'Escuda a toda la banda.'),
  c('rabia', 'Rabia Sorda', 'furia', 0.3, 3, 'La banda pega más fuerte durante 2 rondas.'),
  c('sudario', 'Sudario', 'drenaje', 1.8, 4, 'Roba vida al enemigo.'),
  c('eclipse', 'Eclipse Menor', 'barrido', 1.4, 5, 'Gran daño a todos los enemigos.'),
  c('juicio', 'Juicio Dorado', 'golpe', 2.8, 5, 'Golpe devastador a un enemigo.'),
  c('engranaje', 'Engranaje Roto', 'golpe', 2.1, 3, 'Golpe mecánico a un enemigo.'),
  c('grillete', 'Grillete', 'atar', 0.8, 3, 'Daña y ata: el enemigo pierde su próxima acción.'),
  c('tanido', 'Tañido de Desafío', 'provocar', 1.0, 3, 'Se escuda y atrae todos los golpes esta ronda.'),
  c('cirio', 'Cirio Ardiente', 'quemar', 0.7, 3, 'Prende a todos los enemigos.'),
  c('lamento', 'Lamento Salino', 'atar', 1.1, 4, 'Daña y ata a un enemigo.'),
  c('carillon', 'Carillón', 'cura_grupo', 1.3, 5, 'Cura a toda la banda.'),
  c('galope', 'Galope de Hollín', 'golpe', 2.4, 4, 'Arrolla a un enemigo.'),
  c('luz_quebrada', 'Luz Quebrada', 'cura_grupo', 1.7, 6, 'Gran cura a toda la banda.'),
  c('gran_tanido', 'Gran Tañido', 'barrido', 1.7, 6, 'Onda de bronce que golpea a todos.'),
  c('siega', 'Siega', 'barrido', 1.5, 5, 'Corte que alcanza a todos.'),
  // Custodios
  c('baluarte', 'Baluarte', 'escudo', 1.1, 3, 'Escuda a toda la banda.'),
  c('danza', 'Danza de Filos', 'barrido', 1.0, 4, 'Daña a todos los enemigos.'),
  c('verbo', 'Verbo Velado', 'barrido', 1.2, 4, 'Magia que daña a todos.'),
  c('ejecucion', 'Ejecución', 'golpe', 2.4, 4, 'Golpe brutal a un enemigo.'),
  c('plegaria', 'Plegaria', 'cura_grupo', 1.0, 4, 'Cura a toda la banda.'),
  c('saeta', 'Saeta Certera', 'atar', 1.4, 3, 'Disparo que ata a un enemigo.'),
  // Himnos (definitivas del Custodio, cuestan la Brasa entera)
  c('muralla_campanas', 'Muralla de Campanas', 'escudo', 2.6, 10, 'Escudo enorme para toda la banda.'),
  c('tormenta_filos', 'Tormenta de Filos', 'multigolpe', 1.3, 10, 'Cinco cortes a enemigos al azar.'),
  c('palabra_final', 'Palabra Final', 'barrido', 2.3, 10, 'Destrucción sobre todos los enemigos.'),
  c('sentencia', 'Sentencia', 'sentencia', 4.0, 10, 'Golpe colosal. Remata a quien quede por debajo del 30 %.'),
  c('amanecer', 'Amanecer', 'amanecer', 0.6, 10, 'Cura el 60 % a todos y limpia sus males.'),
  c('lluvia_saetas', 'Lluvia de Saetas', 'quemar', 1.6, 10, 'Andanada ardiente sobre todos.'),
].map((x) => [x.id, x]));

// ---------------- Custodios ----------------
export const CLASES: ClaseCustodio[] = [
  { id: 'guardia', nombre: 'Guardia de Ceniza', desc: 'Escudo de la banda. Mucha vida y defensa.', afinidad: 'raiz', oficio: 'campana',
    base: s(260, 22, 26, 10, 12), crec: s(30, 3, 4, 1, 1), canto: 'baluarte', himno: 'muralla_campanas' },
  { id: 'hoja', nombre: 'Hoja Errante', desc: 'Rápida y letal; golpea a todos a la vez.', afinidad: 'marea', oficio: 'cadena',
    base: s(190, 26, 14, 26, 12), crec: s(20, 4, 2, 4, 1), canto: 'danza', himno: 'tormenta_filos' },
  { id: 'erudita', nombre: 'Erudita Velada', desc: 'Sabiduría prohibida: magia devastadora.', afinidad: 'sombra', oficio: 'vela',
    base: s(170, 20, 12, 14, 30), crec: s(18, 3, 2, 2, 5), canto: 'verbo', himno: 'palabra_final' },
  { id: 'verdugo', nombre: 'Verdugo', desc: 'Ataque puro. Remata a los más fuertes.', afinidad: 'llama', oficio: 'cadena',
    base: s(210, 32, 16, 12, 8), crec: s(24, 5, 2, 1, 1), canto: 'ejecucion', himno: 'sentencia' },
  { id: 'peregrino', nombre: 'Peregrino', desc: 'Sana a la banda en los momentos críticos.', afinidad: 'alba', oficio: 'campana',
    base: s(210, 18, 18, 14, 24), crec: s(24, 2, 3, 2, 4), canto: 'plegaria', himno: 'amanecer' },
  { id: 'cazadora', nombre: 'Cazadora', desc: 'Precisa: ata a los enemigos antes de que actúen.', afinidad: 'raiz', oficio: 'vela',
    base: s(180, 28, 13, 22, 14), crec: s(20, 4, 2, 3, 2), canto: 'saeta', himno: 'lluvia_saetas' },
];

// ---------------- Ecos ----------------
function eco(id: string, nombre: string, epiteto: string, rareza: Rareza, afinidad: Afinidad, oficio: Oficio, estirpe: Estirpe,
  temperamento: Temperamento, base: Stats, canto: string, lore: string, extra: { nuevo?: boolean; k?: number } = {}): PlantillaEco {
  const k = extra.k ?? { C: 0.08, R: 0.09, E: 0.1, L: 0.11 }[rareza];
  const crec = s(Math.round(base.hp * k), Math.max(1, Math.round(base.atk * k)), Math.max(1, Math.round(base.def * k)),
    Math.max(1, Math.round(base.agi * k * 0.6)), Math.max(1, Math.round(base.sab * k * 0.8)));
  return { id, nombre, epiteto, rareza, afinidad, oficio, estirpe, temperamento, base, crec, canto, lore, nuevo: extra.nuevo };
}
const N = { nuevo: true };

export const ECOS: PlantillaEco[] = [
  // ---- Comunes
  eco('rata_hollin', 'Rata de Hollín', 'la que roe campanas', 'C', 'llama', 'cadena', 'bestia', 'colerico', s(90, 16, 8, 14, 4), 'mordisco', 'Anidan en los campanarios apagados y muerden el bronce hasta dejarlo mudo.'),
  eco('farolillo', 'Farolillo', 'luz sin dueño', 'C', 'alba', 'vela', 'espectro', 'melancolico', s(70, 12, 8, 12, 14), 'savia', 'Un candil que nadie sostiene. Sigue a los perdidos para alumbrarles el camino.'),
  eco('musgoso', 'Musgoso', 'guardián del pozo', 'C', 'raiz', 'campana', 'golem', 'melancolico', s(130, 12, 16, 5, 4), 'muralla', 'Piedras de pozo que el musgo unió con paciencia de siglos.'),
  eco('ahogadillo', 'Ahogadillo', 'niño del canal', 'C', 'marea', 'vela', 'espectro', 'curioso', s(85, 15, 9, 11, 9), 'oleaje', 'Ríe bajo los puentes. Nadie recuerda su nombre, ni siquiera él.'),
  eco('cuervo_tinta', 'Cuervo de Tinta', 'escriba del tejado', 'C', 'sombra', 'vela', 'bestia', 'curioso', s(75, 17, 6, 18, 8), 'tajo', 'Copia en las tejas los secretos que oye por las chimeneas.'),
  eco('tuercas', 'Tuercas', 'el sereno oxidado', 'C', 'marea', 'cadena', 'automata', 'colerico', s(110, 14, 14, 7, 4), 'engranaje', 'Hace la ronda nocturna aunque la guardia que lo construyó murió hace cien años.'),
  eco('espantajo', 'Espantajo', 'vigía del huerto', 'C', 'raiz', 'campana', 'errante', 'melancolico', s(95, 15, 10, 10, 6), 'espinas', 'Le pusieron un corazón de paja y, sin querer, una promesa.'),
  eco('brasero', 'Brasero', 'el que nunca se apaga', 'C', 'llama', 'vela', 'golem', 'colerico', s(120, 14, 12, 6, 8), 'ascuas', 'Un brasero de plaza que se negó a enfriarse cuando llegó la Niebla.'),
  eco('polilla_cirio', 'Polilla de Cirio', 'la que ama la llama', 'C', 'llama', 'vela', 'feerico', 'melancolico', s(72, 15, 6, 17, 12), 'cirio', 'Vuela hacia las velas de las ermitas. Cuando arde, no se queja: canta.', N),
  eco('grajo_salitre', 'Grajo de Salitre', 'pregonero de la costa', 'C', 'marea', 'vela', 'bestia', 'curioso', s(80, 16, 7, 16, 8), 'tajo', 'Repite las últimas palabras de los marineros que no volvieron.', N),
  eco('molinillo', 'Molinillo', 'aspa que no para', 'C', 'raiz', 'campana', 'automata', 'colerico', s(115, 14, 13, 8, 5), 'espinas', 'Gira aunque no haya viento. Dice que si se detiene, el tiempo también.', N),
  eco('penitente', 'Penitente', 'el que arrastra cadenas', 'C', 'sombra', 'cadena', 'errante', 'melancolico', s(100, 14, 11, 9, 8), 'grillete', 'Nadie sabe qué hizo. Él tampoco, pero sigue pagando.', N),
  // ---- Raros
  eco('dama_velo', 'Dama del Velo', 'novia sin boda', 'R', 'sombra', 'cadena', 'espectro', 'melancolico', s(120, 22, 10, 16, 20), 'sudario', 'Espera en la escalinata de la catedral con un ramo que no se marchita.'),
  eco('lobo_ceniza', 'Lobo de Ceniza', 'sabueso de la muralla', 'R', 'llama', 'cadena', 'bestia', 'colerico', s(140, 26, 12, 20, 6), 'rabia', 'Su pelaje se deshace al correr y se rehace al detenerse.'),
  eco('relojero', 'El Relojero', 'maestro de horas', 'R', 'alba', 'campana', 'automata', 'curioso', s(130, 20, 16, 12, 22), 'himno', 'Repara los relojes de la ciudad, aunque el tiempo ya no avance.'),
  eco('anguila_farol', 'Anguila Farol', 'luz del fondo', 'R', 'marea', 'vela', 'bestia', 'curioso', s(125, 24, 11, 18, 14), 'oleaje', 'Atrae a los barqueros con su luz y después… nadie lo sabe.'),
  eco('hiedra_madre', 'Hiedra Madre', 'la que abraza', 'R', 'raiz', 'campana', 'feerico', 'melancolico', s(150, 18, 16, 10, 18), 'savia', 'Cubre las ruinas para que no sientan frío.'),
  eco('trasgo_fuelle', 'Trasgo Fuelle', 'atizador', 'R', 'llama', 'vela', 'feerico', 'vanidoso', s(110, 25, 9, 22, 12), 'ascuas', 'Sopla las brasas de las forjas abandonadas para no aburrirse.'),
  eco('caballero_herrumbre', 'Caballero Herrumbre', 'juramento oxidado', 'R', 'raiz', 'campana', 'errante', 'vanidoso', s(170, 22, 20, 8, 8), 'tanido', 'Juró proteger la puerta norte. La puerta cayó; el juramento no.'),
  eco('sirena_cisterna', 'Sirena de Cisterna', 'voz bajo la plaza', 'R', 'marea', 'vela', 'feerico', 'vanidoso', s(115, 21, 10, 15, 22), 'himno', 'Canta en las cisternas. El agua le devuelve un coro.'),
  eco('espigadora', 'La Espigadora', 'la que recoge lo olvidado', 'R', 'raiz', 'vela', 'errante', 'vanidoso', s(130, 24, 11, 16, 14), 'mordisco', 'Recoge del suelo las espigas que nadie quiso. Las cuenta cada noche.', N),
  eco('buey_bronce', 'Buey de Bronce', 'el que no cede', 'R', 'alba', 'campana', 'golem', 'colerico', s(190, 20, 22, 6, 8), 'tanido', 'Tiró del carro del sol cuando aún salía. Sigue tirando de algo invisible.', N),
  eco('llorona_sal', 'Llorona de Sal', 'la del muelle blanco', 'R', 'marea', 'cadena', 'espectro', 'melancolico', s(120, 22, 11, 15, 20), 'lamento', 'Sus lágrimas se vuelven sal antes de tocar el suelo. Así nacieron las salinas.', N),
  eco('titiritero', 'Titiritero', 'el de los hilos finos', 'R', 'sombra', 'cadena', 'automata', 'curioso', s(115, 23, 10, 19, 18), 'grillete', 'Un muñeco que aprendió a mover a su dueño.', N),
  // ---- Épicos
  eco('arconte_vela', 'Arconte de la Vela', 'obispo de cera', 'E', 'alba', 'vela', 'espectro', 'vanidoso', s(170, 30, 16, 14, 32), 'juicio', 'Su cuerpo es cera de mil velas votivas; su voluntad, la de mil fieles.'),
  eco('quimera_tejado', 'Quimera de Tejado', 'la gárgola que despertó', 'E', 'sombra', 'cadena', 'golem', 'colerico', s(220, 32, 24, 12, 12), 'tajo', 'Bajó del alero de la catedral la noche en que dejó de sonar la última campana.'),
  eco('ciervo_brasa', 'Ciervo de Brasa', 'corona encendida', 'E', 'llama', 'vela', 'bestia', 'vanidoso', s(180, 36, 14, 24, 14), 'ascuas', 'Sus astas arden sin consumirse. Dicen que guía hacia el amanecer.'),
  eco('marea_gris', 'Viuda de Marea', 'la que espera en el muelle', 'E', 'marea', 'cadena', 'errante', 'melancolico', s(175, 33, 15, 18, 24), 'lamento', 'Cada noche camina hasta el final del muelle y vuelve empapada.'),
  eco('raiz_profunda', 'Ent de Cripta', 'raíz de los muertos', 'E', 'raiz', 'campana', 'feerico', 'curioso', s(240, 26, 26, 8, 20), 'himno', 'Sus raíces llegan hasta las criptas y conocen el nombre de cada difunto.'),
  eco('automata_coro', 'Autómata de Coro', 'voz de latón', 'E', 'alba', 'campana', 'automata', 'curioso', s(200, 28, 22, 14, 26), 'muralla', 'Fue construido para cantar misas. Ahora canta para la banda.'),
  eco('dama_carillon', 'Dama Carillón', 'reina de las horas', 'E', 'alba', 'campana', 'automata', 'vanidoso', s(190, 27, 20, 15, 30), 'carillon', 'Cada hora de su pecho suena distinta. La de las doce no ha sonado nunca.', N),
  eco('jinete_hollin', 'Jinete de Hollín', 'heraldo sin rey', 'E', 'llama', 'cadena', 'errante', 'colerico', s(200, 37, 17, 22, 10), 'galope', 'Cabalga para un rey que la Niebla se tragó. Aún entrega sus mensajes.', N),
  eco('garza_eclipse', 'Garza del Eclipse', 'la que vio el sol morir', 'E', 'sombra', 'vela', 'feerico', 'curioso', s(170, 34, 13, 23, 26), 'cirio', 'Estaba mirando el cielo cuando el alba se rompió. Se le quedó un pedazo en el ojo.', N),
  // ---- Legendarios
  eco('primera_llama', 'Ilvane', 'la Primera Llama', 'L', 'llama', 'vela', 'feerico', 'vanidoso', s(230, 44, 20, 26, 30), 'eclipse', 'Antes de la Niebla, encendía cada farol de la ciudad con un suspiro.'),
  eco('rey_ahogado', 'Morrow', 'el Rey Ahogado', 'L', 'marea', 'cadena', 'espectro', 'melancolico', s(260, 42, 22, 20, 30), 'sudario', 'Gobernó desde el fondo del puerto cuando la ciudad le dio la espalda.'),
  eco('madre_raiz', 'Yeldra', 'Madre de Raíces', 'L', 'raiz', 'campana', 'golem', 'melancolico', s(320, 34, 32, 10, 28), 'himno', 'La colina sobre la que se fundó la ciudad. Despertó para ver qué quedaba.'),
  eco('sin_rostro', 'El Sin Rostro', 'hijo de la Niebla', 'L', 'sombra', 'cadena', 'errante', 'curioso', s(240, 48, 18, 28, 22), 'eclipse', 'Nadie ha visto su cara. Quien la ve, olvida la suya.'),
  eco('campanera', 'Aurel', 'la Última Campanera', 'L', 'alba', 'campana', 'errante', 'vanidoso', s(250, 40, 22, 22, 34), 'juicio', 'Tocó la última campanada antes de la Noche. Aún tiene la cuerda en las manos.'),
  eco('alba_rota', 'Solenne', 'esquirla del Alba Rota', 'L', 'alba', 'vela', 'feerico', 'vanidoso', s(240, 40, 20, 24, 40), 'luz_quebrada', 'Un pedazo del sol que volvió roto. Brilla a medias y se avergüenza de ello.', N),
  eco('campana_madre', 'Ondra', 'la Campana Madre', 'L', 'raiz', 'campana', 'golem', 'melancolico', s(330, 38, 34, 8, 24), 'gran_tanido', 'Todas las campanas del mundo se fundieron de su bronce. Las echa de menos una a una.', N),
];

const kJ = { k: 0.05 };
export const JEFES: PlantillaEco[] = [
  eco('jefe_rey_espantajos', 'El Rey de los Espantapájaros', 'corona de paja', 'E', 'raiz', 'campana', 'errante', 'colerico', s(420, 22, 16, 10, 12), 'espinas', '', kJ),
  eco('jefe_molinero', 'El Molinero de Horas', 'muele lo que fue', 'E', 'alba', 'cadena', 'automata', 'curioso', s(700, 34, 22, 14, 20), 'grillete', '', kJ),
  eco('jefe_madre_salitre', 'La Madre Salitre', 'la que todo lo seca', 'L', 'marea', 'vela', 'espectro', 'melancolico', s(900, 40, 22, 16, 26), 'oleaje', '', kJ),
  eco('jefe_badajo', 'Badajo, el Ahorcado', 'el que tañe solo', 'L', 'sombra', 'campana', 'errante', 'colerico', s(900, 42, 26, 14, 24), 'gran_tanido', '', kJ),
  eco('jefe_cosechador', 'El Cosechador de Albas', 'hoz del sol', 'L', 'sombra', 'cadena', 'errante', 'vanidoso', s(1050, 48, 28, 20, 30), 'siega', '', kJ),
  eco('sol_negro', 'El Sol Negro', 'el eclipse que camina', 'L', 'sombra', 'vela', 'feerico', 'vanidoso', s(12000, 40, 26, 10, 20), 'eclipse', '', kJ),
];

export const TODAS: Record<string, PlantillaEco> = Object.fromEntries([...ECOS, ...JEFES].map((e) => [e.id, e]));

// ---------------- Capítulos ----------------
const A = 'Aurel', P = 'Tú';
export const CAPITULOS: Capitulo[] = [
  { id: 'caminos', num: 1, nombre: 'Los Caminos Grises', afinidad: 'raiz', nivel: 1, columnas: 5, heraldos: 1, fuerza: 0.8,
    desc: 'Los campos alrededor de Vela Gris, donde la Niebla huyó al salir el sol.',
    enemigos: ['espantajo', 'rata_hollin', 'polilla_cirio', 'molinillo', 'farolillo'], elites: ['caballero_herrumbre', 'espigadora'], jefe: 'jefe_rey_espantajos',
    intro: [
      { quien: A, texto: 'Lo conseguiste, Custodio. Vela Gris es libre y, después de cien años, el sol ha vuelto a salir.' },
      { quien: A, texto: 'Pero míralo bien: sale gris, agrietado, como un plato roto pegado a prisa. Lo llaman el Alba Rota.' },
      { quien: A, texto: 'La Niebla no murió. Huyó a los campos y se está llevando la luz que queda. Alguien la está cosechando.' },
      { quien: P, texto: 'Entonces saldremos a buscarla.' },
      { quien: A, texto: 'Ojo con los Heraldos: grupos de Ecos que te persiguen por el mapa. Cada paso que das, ellos dan otro.' },
    ],
    final: [
      { quien: A, texto: 'El Rey de los Espantapájaros llevaba en la corona un puñado de luz. Luz del sol… recortada.' },
      { quien: A, texto: 'Alguien está segando el amanecer. El rastro de hoz lleva al Molino de las Horas.' },
    ] },
  { id: 'molino', num: 2, nombre: 'El Molino de las Horas', afinidad: 'alba', nivel: 10, columnas: 6, heraldos: 2, fuerza: 1.15,
    desc: 'Un molino que muele el tiempo. Cerca de él, los días duran lo que quiere el molinero.',
    enemigos: ['molinillo', 'tuercas', 'relojero', 'cuervo_tinta', 'titiritero'], elites: ['automata_coro', 'buey_bronce'], jefe: 'jefe_molinero',
    intro: [
      { quien: A, texto: 'Escucha: tic, tac, tic… y luego nada. Aquí el tiempo se atasca como harina húmeda.' },
      { quien: A, texto: 'El Molinero muele las horas de luz y las vende al mejor postor. Y el mejor postor siempre es el mismo.' },
      { quien: P, texto: '¿Quién?' },
      { quien: A, texto: 'Alguien a quien llaman el Cosechador de Albas. Nadie le ha visto la cara, solo la hoz.' },
    ],
    final: [
      { quien: A, texto: 'Los sacos del molino estaban llenos de mañanas. Las he soltado; esta noche durará un poco menos.' },
      { quien: A, texto: 'Las cuentas del Molinero hablan de un pago en sal. Vamos a las Salinas del Llanto.' },
    ] },
  { id: 'salinas', num: 3, nombre: 'Las Salinas del Llanto', afinidad: 'marea', nivel: 20, columnas: 6, heraldos: 2, fuerza: 1.3,
    desc: 'Una costa blanca hecha de lágrimas secas. Brilla tanto que ciega.',
    enemigos: ['grajo_salitre', 'ahogadillo', 'llorona_sal', 'anguila_farol', 'sirena_cisterna'], elites: ['marea_gris', 'dama_velo'], jefe: 'jefe_madre_salitre',
    intro: [
      { quien: A, texto: 'Cada montículo de sal es un llanto que alguien no terminó. Pisa con cuidado.' },
      { quien: A, texto: 'La Madre Salitre seca todo lo que toca para conservarlo. Hasta la luz.' },
      { quien: P, texto: 'Si conserva la luz, ¿por qué es nuestra enemiga?' },
      { quien: A, texto: 'Porque la luz en salmuera no alumbra a nadie.' },
    ],
    final: [
      { quien: A, texto: 'Entre la sal había un mapa dibujado con hollín: un bosque donde las campanas cuelgan de los árboles.' },
      { quien: A, texto: 'Ahí doblan por el sol. Y alguien está contando las campanadas.' },
    ] },
  { id: 'campanas', num: 4, nombre: 'El Bosque de las Campanas Colgadas', afinidad: 'sombra', nivel: 30, columnas: 7, heraldos: 3, fuerza: 1.5,
    desc: 'Campanas de todas las iglesias perdidas, colgadas de las ramas como frutos de bronce.',
    enemigos: ['penitente', 'hiedra_madre', 'espantajo', 'buey_bronce', 'dama_carillon'], elites: ['raiz_profunda', 'quimera_tejado'], jefe: 'jefe_badajo',
    intro: [
      { quien: A, texto: 'Reconozco algunas. Esa es la de San Ciprián. Esa otra, la del mercado. Las toqué todas de niña.' },
      { quien: A, texto: 'Badajo las hace sonar a la vez para que nadie oiga llegar al Cosechador.' },
      { quien: P, texto: 'Pues tendremos que hacer más ruido que él.' },
    ],
    final: [
      { quien: A, texto: 'Silencio. Por fin. Y en el silencio se oye una hoz afilándose… allá, en la torre.' },
      { quien: A, texto: 'La Torre del Alba Rota. Ahí guarda la luz que robó. Ahí acaba esto.' },
    ] },
  { id: 'torre', num: 5, nombre: 'La Torre del Alba Rota', afinidad: 'sombra', nivel: 38, columnas: 7, heraldos: 3, fuerza: 1.6,
    desc: 'Una torre de cristal ahumado. Dentro gira, encadenado, un sol a medio recomponer.',
    enemigos: ['jinete_hollin', 'garza_eclipse', 'ciervo_brasa', 'quimera_tejado', 'dama_velo'], elites: ['arconte_vela', 'dama_carillon'], jefe: 'jefe_cosechador',
    intro: [
      { quien: A, texto: 'Ahí está. Encadenado como un perro, el pedazo de sol que falta.' },
      { quien: A, texto: 'El Cosechador no quiere apagarlo. Quiere que salga solo para él.' },
      { quien: P, texto: 'Un amanecer que no sea de todos no es un amanecer.' },
      { quien: A, texto: 'Entonces rómpele la hoz, Custodio. Yo tocaré la campana cuando caiga.' },
    ],
    final: [
      { quien: A, texto: 'Mira el cielo. Sigue agrietado… pero por las grietas ya entra luz de verdad.' },
      { quien: A, texto: 'No todos los amaneceres salen enteros. Este lo hemos pegado entre todos.' },
      { quien: A, texto: 'Descansa. Mañana habrá que reconstruir el resto del mundo.' },
    ] },
];

// ---------------- Ciudad ----------------
export interface DefEdificio {
  id: EdificioId; nombre: string; desc: string; icono: string;
  produce?: keyof Recursos; ritmo?: number;    // por hora y nivel
  coste: Partial<Recursos>; desbloqueo?: string; // capítulo que hay que superar
}
export const EDIFICIOS: DefEdificio[] = [
  { id: 'consistorio', nombre: 'Consistorio', icono: '🏛', desc: 'Corazón de la ciudad. Ningún edificio puede superar su nivel.', coste: { ceniza: 400, hierro: 150 } },
  { id: 'mercado', nombre: 'Mercado', icono: '⚖', desc: 'Produce Ceniza.', produce: 'ceniza', ritmo: 60, coste: { ceniza: 200, hierro: 60 } },
  { id: 'fundicion', nombre: 'Fundición', icono: '⚒', desc: 'Produce Hierro para la forja y las obras.', produce: 'hierro', ritmo: 20, coste: { ceniza: 250 } },
  { id: 'cereria', nombre: 'Cerería', icono: '🕯', desc: 'Produce Cera. Fabrica Velas de Sebo.', produce: 'cera', ritmo: 12, coste: { ceniza: 250, hierro: 80 }, desbloqueo: 'caminos' },
  { id: 'biblioteca', nombre: 'Biblioteca', icono: '📜', desc: 'Produce Saber para investigar.', produce: 'saber', ritmo: 8, coste: { ceniza: 300, hierro: 100, cera: 40 }, desbloqueo: 'caminos' },
  { id: 'forja', nombre: 'Forja', icono: '🔥', desc: 'Forja y mejora reliquias. Más nivel, mejores reliquias.', coste: { ceniza: 300, hierro: 150 } },
  { id: 'hospicio', nombre: 'Hospicio', icono: '✚', desc: '+2 de Aliento máximo por nivel.', coste: { ceniza: 300, cera: 60 }, desbloqueo: 'molino' },
  { id: 'campanario', nombre: 'Campanario', icono: '🔔', desc: '+5 Ámbar en la ofrenda diaria y +1 duelo cada 2 niveles.', coste: { ceniza: 500, hierro: 200, cera: 100 }, desbloqueo: 'salinas' },
];
export const EDIFICIO_MAX = 10;
export const HORAS_ALMACEN = 8;

// ---------------- Investigación ----------------
export interface NodoInvestigacion { id: string; nombre: string; desc: string; rama: 'guerra' | 'pacto' | 'ciudad'; saber: number; requiere?: string }
export const INVESTIGACION: NodoInvestigacion[] = [
  { id: 'filo_templado', rama: 'guerra', nombre: 'Filo Templado', desc: '+6 % de Ataque para toda la banda.', saber: 40 },
  { id: 'coro_resonante', rama: 'guerra', nombre: 'Coro Resonante', desc: 'Cada nivel de Coro da un +5 % extra.', saber: 80, requiere: 'filo_templado' },
  { id: 'brasa_viva', rama: 'guerra', nombre: 'Brasa Viva', desc: 'Empiezas cada combate con +2 de Brasa.', saber: 130, requiere: 'coro_resonante' },
  { id: 'himno_ardiente', rama: 'guerra', nombre: 'Himno Ardiente', desc: 'Los Himnos del Custodio son un 30 % más fuertes.', saber: 220, requiere: 'brasa_viva' },
  { id: 'lengua_ecos', rama: 'pacto', nombre: 'Lengua de los Ecos', desc: '+10 de confianza inicial en cada Rito.', saber: 40 },
  { id: 'memoria', rama: 'pacto', nombre: 'Memoria Compartida', desc: '+20 % de experiencia para los Ecos.', saber: 90, requiere: 'lengua_ecos' },
  { id: 'velas_votivas', rama: 'pacto', nombre: 'Velas Votivas', desc: 'Ofrecer una Vela de Sebo da +35 de confianza (en vez de +20).', saber: 130, requiere: 'lengua_ecos' },
  { id: 'intuicion', rama: 'pacto', nombre: 'Intuición', desc: 'En los Ritos se marca la respuesta que más agrada al Eco.', saber: 220, requiere: 'velas_votivas' },
  { id: 'mercaderes', rama: 'ciudad', nombre: 'Gremio de Mercaderes', desc: '+25 % de producción de Ceniza.', saber: 40 },
  { id: 'fuelles', rama: 'ciudad', nombre: 'Fuelles Nuevos', desc: '+25 % de producción de Hierro.', saber: 70, requiere: 'mercaderes' },
  { id: 'copistas', rama: 'ciudad', nombre: 'Copistas', desc: '+25 % de producción de Saber y de Cera.', saber: 100, requiere: 'mercaderes' },
  { id: 'vigias', rama: 'ciudad', nombre: 'Vigías', desc: 'Los Heraldos solo avanzan cada dos pasos tuyos.', saber: 180, requiere: 'fuelles' },
];

// ---------------- Reliquias ----------------
export const NOMBRES_RELIQUIA = {
  arma: ['Punzón', 'Daga', 'Hoz', 'Alabarda', 'Badajo', 'Estoque'],
  amuleto: ['Medallón', 'Relicario', 'Rosario', 'Camafeo', 'Escapulario'],
  sello: ['Sello', 'Anillo', 'Lacre', 'Sortija', 'Llave'],
  sufijo: ['de Sebo', 'del Ahogado', 'de la Viuda', 'de Bronce Mudo', 'del Penitente', 'del Alba', 'de Ceniza', 'de la Primera Campana', 'de Salitre', 'del Molinero', 'de la Hora Trece', 'del Sol Quebrado'],
};
export const MEJORA_MAX = 10;

// ---------------- Objetos ----------------
export const ITEMS: Record<ItemId, ItemDef> = {
  vela_sebo:      { id: 'vela_sebo', nombre: 'Vela de Sebo', desc: 'Ofrécela en un Rito: +20 de confianza.', precioCeniza: 300, precioAmbar: 5 },
  sello_sangre:   { id: 'sello_sangre', nombre: 'Sello de Sangre', desc: 'Ofrécelo en un Rito: pacto asegurado.', precioAmbar: 25 },
  elixir_aliento: { id: 'elixir_aliento', nombre: 'Elixir de Aliento', desc: 'Recupera todo el Aliento.', precioAmbar: 20 },
  tonico:         { id: 'tonico', nombre: 'Tónico Amargo', desc: 'Cura a toda la banda durante una campaña.', precioCeniza: 400, precioAmbar: 4 },
  esencia:        { id: 'esencia', nombre: 'Esencia de Eco', desc: 'Sustituye a un duplicado en la fusión (según rareza).', precioAmbar: 12 },
};

// ---------------- Pactos ----------------
export interface Pacto {
  id: string; nombre: string; desc: string; coste: { ceniza?: number; ambar?: number; gratis?: boolean }; tiradas: number;
  prob: Record<Rareza, number>; garantiaE?: boolean; destacado?: boolean;
}
export const PACTOS: Pacto[] = [
  { id: 'diario', nombre: 'Pacto del Día', desc: 'Un pacto gratuito cada día.', coste: { gratis: true }, tiradas: 1, prob: { C: 0.7, R: 0.27, E: 0.03, L: 0 } },
  { id: 'hueso', nombre: 'Pacto de Hueso', desc: 'Un pacto humilde, pagado con Ceniza.', coste: { ceniza: 800 }, tiradas: 1, prob: { C: 0.78, R: 0.2, E: 0.02, L: 0 } },
  { id: 'sangre', nombre: 'Pacto de Sangre', desc: 'Ecos poderosos responden. Legendario garantizado cada 60 pactos.', coste: { ambar: 30 }, tiradas: 1, prob: { C: 0, R: 0.7, E: 0.25, L: 0.05 } },
  { id: 'sangre10', nombre: 'Pacto de Sangre ×10', desc: 'Diez pactos con al menos un Épico asegurado.', coste: { ambar: 270 }, tiradas: 10, prob: { C: 0, R: 0.7, E: 0.25, L: 0.05 }, garantiaE: true },
  { id: 'eclipse', nombre: 'Pacto del Eclipse', desc: 'Evento semanal: el Legendario destacado sale en la mitad de los Legendarios.', coste: { ambar: 35 }, tiradas: 1, prob: { C: 0, R: 0.65, E: 0.28, L: 0.07 }, destacado: true },
];
export const PITY_L = 60;

export const NOMBRES_RIVALES = ['Odrán', 'Selvia', 'Marcús', 'Tea la Gris', 'Bastián', 'Irune', 'Cornelio', 'Vela Rota', 'Albor', 'Nísida', 'Faustino', 'Greta', 'Ulmo', 'Ysolda'];

// ---------------- Curvas ----------------
export const XP_JUGADOR = (n: number) => Math.round(60 * Math.pow(n, 1.55));
export const XP_ECO = (n: number) => Math.round(35 * Math.pow(n, 1.75));
export const ALIENTO_BASE = (n: number) => 20 + Math.floor(n / 2) * 2;
export const ALIENTO_REGEN_MS = 3 * 60 * 1000;
export const NIVEL_MAX_JUGADOR = 60;
export const ESTRELLAS_MAX = 3;
export const BRASA_MAX = 10;
export const CORO_BONUS = 0.15;
export const CORO_MAX = 5;
