/** Presentación de las clases de registro, compartida por las pantallas que los listan. */

/** Nombre legible de la clase de un registro. */
export function etiquetaClase(clase: string): string {
  switch (clase) {
    case 'INSPECCION':
      return 'Inspección';
    case 'MANTENIMIENTO':
      return 'Mantenimiento';
    case 'REVISION':
      return 'Revisión';
    default:
      return clase;
  }
}

/** Clase de la barra lateral de la tarjeta: naranja para inspección, azul acero para mantenimiento y verde para revisión. */
export function barraClase(clase: string): string {
  switch (clase) {
    case 'INSPECCION':
      return 'estado--insp';
    case 'REVISION':
      return 'estado--ok';
    default:
      return 'estado--steel';
  }
}
