/**
 * tabla-datos: tabla de registros sin dependencias.
 * Tipos del elemento `<tabla-datos>`, del motor sin interfaz y del formato de condiciones.
 */

// --- Campos ------------------------------------------------------------------

export type TipoCampo =
    | "texto" | "numero" | "moneda" | "fecha" | "fechahora"
    | "booleano" | "seleccion" | "relacion" | "etiquetas";

export const TIPOS: ReadonlyArray<TipoCampo>;

export interface DefinicionCampo {
    /** Por defecto `texto`. */
    tipo?: TipoCampo;
    etiqueta?: string;
    /** Selección: `[clave, etiqueta]` en el orden en que se muestran. */
    opciones?: ReadonlyArray<readonly [string | number, string]>;
    decimales?: number;
    /** Código ISO de la moneda (`PYG`, `USD`…). */
    moneda?: string;
    /** Total al pie y en las filas de grupo. */
    sumar?: boolean;
    /** Empieza oculta; se muestra desde el menú de columnas. */
    opcional?: boolean;
    /** Nunca es columna (sí se puede buscar y filtrar). */
    oculto?: boolean;
    buscable?: boolean;
    ordenable?: boolean;
    /** No aparece en «Agrupar». */
    agrupable?: boolean;
    /** Modo servidor: valores de una relación que coinciden con lo escrito. */
    buscarOpciones?: (texto: string, limite: number) => Promise<OpcionValor[]>;
}

export interface OpcionValor {
    valor: unknown;
    etiqueta: string;
}

export type Registro = Record<string, unknown>;

// --- Condiciones ---------------------------------------------------------------

export type Operador =
    | "contiene" | "no_contiene" | "=" | "!=" | "empieza"
    | "<" | ">" | "<=" | ">=" | "entre"
    | "en_periodo" | "en" | "no_en"
    | "con_valor" | "sin_valor" | "es_verdadero" | "es_falso";

export type PeriodoRelativo =
    | "hoy" | "ultimos_7_dias" | "ultimos_30_dias" | "mes_en_curso"
    | "mes_pasado" | "anio_en_curso" | "ultimos_12_meses";

export const PERIODOS: ReadonlyArray<PeriodoRelativo>;

/** Operadores que ofrece el editor por tipo de campo. */
export const OPERADORES: Readonly<Record<TipoCampo, ReadonlyArray<Operador>>>;

export interface Regla {
    campo: string;
    operador: Operador;
    /**
     * Según el operador: un valor, `[desde, hasta]` para `entre`, una lista para
     * `en`/`no_en`, un período o `{ desde, hasta }` (`AAAA-MM-DD`) para `en_periodo`.
     */
    valor?: unknown;
    /** Nombres visibles de los valores elegidos: solo para mostrar la regla. */
    etiquetas?: string[];
}

export type Condicion = Regla | { y: Condicion[] } | { o: Condicion[] } | { no: Condicion };

export interface Orden {
    campo: string;
    descendente?: boolean;
}

export function esRegla(nodo: unknown): nodo is Regla;
/** Aplana conectores iguales y descarta los vacíos; `null` significa «todo». */
export function normalizar(nodo: unknown): Condicion | null;
/** Rango de un período relativo, ambos extremos incluidos. */
export function rangoDePeriodo(periodo: PeriodoRelativo, ahora?: Date): { desde: string; hasta: string } | null;

// --- Agrupar -------------------------------------------------------------------

export type PeriodoDeAgrupacion = "anio" | "trimestre" | "mes" | "semana" | "dia";

export interface NivelDeAgrupacion {
    campo: string;
    /** Solo para fechas; por defecto `mes`. */
    periodo?: PeriodoDeAgrupacion;
}

export interface Grupo {
    /** Vacía en el grupo de registros sin valor. */
    clave: string;
    etiqueta: string | number | null;
    cantidad: number;
    totales: Record<string, number>;
    /** Condición que vuelve a encontrar los registros del grupo. */
    condicion: Condicion;
}

// --- Motor sin interfaz --------------------------------------------------------

export interface PedidoDeConsulta {
    condicion?: Condicion | null;
    orden?: Orden[];
    desde?: number;
    limite?: number;
    /** Campos numéricos a sumar. */
    sumar?: string[];
    /** Momento de referencia para los períodos relativos. */
    ahora?: Date;
}

