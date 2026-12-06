/** Modelos de la cola de sincronización. */

export type EstadoOperacion = 'PENDING' | 'IN_FLIGHT' | 'SYNCED' | 'FAILED_PERMANENT';

export type TipoEntidad = 'INSPECCION' | 'MANTENIMIENTO' | 'REVISION';

/** Una operación pendiente de enviar al servidor. En v1 solo existe la operación CREATE. */
export interface OperacionSync {
  readonly id: number;
  readonly registroId: number;
  readonly entityType: TipoEntidad;
  readonly operacion: string;
  /** Identificador de idempotencia, generado en el móvil; se envía cuando el backend lo declare (D3). */
  readonly clientOperationId: string;
  readonly serverId: number | null;
  readonly estado: EstadoOperacion;
  readonly intentos: number;
  readonly proximoIntento: string | null;
  readonly ultimoError: string | null;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
}

/** Una operación de la cola con los datos de su registro, para mostrarla en el centro de sincronización. */
export interface OperacionConRegistro {
  readonly id: number;
  readonly registroId: number;
  readonly estado: EstadoOperacion;
  readonly intentos: number;
  readonly ultimoError: string | null;
  readonly actualizadoEn: string;
  readonly clase: TipoEntidad;
  readonly mesaId: number;
  readonly estacionIdentificador: string | null;
  readonly polinIdentificador: string | null;
  readonly condicion: string;
  readonly fechaCreacion: string;
}
