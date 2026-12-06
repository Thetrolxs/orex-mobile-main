/** Enumeraciones del Anexo B del D1, exactamente como las declara el backend OREX. */

export const CONDICIONES = ['OPERATIVO', 'NO_OPERATIVO', 'OBSERVACION', 'SIN_ESTADO'] as const;
export const CRITICIDADES = ['INMEDIATO', 'URGENTE', 'PLANIFICADO'] as const;
export const TIPOS_SERVICIO = ['OUTAGE', 'SHUT_DOWN', 'WEEKEND'] as const;
export const TIPOS_MANTENIMIENTO = ['CAMBIO', 'REPARACION'] as const;

export const TIPOS_FALLA_POLIN = [
  'CON_CARGA_ACUMULADA',
  'CON_RUIDO_Y_GOLPETEO',
  'CON_TEMPERATURA',
  'DE_IMPACTO_SIN_REVESTIMIENTO',
  'DESBOCADO',
  'DESGASTADO',
  'DIAMETRO_INCORRECTO',
  'INADECUADO',
  'INEXISTENTE',
  'TRABADO',
] as const;

export const TIPOS_FALLA_ESTACION = ['OREJA_DANADA', 'CAIDA', 'DESNIVELADA', 'FRACTURADA'] as const;

export type TipoRegistro = 'POLIN' | 'ESTACION';

/**
 * Fallas que aplican según el tipo de registro. Las fallas de polines Garland quedan pendientes
 * de que GESTA defina cómo se reconoce una estación Garland (no hay tipo para eso hoy).
 */
export function fallasPara(tipo: TipoRegistro): readonly string[] {
  return tipo === 'ESTACION' ? TIPOS_FALLA_ESTACION : TIPOS_FALLA_POLIN;
}

/** Convierte un token de enumeración en una etiqueta legible. CON_RUIDO_Y_GOLPETEO → "Con ruido y golpeteo". */
export function etiquetaEnum(valor: string): string {
  const texto = valor.replace(/_/g, ' ').toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