export interface ResultadoDeConsulta<R = Registro> {
    registros: R[];
    total: number;
    totales: Record<string, number>;
}

export class MotorDatos<R = Registro> {
    static crear<R = Registro>(opciones: {
        datos?: R[];
        campos?: Record<string, DefinicionCampo>;
        idioma?: string;
        textos?: { si?: string; no?: string; trimestre?: string; semana?: string };
    }): Promise<MotorDatos<R>>;
    readonly campos: Record<string, DefinicionCampo>;
    readonly cantidad: number;
    /** Datos nuevos con los mismos campos. */
    actualizar(datos: R[]): void;
    /** Valores distintos de un campo de categorías, para ofrecer al filtrar. */
    valoresDe(campo: string): OpcionValor[];
    consultar(pedido?: PedidoDeConsulta): ResultadoDeConsulta<R> & { indices: Uint32Array };
    agrupar(pedido: { condicion?: Condicion | null; campo: string; periodo?: PeriodoDeAgrupacion; sumar?: string[]; ahora?: Date }): Grupo[];
    todosLosDeLaConsulta(): R[];
}

/** Comparador de textos del idioma (orden alfabético con tildes y números). */
export function coladorPara(idioma: string): Intl.Collator;

/** Traduce una condición al programa del núcleo (uso interno avanzado). */
export function compilar(condicion: Condicion | null, columnas: Map<string, unknown>, ahora?: Date): { programa: number[]; textos: string[] };

// --- Modelo de búsqueda ----------------------------------------------------------

export interface FiltroPredefinido {
    /** Identificador único. */
    nombre: string;
    etiqueta: string;
    /** Los filtros con el mismo grupo se unen con «o». */
    grupo?: string;
    condicion: Condicion;
}

export type GrupoDeBusqueda =
    | { id: number; tipo: "campo"; campo: string; valores: { operador: Operador; valor: unknown; etiqueta: string }[] }
    | { id: number; tipo: "filtro"; clave: string; nombres: string[] }
    | { id: number; tipo: "regla"; condicion: Condicion; descripcion: string };

/** Facetas del buscador: grupos unidos con «y», valores de un grupo con «o». */
export class Consulta {
    constructor(filtros?: FiltroPredefinido[]);
    readonly grupos: GrupoDeBusqueda[];
    readonly filtros: FiltroPredefinido[];
    readonly agrupacion: NivelDeAgrupacion[];
    readonly estado: GrupoDeBusqueda[];
    condicion(): Condicion | null;
    condicionDeGrupo(grupo: GrupoDeBusqueda): Condicion | null;
    filtroActivo(nombre: string): boolean;
    agregarValor(campo: string, valor: { operador: Operador; valor: unknown; etiqueta: string }): void;
    alternarFiltro(nombre: string): void;
    agregarCondicion(condicion: Condicion, describir: (condicion: Condicion) => string, reemplazar?: number): void;
    quitar(id: number): void;
    quitarUltimo(): void;
    limpiar(): void;
    alternarAgrupacion(campo: string, periodo?: PeriodoDeAgrupacion): void;
    fijarAgrupacion(niveles: NivelDeAgrupacion[], campoValido?: (campo: string) => boolean): void;
    quitarAgrupacion(): void;
    restaurar(grupos: unknown, campoValido?: (campo: string) => boolean): void;
}

// --- Idiomas e íconos -------------------------------------------------------------

/** Textos de la interfaz. Ver `web/idiomas/es.js` para la forma completa. */
export type Textos = Record<string, unknown>;

export function idiomasDisponibles(): string[];
/** Suma o reemplaza un idioma; lo que falte se toma del español. */
export function agregarIdioma(codigo: string, textos: Textos): void;
export function textosPara(idioma?: string, personalizados?: Textos): Textos;

export type NombreDeIcono =
    | "buscar" | "filtro" | "cerrar" | "tilde" | "flecha" | "subir" | "bajar" | "anterior" | "siguiente"
    | "submenu" | "agrupar" | "columnas" | "agregar" | "anidar" | "borrar" | "editar";

