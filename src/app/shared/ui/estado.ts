/** Estados de un polín o una estación por los que la app permite filtrar. */
export type EstadoFiltro = 'NO_OPERATIVO' | 'OBSERVACION' | 'OPERATIVO';

/** Clase del badge global (src/styles.scss) que corresponde a un estado. */
export function claseBadgeEstado(estado: string | null): string {
  switch (estado) {
    case 'OPERATIVO':
      return 'badge badge--ok';
    case 'OBSERVACION':
      return 'badge badge--obs';
    case 'NO_OPERATIVO':
      return 'badge badge--no';
    default:
      return 'badge';
  }
}

/** Etiqueta legible del estado. La versión corta es la de la guía visual: OK, OBS y Falla. */
export function etiquetaEstado(estado: string | null, corta = false): string {
  switch (estado) {
    case 'OPERATIVO':
      return corta ? 'OK' : 'Operativo';
    case 'OBSERVACION':
      return corta ? 'OBS' : 'Observación';
    case 'NO_OPERATIVO':
      return corta ? 'Falla' : 'Crítico';
    default:
      return 'Sin estado';
  }
}

/** Clase `estado--*` de la tarjeta de registro para un estado, o cadena vacía si no lo tiene. */
export function claseBarraEstado(estado: string | null): string {
  switch (estado) {
    case 'OPERATIVO':
      return 'estado--ok';
    case 'OBSERVACION':
      return 'estado--obs';
    case 'NO_OPERATIVO':
      return 'estado--no';
    default:
      return '';
  }
}

/** Separa los miles con punto, como se escribe en Chile. 18411 → "18.411". */
export function miles(valor: number): string {
  return String(Math.trunc(valor)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
