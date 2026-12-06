/** Modelos locales del catálogo. Reflejan las filas guardadas en SQLite, no el DTO del backend. */

/** Faena ofrecida para preparar terreno. */
export interface OpcionFaena {
  readonly id: number;
  readonly nombre: string | null;
}

/** Mesa ofrecida en el selector de Preparar terreno (antes de descargar). */
export interface MesaOpcion {
  readonly id: number;
  readonly identificador: string | null;
  readonly correaId: number;
}

/** Mesas de una correa, agrupadas para el multi-select de Preparar terreno. */
export interface CorreaConMesas {
  readonly correa: { readonly id: number; readonly tagId: string | null; readonly descripcion: string | null };
  readonly mesas: readonly MesaOpcion[];
}

/** Niveles de la jerarquía, en el orden en que se descargan. */
export type NivelCatalogo = 'faena' | 'areas' | 'correas' | 'mesas' | 'estaciones' | 'polines';

/** Avance de una descarga, para la barra de progreso. */
export interface ProgresoCatalogo {
  readonly nivel: NivelCatalogo;
  readonly hechos: number;
  readonly total: number;
}

/** Conteo por nivel del catálogo guardado. */
export interface TotalesCatalogo {
  readonly areas: number;
  readonly correas: number;
  readonly mesas: number;
  readonly estaciones: number;
  readonly polines: number;
}

/** Resultado de una descarga aplicada al catálogo operativo. */
export interface ResumenCatalogo {
  readonly faenaId: number;
  readonly faenaNombre: string | null;
  readonly totales: TotalesCatalogo;
  /** Estaciones cuyo conteo de polines no calzó con `cantidadPolines`. Dato de calidad, no bloquea. */
  readonly polinesIncompletos: number;
  readonly actualizadoEn: string;
}

/** Estado del catálogo guardado en el dispositivo. */
export interface EstadoCatalogo {
  readonly faenaId: number;
  readonly faenaNombre: string | null;
  readonly actualizadoEn: string;
  readonly totales: TotalesCatalogo;
}

// Filas del catálogo operativo tal como se consultan desde SQLite (claves en camelCase por alias).

export interface FaenaLocal {
  readonly id: number;
  readonly nombre: string | null;
}

export interface AreaLocal {
  readonly id: number;
  readonly nombre: string | null;
}

export interface CorreaLocal {
  readonly id: number;
  readonly tagId: string | null;
  readonly descripcion: string | null;
  readonly areaId: number;
}

export interface MesaLocal {
  readonly id: number;
  readonly identificador: string | null;
  readonly descripcion: string | null;
  readonly tipo: string | null;
  readonly correaId: number;
}

export interface EstacionLocal {
  readonly id: number;
  readonly identificador: string | null;
  readonly descripcion: string | null;
  readonly tipoEstacion: string | null;
  readonly cantidadPolines: number | null;
  readonly estado: string | null;
  readonly mesaId: number;
}

export interface PolinLocal {
  readonly id: number;
  readonly identificador: string | null;
  readonly descripcion: string | null;
  readonly posicionPolin: string | null;
  readonly tipoPolin: string | null;
  readonly estado: string | null;
  readonly codigoSap: string | null;
  readonly estacionId: number;
}

/** Mesa con su ubicación resuelta (correa, área y faena) para encabezar la vista. */
export interface MesaContexto {
  readonly mesa: MesaLocal;
  readonly correa: CorreaLocal | null;
  readonly area: AreaLocal | null;
  readonly faena: FaenaLocal | null;
}

/** Una estación de la mesa con sus polines, para el hub de mesa. */
export interface EstacionConPolines {
  readonly estacion: EstacionLocal;
  readonly polines: readonly PolinLocal[];
}

/** Estado operacional de un polín, normalizado a los cuatro casos del mapa de calor. */
export type EstadoPolin = 'OPERATIVO' | 'OBSERVACION' | 'NO_OPERATIVO' | 'SIN_ESTADO';

/** Conteo de polines por estado, para los KPIs del resumen. */
export interface ConteoEstados {
  readonly operativo: number;
  readonly observacion: number;
  readonly noOperativo: number;
  readonly sinEstado: number;
  readonly total: number;
}

/** Una mesa del catálogo con cuántos polines tiene en cada estado, para listar una correa. */
export interface MesaConConteos extends MesaLocal {
  readonly polines: number;
  readonly noOperativo: number;
  readonly observacion: number;
  readonly operativo: number;
}

/** Una mesa con su estado agregado (el peor de sus polines) y cuántos polines tiene en cada estado. */
export interface MesaResumen {
  readonly id: number;
  readonly identificador: string | null;
  readonly estado: EstadoPolin;
  readonly noOperativo: number;
  readonly observacion: number;
  readonly operativo: number;
}

/** Totales de una correa: polines por estado y en cuántas mesas hay críticos u observaciones. */
export interface TotalesCorrea {
  readonly polines: number;
  readonly noOperativo: number;
  readonly observacion: number;
  readonly operativo: number;
  readonly mesasConCriticos: number;
  readonly mesasConObservacion: number;
}

/** Las mesas de una correa con sus totales, para el Inicio por correa. */
export interface CorreaResumen {
  readonly correa: CorreaLocal;
  readonly mesas: readonly MesaResumen[];
  readonly totales: TotalesCorrea;
}

/** Resumen de la faena descargada para el Inicio. */
export interface ResumenFaena {
  readonly faena: FaenaLocal | null;
  readonly totales: ConteoEstados;
  readonly correas: readonly CorreaResumen[];
}

/** Ubicación resuelta de un registro, para el snapshot al capturar (ADR-16). */
export interface UbicacionRegistro {
  readonly mesaId: number;
  readonly estacionId: number | null;
  readonly estacionIdentificador: string | null;
  readonly polinId: number | null;
  readonly polinIdentificador: string | null;
}