export const ICONOS: Readonly<Record<NombreDeIcono, string>>;
/** Reemplaza íconos por los del proyecto (SVG en texto). Llamar antes de crear las tablas. */
export function personalizarIconos(iconos: Partial<Record<NombreDeIcono, string>>): void;

// --- Elemento <tabla-datos> ---------------------------------------------------------

export interface PedidoAlProveedor {
    condicion: Condicion | null;
    orden: Orden[];
    desde: number;
    limite: number;
    sumar: string[];
}

export interface GrupoDelServidor {
    /** `null` para el grupo de registros sin valor. */
    valor: unknown;
    etiqueta: string | number | null;
    cantidad: number;
    totales?: Record<string, number>;
    /** Si falta, se arma con `valor`. */
    condicion?: Condicion;
}

export interface EstadoTabla {
    grupos: GrupoDeBusqueda[];
    agrupacion: NivelDeAgrupacion[];
    orden: Orden[];
    columnas: string[];
    /** Anchos fijados a mano, en píxeles. */
    anchos: Record<string, number>;
}

export interface OpcionesCarga<R = Registro> {
    campos: Record<string, DefinicionCampo>;
    /** Registros en memoria: todo se resuelve en el navegador. */
    datos?: R[];
    /** Modo servidor: cada consulta la resuelve tu API. */
    proveedor?: (pedido: PedidoAlProveedor) => Promise<{ registros: R[]; total: number; totales?: Record<string, number> }>;
    /** Modo servidor: valores de un campo que coinciden con lo escrito. */
    buscarOpciones?: (campo: string, texto: string, limite: number) => Promise<OpcionValor[]>;
    /** Modo servidor: grupos para «Agrupar»; sin él, el botón no aparece. */
    agrupador?: (pedido: { condicion: Condicion | null; campo: string; periodo?: PeriodoDeAgrupacion; sumar: string[] }) => Promise<GrupoDelServidor[]>;
    /** Columnas visibles al empezar, en orden. */
    columnas?: string[];
    /** Columnas que empiezan ocultas. */
    opcionales?: string[];
    filtros?: FiltroPredefinido[];
    orden?: Orden[];
    sumar?: string[];
    /** Registros por página (80). */
    limite?: number;
    /** Campo que identifica un registro (`"id"`). */
    clave?: string;
    seleccionable?: boolean;
    /** `es-PY` por defecto. */
    idioma?: string;
    textos?: Textos;
    /** Campos que ofrece «Agrupar». */
    agrupaciones?: string[];
    /** Agrupación inicial. */
    agrupacion?: NivelDeAgrupacion[];
    /** Estado guardado antes (búsqueda, agrupación, orden, columnas, anchos). */
    estado?: Partial<EstadoTabla>;
}

export interface DetalleFila<R = Registro> {
    registro: R;
    clave: unknown;
}

export interface DetalleCambio {
    condicion: Condicion | null;
    orden: Orden[];
    desde: number;
    limite: number;
    get estado(): EstadoTabla;
    /** Acepta un estado parcial; lo desconocido se descarta. */
    set estado(estado: Partial<EstadoTabla>);
}

export class ElementoTablaDatos<R = Registro> extends HTMLElement {
    cargar(opciones: OpcionesCarga<R>): Promise<void>;
    /** Vuelve a pedir la página actual (p. ej., después de guardar un registro). */
    recargar(): Promise<void>;
    readonly condicion: Condicion | null;
    get estado(): EstadoTabla;
    /** Acepta un estado parcial; lo desconocido se descarta. */
    set estado(estado: Partial<EstadoTabla>);
    /** Claves de los registros marcados. */
    readonly seleccion: unknown[];
    readonly resultado: ResultadoDeConsulta<R>;
}

declare global {
    interface HTMLElementTagNameMap {
        "tabla-datos": ElementoTablaDatos;
    }
    interface HTMLElementEventMap {
        /** Se tocó un registro. */
        fila: CustomEvent<DetalleFila>;
        /** Cambiaron las casillas marcadas. */
        seleccion: CustomEvent<{ claves: unknown[] }>;
        /** Cambió la búsqueda, el orden, la página, la agrupación o las columnas. */
        cambio: CustomEvent<DetalleCambio>;
    }
}
