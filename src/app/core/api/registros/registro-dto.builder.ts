/**
 * Construye el DTO que viaja en el multipart de creación. El backend usa un ObjectMapper propio que
 * rechaza cualquier propiedad desconocida, también anidada (D1-06), así que solo se incluyen campos
 * declarados en InspeccionDTO / MantenimientoDTO. No se envían id, rutaFoto*, applicationUser ni
 * inspeccion (los asigna el servidor). clientOperationId solo se agrega si el backend lo declara (D3).
 */

export type TipoRegistro = 'POLIN' | 'ESTACION';

/** Datos de un registro local necesarios para armar el DTO. */
export interface EntradaRegistroDto {
  readonly tipo: TipoRegistro;
  readonly estacionId: number | null;
  readonly polinId: number | null;
  readonly condicion: string;
  readonly criticidad: string | null;
  readonly tipoFalla: string | null;
  readonly tipoServicio: string | null;
  readonly tipoMantenimiento: string | null;
  readonly comentarios: string | null;
  /** ISO-8601 en UTC con Z, exigido por el servidor. */
  readonly fechaCreacion: string;
}

export interface OpcionesDto {
  readonly enviarClientOperationId: boolean;
  readonly clientOperationId?: string;
}

/** DTO de inspección. Incluye criticidad; no incluye tipoMantenimiento. */
export function construirInspeccionDto(entrada: EntradaRegistroDto, opciones: OpcionesDto): Record<string, unknown> {
  const dto: Record<string, unknown> = {
    fechaCreacion: entrada.fechaCreacion,
    condicion: entrada.condicion,
    criticidad: entrada.criticidad,
    tipoFalla: entrada.tipoFalla,
    tipo: entrada.tipo,
    tipoServicio: entrada.tipoServicio,
    comentarios: entrada.comentarios,
    ...ubicacion(entrada),
  };
  agregarClientOperationId(dto, opciones);
  return dto;
}

/** DTO de mantenimiento. Incluye tipoMantenimiento; no incluye criticidad ni inspeccion. */
export function construirMantenimientoDto(entrada: EntradaRegistroDto, opciones: OpcionesDto): Record<string, unknown> {
  const dto: Record<string, unknown> = {
    fechaCreacion: entrada.fechaCreacion,
    condicion: entrada.condicion,
    tipoFalla: entrada.tipoFalla,
    tipo: entrada.tipo,
    tipoServicio: entrada.tipoServicio,
    tipoMantenimiento: entrada.tipoMantenimiento,
    comentarios: entrada.comentarios,
    ...ubicacion(entrada),
  };
  agregarClientOperationId(dto, opciones);
  return dto;
}

/** Datos de una revisión rápida necesarios para armar su DTO. */
export interface EntradaRevisionDto {
  readonly tipo: TipoRegistro;
  readonly estacionId: number | null;
  readonly polinId: number | null;
  readonly fechaCreacion: string;
}

/**
 * DTO de revisión. Solo lleva la fecha, el tipo y la ubicación. El identificador de operación va
 * siempre, porque el recurso de revisiones nació con él y deduplica los reintentos.
 */
export function construirRevisionDto(entrada: EntradaRevisionDto, clientOperationId: string): Record<string, unknown> {
  return {
    fechaCreacion: entrada.fechaCreacion,
    tipo: entrada.tipo,
    ...ubicacion(entrada),
    clientOperationId,
  };
}

/** POLIN lleva polin.id con su estacion.id anidada; ESTACION lleva solo estacion.id (RI-03). */
function ubicacion(entrada: Pick<EntradaRegistroDto, 'tipo' | 'estacionId' | 'polinId'>): Record<string, unknown> {
  if (entrada.tipo === 'POLIN') {
    return { polin: { id: entrada.polinId, estacion: { id: entrada.estacionId } } };
  }
  return { estacion: { id: entrada.estacionId } };
}

function agregarClientOperationId(dto: Record<string, unknown>, opciones: OpcionesDto): void {
  if (opciones.enviarClientOperationId && opciones.clientOperationId) {
    dto['clientOperationId'] = opciones.clientOperationId;
  }
}
