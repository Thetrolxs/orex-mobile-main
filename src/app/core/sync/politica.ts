import { ResultadoEnvio } from '../repositories/sync/sincronizador.repository';

/** Clasificación de un error de envío para decidir cómo seguir. */
export type Clasificacion = 'PAUSA' | 'PERMANENTE' | 'TRANSITORIO';

/** Máximo de intentos de una operación antes de darla por fallida de forma permanente. */
export const MAX_INTENTOS = 5;

/**
 * Clasifica un estado HTTP. 401 pausa la corrida (sesión expirada). Red caída, timeout, 429 y 5xx
 * son transitorios y se reintentan. El resto (4xx) no se arreglan reintentando.
 */
export function clasificarError(status: number): Clasificacion {
  if (status === 401) {
    return 'PAUSA';
  }
  if (status === 0 || status === 408 || status === 429 || status >= 500) {
    return 'TRANSITORIO';
  }
  return 'PERMANENTE';
}

/** Backoff exponencial con tope de 5 minutos. */
export function backoffMs(intentos: number): number {
  const base = 5000;
  const bruto = base * 2 ** Math.min(intentos, 6);
  return Math.min(bruto, 5 * 60_000);
}

export function proximoIntentoIso(intentos: number, ahora = Date.now()): string {
  return new Date(ahora + backoffMs(intentos)).toISOString();
}

/** Qué hacer con una operación tras intentar enviarla. */
export type Accion =
  | { readonly tipo: 'SINCRONIZADA'; readonly serverId: number }
  | { readonly tipo: 'PERMANENTE'; readonly error: string }
  | { readonly tipo: 'REINTENTO'; readonly proximoIntento: string; readonly error: string }
  | { readonly tipo: 'PAUSA'; readonly error: string };

/** Decide la acción según el resultado del envío y los intentos ya realizados. */
export function decidirAccion(resultado: ResultadoEnvio, intentosPrevios: number, ahora = Date.now()): Accion {
  if (resultado.tipo === 'OK') {
    return { tipo: 'SINCRONIZADA', serverId: resultado.serverId };
  }
  if (resultado.tipo === 'SIN_EVIDENCIA') {
    return { tipo: 'PERMANENTE', error: 'Evidencia no guardada en el servidor' };
  }

  const clase = clasificarError(resultado.status);
  if (clase === 'PAUSA') {
    return { tipo: 'PAUSA', error: 'Sesión expirada. Vuelve a iniciar sesión para sincronizar.' };
  }
  if (clase === 'PERMANENTE') {
    return { tipo: 'PERMANENTE', error: resultado.mensaje };
  }

  const intentos = intentosPrevios + 1;
  if (intentos >= MAX_INTENTOS) {
    return { tipo: 'PERMANENTE', error: `Agotados los reintentos. ${resultado.mensaje}` };
  }
  return { tipo: 'REINTENTO', proximoIntento: proximoIntentoIso(intentos, ahora), error: resultado.mensaje };
}
