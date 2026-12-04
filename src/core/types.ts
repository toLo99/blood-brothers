export type Afinidad = 'llama' | 'marea' | 'raiz' | 'sombra' | 'alba';
export type Rareza = 'C' | 'R' | 'E' | 'L';
export type Estirpe = 'espectro' | 'bestia' | 'automata' | 'errante' | 'feerico' | 'golem';
export type StatKey = 'hp' | 'atk' | 'def' | 'agi' | 'sab';
export type Stats = Record<StatKey, number>;

export type TipoHabilidad =
  | 'golpe'      // daño fuerte a un objetivo
  | 'barrido'    // daño a todos los enemigos activos
  | 'drenaje'    // daño + cura propia
  | 'cura'       // cura al aliado más herido
  | 'cura_grupo' // cura a todos los aliados activos
  | 'escudo'     // sube defensa de aliados durante el combate
  | 'furia';     // sube ataque propio durante el combate

export interface Habilidad {
  id: string;
  nombre: string;
  tipo: TipoHabilidad;
  poder: number;      // multiplicador
  prob: number;       // probabilidad base de activarse (0..1)
  desc: string;
}

export interface PlantillaEco {
  id: string;
  nombre: string;
  epiteto: string;
  rareza: Rareza;
  afinidad: Afinidad;
  estirpe: Estirpe;
  base: Stats;        // stats a nivel 1
  crec: Stats;        // crecimiento por nivel
  habilidad: string;  // id de habilidad
  lore: string;
}

export interface ClaseCustodio {
  id: string;
  nombre: string;
  desc: string;
  afinidad: Afinidad;
  base: Stats;
  crec: Stats;
  habilidad: string;
}

export interface Eco {
  uid: string;
  tid: string;        // plantilla
  nivel: number;
  xp: number;
  estrellas: number;  // 0..3
  templado: Stats;    // bonus de cristales
  bloqueado?: boolean;
}

export type ItemId =
  | 'vela_sebo' | 'vela_plata'
  | 'elixir_aliento' | 'tonico'
  | 'cristal_hp' | 'cristal_atk' | 'cristal_def' | 'cristal_agi' | 'cristal_sab';

export interface ItemDef {
  id: ItemId;
  nombre: string;
  desc: string;
  precioAmbar?: number;
  precioCeniza?: number;
}

export interface Zona {
  id: string;
  nombre: string;
  desc: string;
  pasos: number;
  nivelEnemigo: number;
  enemigos: string[];    // plantillas posibles
  jefe: string;
  afinidad: Afinidad;
}

export interface Jugador {
  nombre: string;
  clase: string;
  nivel: number;
  xp: number;
  aliento: number;
  alientoTs: number;     // última regeneración
  ceniza: number;
  ambar: number;
}

export interface ExpedicionEnCurso {
  zona: string;
  paso: number;
  semilla: number;
  hp: Record<string, number>; // uid (o 'custodio') -> hp actual
  botin: { ceniza: number; xp: number; items: Partial<Record<ItemId, number>>; ecos: string[] };
  opciones: Puerta[];
  cautivo?: { tid: string; nivel: number };
}

export type TipoEvento = 'combate' | 'cofre' | 'ceniza' | 'descanso' | 'trampa' | 'nada' | 'jefe' | 'errante';
export interface Puerta { pista: '?' | 'combate' | 'cofre' | 'descanso' | 'jefe'; evento: TipoEvento }

export interface Estado {
  version: number;
  creado: number;
  jugador: Jugador;
  ecos: Eco[];
  banda: (string | null)[];      // 3 activos
  reserva: (string | null)[];    // 3 reservas
  items: Partial<Record<ItemId, number>>;
  zonasSuperadas: string[];
  expedicion: ExpedicionEnCurso | null;
  vistos: string[];              // bestiario
  pity: number;
  uidSeq: number;
  diario: { fecha: string; tickets: number; recogido: boolean };
  arena: { puntos: number; victorias: number; derrotas: number };
  plaga: { ciclo: number; hpRestante: number; danioTotal: number; recompensas: number[] };
  ajustes: { velocidad: 1 | 2 | 4; sonido: boolean };
  stats: { combates: number; victorias: number; invocaciones: number; capturas: number };
}
