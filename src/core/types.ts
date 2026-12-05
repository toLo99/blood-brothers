export type Afinidad = 'llama' | 'marea' | 'raiz' | 'sombra' | 'alba';
/** Oficio: triángulo de combate. Campana > Cadena > Vela > Campana. */
export type Oficio = 'campana' | 'vela' | 'cadena';
export type Temperamento = 'melancolico' | 'colerico' | 'vanidoso' | 'curioso';
export type Rareza = 'C' | 'R' | 'E' | 'L';
export type Estirpe = 'espectro' | 'bestia' | 'automata' | 'errante' | 'feerico' | 'golem';
export type StatKey = 'hp' | 'atk' | 'def' | 'agi' | 'sab';
export type Stats = Record<StatKey, number>;
export type Senda = 'alba' | 'ceniza';

export type TipoCanto =
  | 'golpe' | 'barrido' | 'drenaje' | 'cura' | 'cura_grupo' | 'escudo' | 'furia' | 'atar' | 'quemar' | 'provocar'
  | 'multigolpe' | 'sentencia' | 'amanecer';

export interface Canto {
  id: string;
  nombre: string;
  tipo: TipoCanto;
  poder: number;
  coste: number;   // Brasa
  desc: string;
}

export interface PlantillaEco {
  id: string;
  nombre: string;
  epiteto: string;
  rareza: Rareza;
  afinidad: Afinidad;
  oficio: Oficio;
  estirpe: Estirpe;
  temperamento: Temperamento;
  base: Stats;
  crec: Stats;
  canto: string;
  lore: string;
  nuevo?: boolean; // aparece por primera vez en III
}

export interface ClaseCustodio {
  id: string;
  nombre: string;
  desc: string;
  afinidad: Afinidad;
  oficio: Oficio;
  base: Stats;
  crec: Stats;
  canto: string;
  himno: string;
}

export type TipoReliquia = 'arma' | 'amuleto' | 'sello';
export type ModReliquia = Partial<Stats> & { brasa?: number; coro?: number };

export interface Reliquia {
  uid: string;
  tipo: TipoReliquia;
  rareza: Rareza;
  nombre: string;
  mejora: number;        // +0..+10
  mods: ModReliquia;
  portador?: string;     // uid del Eco
}

export interface Eco {
  uid: string;
  tid: string;
  nivel: number;
  xp: number;
  estrellas: number;     // 0..3
  senda: Senda | null;   // se elige al ganar la primera estrella
  bloqueado?: boolean;
}

export type ItemId =
  | 'vela_sebo' | 'sello_sangre' | 'elixir_aliento' | 'tonico' | 'esencia';

export interface ItemDef { id: ItemId; nombre: string; desc: string; precioAmbar?: number; precioCeniza?: number }

// ---------- Campaña ----------
export type TipoNodo = 'campamento' | 'combate' | 'elite' | 'cofre' | 'aldea' | 'santuario' | 'faro' | 'bastion';

export interface NodoMapa { id: number; x: number; y: number; tipo: TipoNodo; vecinos: number[] }

export interface LineaDialogo { quien: string; texto: string }

export interface Capitulo {
  id: string;
  num: number;
  nombre: string;
  desc: string;
  intro: LineaDialogo[];
  final: LineaDialogo[];
  nivel: number;
  enemigos: string[];
  elites: string[];
  jefe: string;
  afinidad: Afinidad;
  columnas: number;      // anchura del mapa generado
  heraldos: number;      // grupos iniciales
  fuerza: number;        // multiplicador de vida, ataque y sabiduría de los enemigos
}

export interface Heraldo { id: number; nodo: number; tids: string[]; nivel: number }

export interface EnemigoDef { tid: string; nivel: number; jefe?: boolean }

export type Encuentro =
  | { tipo: 'combate'; nodo: number; heraldo?: number; enemigos: EnemigoDef[]; emboscada: boolean; iniciativa: boolean; elite: boolean; jefe: boolean }
  | { tipo: 'cofre' | 'aldea' | 'santuario' | 'faro'; nodo: number };

export interface CampanaEnCurso {
  cap: string;
  semilla: number;
  nodos: NodoMapa[];
  pos: number;
  quietos: number;       // pasos que los Heraldos no se mueven (faro)
  revelado: boolean;     // el faro ilumina todo el mapa
  encuentro: Encuentro | null; // lo que está pasando ahora mismo en el nodo
  visitados: number[];   // nodos visibles/visitados
  despejados: number[];  // nodos cuyo evento ya se resolvió
  heraldos: Heraldo[];
  sigHeraldo: number;
  movs: number;
  hp: Record<string, number>;
  caidos: string[];
  botin: { ceniza: number; xp: number; reliquias: number; ecos: string[] };
}

export interface Recursos { ceniza: number; hierro: number; cera: number; saber: number }
export type RecursoId = keyof Recursos;
export type EdificioId = 'consistorio' | 'mercado' | 'fundicion' | 'cereria' | 'biblioteca' | 'forja' | 'hospicio' | 'campanario';

export interface Estado {
  version: number;
  creado: number;
  jugador: {
    nombre: string; clase: string; nivel: number; xp: number;
    aliento: number; alientoTs: number; ambar: number;
  };
  recursos: Recursos;
  produccionTs: number;
  edificios: Record<EdificioId, number>;
  investigado: string[];
  ecos: Eco[];
  reliquias: Reliquia[];
  banda: (string | null)[];    // 3 activos
  reserva: (string | null)[];  // 2 reservas
  items: Partial<Record<ItemId, number>>;
  capitulos: Record<string, { estrellas: boolean[]; superado: boolean }>;
  campana: CampanaEnCurso | null;
  rito: RitoEnCurso | null;
  vistos: string[];
  historiaVista: string[];
  pity: number;
  uidSeq: number;
  diario: { fecha: string; tickets: number; recogido: boolean; pactoGratis: boolean };
  duelos: { puntos: number; victorias: number; derrotas: number };
  eclipse: { ciclo: number; hpRestante: number; danioTotal: number; recompensas: number[] };
  ajustes: { velocidad: 1 | 2 | 4; sonido: boolean; auto: boolean };
  stats: { combates: number; victorias: number; invocaciones: number; pactos: number; coroMax: number };
}

export interface RitoEnCurso {
  tid: string;
  nivel: number;
  confianza: number;     // 0..100
  paso: number;          // pregunta actual (0..1); 2 = momento de ofrecer
  preguntas: number[];   // índices en el banco del temperamento
  ofrenda: boolean;      // ya se ofreció algo
  origen: 'campana' | 'aldea';
}
