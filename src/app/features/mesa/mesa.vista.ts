/** Funciones puras de la pantalla de mesa, sin dependencias de Angular ni de Ionic. */

/** Lo mínimo de una estación o un polín que necesita la revisión rápida. */
export interface ElementoRevisable {
  readonly id: number;
  readonly identificador: string | null;
  readonly estado: string | null;
}

/** Lo mínimo de un registro local que necesita la vista. */
export interface RegistroVista {
  readonly clase: string;
  readonly tipo: string;
  readonly estacionId: number | null;
  readonly polinId: number | null;
  readonly fechaCreacion: string;
}

/**
 * Una revisión rápida solo confirma que algo está bien. Si el polín o la estación está en observación
 * o crítico hay que registrarlo con una inspección o un mantenimiento, para no borrar el hallazgo.
 */
export function puedeRevisar(estado: string | null): boolean {
  return estado === null || estado === 'OPERATIVO' || estado === 'SIN_ESTADO';
}

/**
 * Polines de una estación que el botón «revisar todos» registraría. Solo hay acción si todos los polines
 * cumplen el requisito de la revisión rápida; con uno en observación o crítico la lista queda vacía,
 * porque ese polín pide inspección o mantenimiento. Los ya revisados hoy se saltan.
 */
export function polinesPorRevisar<T extends ElementoRevisable>(polines: readonly T[], revisados: ReadonlySet<string>): T[] {
  if (polines.length === 0 || !polines.every(polin => puedeRevisar(polin.estado))) {
    return [];
  }
  return polines.filter(polin => !revisados.has(claveRevision('POLIN', polin.id)));
}

/** Todos los polines de la estación ya tienen su revisión de hoy. */
export function todosRevisados(polines: readonly ElementoRevisable[], revisados: ReadonlySet<string>): boolean {
  return polines.length > 0 && polines.every(polin => revisados.has(claveRevision('POLIN', polin.id)));
}

/** Clave de un polín o una estación para buscar si ya fue revisado. */
export function claveRevision(tipo: 'POLIN' | 'ESTACION', id: number): string {
  return `${tipo}:${id}`;
}

/**
 * Polines y estaciones con una revisión hecha hoy en este equipo. Sirve para marcar el botón como
 * hecho y no registrar dos veces lo mismo. El día se compara en la hora local del dispositivo.
 */
export function revisadosHoy(registros: readonly RegistroVista[], ahora: Date = new Date()): ReadonlySet<string> {
  const hoy = diaLocal(ahora);
  const claves = new Set<string>();
  for (const registro of registros) {
    if (registro.clase !== 'REVISION' || diaLocal(new Date(registro.fechaCreacion)) !== hoy) {
      continue;
    }
    if (registro.tipo === 'POLIN' && registro.polinId !== null) {
      claves.add(claveRevision('POLIN', registro.polinId));
    } else if (registro.tipo === 'ESTACION' && registro.estacionId !== null) {
      claves.add(claveRevision('ESTACION', registro.estacionId));
    }
  }
  return claves;
}

function diaLocal(fecha: Date): string {
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}
