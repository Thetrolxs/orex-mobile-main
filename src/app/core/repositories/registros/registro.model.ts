/** Modelos de los registros de terreno guardados localmente. */

/** REVISION es el registro rápido: deja constancia de que el polín o la estación está bien, sin formulario ni fotos. */
export type ClaseRegistro = 'INSPECCION' | 'MANTENIMIENTO' | 'REVISION';

/** Estado de sincronización del registro. El motor de la fase 3 hace avanzar estos estados. */
export type EstadoSync = 'PENDING' | 'IN_FLIGHT' | 'SYNCED' | 'FAILED_PERMANENT';

/** Datos de un registro recién capturado, antes de guardarse. */
export interface NuevoRegistro {
  readonly clase: ClaseRegistro;
  readonly tipo: 'POLIN' | 'ESTACION';
  readonly mesaId: number;
  readonly estacionId: number | null;
  readonly polinId: number | null;
  /** Snapshot del identificador de la ubicación al momento de capturar (ADR-16). */
  readonly estacionIdentificador: string | null;
  readonly polinIdentificador: string | null;
  readonly condicion: string;
  readonly criticidad: string | null;
  readonly tipoFalla: string | null;
  readonly tipoServicio: string | null;
  readonly tipoMantenimiento: string | null;
  readonly comentarios: string | null;
  /** Rutas relativas de las fotos en el almacenamiento privado. Una revisión no lleva fotos. */
  readonly fotoGeneral: string | null;
  readonly fotoDetalle: string | null;
  /** Fecha de captura del dispositivo, ISO-8601 en UTC. */
  readonly fechaCreacion: string;
}

/** Un registro ya persistido, con su id local y su estado de sincronización. */
export interface RegistroLocal extends NuevoRegistro {
  readonly id: number;
  readonly estadoSync: EstadoSync;
  readonly creadoEn: string;
}

/** Datos de una revisión rápida. La condición siempre es OPERATIVO y no hay fotos ni campos de formulario. */
export interface NuevaRevision {
  readonly tipo: 'POLIN' | 'ESTACION';
  readonly mesaId: number;
  readonly estacionId: number;
  readonly polinId: number | null;
  readonly estacionIdentificador: string | null;
  readonly polinIdentificador: string | null;
  /** Fecha de captura del dispositivo, ISO-8601 en UTC. */
  readonly fechaCreacion: string;
}
