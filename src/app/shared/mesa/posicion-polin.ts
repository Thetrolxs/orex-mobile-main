/**
 * Posiciones de un polín dentro de su estación, en el orden en que se muestran: de izquierda a derecha de la
 * correa, igual que en el mapa de calor de la web OREX. Una estación puede tener de una a cinco.
 * UNICO es el polín de una estación con uno solo y va al final.
 */
export const POSICIONES_POLIN = ['IZQUIERDO', 'CENTRAL_IZQUIERDO', 'CENTRAL', 'CENTRAL_DERECHO', 'DERECHO', 'UNICO'] as const;

export type PosicionPolin = (typeof POSICIONES_POLIN)[number];

const ABREVIATURAS: Record<PosicionPolin, string> = {
  IZQUIERDO: 'PI',
  CENTRAL_IZQUIERDO: 'PCI',
  CENTRAL: 'PC',
  CENTRAL_DERECHO: 'PCD',
  DERECHO: 'PD',
  UNICO: 'PU',
};

/** Lugar de la posición en el orden de la web. Una posición desconocida o vacía va después de todas. */
export function ordenPosicion(posicion: string | null): number {
  const indice = POSICIONES_POLIN.indexOf(posicion as PosicionPolin);
  return indice >= 0 ? indice : POSICIONES_POLIN.length;
}

/** Rótulo corto de la posición, como los sufijos de los identificadores: PI, PC, PD. */
export function abreviaturaPosicion(posicion: string): string {
  return ABREVIATURAS[posicion as PosicionPolin] ?? posicion;
}

/** Expresión SQL que ordena por posición, para usar en un ORDER BY sobre la columna indicada. */
export function sqlOrdenPosicion(columna: string): string {
  const casos = POSICIONES_POLIN.map((posicion, indice) => `WHEN '${posicion}' THEN ${indice}`).join(' ');
  return `CASE ${columna} ${casos} ELSE ${POSICIONES_POLIN.length} END`;
}
