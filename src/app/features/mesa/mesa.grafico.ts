/** Modelo del gráfico de la mesa: una columna por estación y una celda por polín. Funciones puras. */

import { POSICIONES_POLIN, abreviaturaPosicion, ordenPosicion } from '../../shared/mesa/posicion-polin';

/** Lo que el gráfico necesita de un polín. */
export interface PolinGrafico {
  readonly id: number;
  readonly identificador: string | null;
  /** Posición en la estación: IZQUIERDO, CENTRAL, DERECHO y las demás del catálogo. */
  readonly posicionPolin: string | null;
  readonly estado: string | null;
}

/** Lo que el gráfico necesita de una estación con sus polines. */
export interface EstacionGrafico {
  readonly estacion: { readonly id: number; readonly identificador: string | null; readonly estado: string | null };
  readonly polines: readonly PolinGrafico[];
}

/** Lo que el gráfico necesita de un registro local. */
export interface RegistroGrafico {
  readonly tipo: string;
  readonly polinId: number | null;
  readonly fechaCreacion: string;
  readonly estadoSync: string;
}

export interface CeldaGrafico {
  readonly polinId: number;
  readonly estado: string | null;
  /** Texto dentro de la celda: «!» en crítico, «·» en observación y «✓» si está bien y tiene registro hoy. */
  readonly marca: string;
  /** Tiene una inspección, un mantenimiento o una revisión de hoy en este equipo. */
  readonly hoy: boolean;
  /** Tiene un registro que todavía no llegó al servidor. */
  readonly pendiente: boolean;
  readonly titulo: string;
}

export interface ColumnaGrafico {
  readonly estacionId: number;
  /** Valor del acordeón de la estación, para abrirla desde el gráfico. */
  readonly clave: string;
  readonly nombre: string;
  readonly estado: string | null;
  /** Una posición por fila del gráfico. Queda en null donde la estación no tiene polín en esa fila. */
  readonly celdas: readonly (CeldaGrafico | null)[];
  readonly conRegistroHoy: number;
}

export interface GraficoMesa {
  /** Rótulos de las filas, de PI a PD. Vacío si algún polín no trae una posición conocida. */
  readonly filas: readonly string[];
  readonly columnas: readonly ColumnaGrafico[];
  readonly polines: number;
  readonly conRegistroHoy: number;
  /** Estados que aparecen en la mesa, entre polines y estaciones, para acortar la leyenda. */
  readonly estados: ReadonlySet<string>;
  readonly hayPendientes: boolean;
}

const ESTADOS = ['OPERATIVO', 'OBSERVACION', 'NO_OPERATIVO'];
const NOMBRES: Record<string, string> = { OPERATIVO: 'Operativo', OBSERVACION: 'Observación', NO_OPERATIVO: 'Crítico' };

/** Normaliza el estado a los cuatro casos del gráfico. */
export function estadoGrafico(estado: string | null): string {
  return estado !== null && ESTADOS.includes(estado) ? estado : 'SIN_ESTADO';
}

/**
 * Fila que ocupa un polín según su posición. El polín único de una estación va en la fila central,
 * que es donde está físicamente, en vez de abrir una fila propia.
 */
function filaDePosicion(posicion: string | null): string {
  return posicion === 'UNICO' ? 'CENTRAL' : (posicion ?? '');
}

function diaLocal(fecha: Date): string {
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

/**
 * Signo que acompaña al color de un estado, para que el color nunca sea la única señal:
 * «!» crítico, «·» observación y «?» sin estado. Operativo no lleva signo.
 */
export function marcaEstado(estado: string | null): string {
  if (estado === 'NO_OPERATIVO') {
    return '!';
  }
  if (estado === 'OBSERVACION') {
    return '·';
  }
  return estado === 'OPERATIVO' ? '' : '?';
}

function marcaDe(estado: string, hoy: boolean): string {
  return marcaEstado(estado) || (hoy ? '✓' : '');
}

/**
 * Arma el gráfico de la mesa. Cada fila es una posición del polín, en el orden de la web OREX: izquierdo,
 * central izquierdo, central, central derecho y derecho. El polín único va en la fila central. Solo se dibujan las posiciones
 * que la mesa usa, así una mesa de estaciones de tres polines tiene tres filas y una con estaciones de cinco
 * tiene cinco. Un mismo renglón es siempre el mismo lado de la correa, y la estación que no tiene polín en
 * una posición deja el hueco. Si algún polín no trae una posición conocida, o una estación repite una, los
 * polines van en orden y sin rótulos de fila. «Hoy» es el día local del equipo.
 */
export function construirGrafico(
  estaciones: readonly EstacionGrafico[],
  registros: readonly RegistroGrafico[],
  ahora: Date = new Date(),
): GraficoMesa {
  const hoy = diaLocal(ahora);
  const polinesHoy = new Set<number>();
  const polinesPendientes = new Set<number>();
  for (const registro of registros) {
    if (registro.tipo !== 'POLIN' || registro.polinId === null) {
      continue;
    }
    if (diaLocal(new Date(registro.fechaCreacion)) === hoy) {
      polinesHoy.add(registro.polinId);
    }
    if (registro.estadoSync === 'PENDING' || registro.estadoSync === 'IN_FLIGHT') {
      polinesPendientes.add(registro.polinId);
    }
  }

  // Las posiciones sirven de filas solo si cada polín trae una conocida y ninguna estación la repite.
  const usadas = new Set<string>();
  let conPosicion = true;
  for (const { polines } of estaciones) {
    const vistas = new Set<string>();
    for (const polin of polines) {
      const posicion = filaDePosicion(polin.posicionPolin);
      if (ordenPosicion(posicion) >= POSICIONES_POLIN.length || vistas.has(posicion)) {
        conPosicion = false;
      }
      vistas.add(posicion);
      usadas.add(posicion);
    }
  }
  const posiciones: string[] = conPosicion ? POSICIONES_POLIN.filter(posicion => usadas.has(posicion)) : [];
  const filas = posiciones.map(abreviaturaPosicion);
  const alto = conPosicion ? posiciones.length : Math.max(0, ...estaciones.map(e => e.polines.length));

  const estados = new Set<string>();
  let total = 0;
  let totalHoy = 0;
  let hayPendientes = false;

  const columnas = estaciones.map(({ estacion, polines }): ColumnaGrafico => {
    const nombre = estacion.identificador || `Estación ${estacion.id}`;
    const estadoEstacion = estadoGrafico(estacion.estado);
    estados.add(estadoEstacion);
    const celdas: (CeldaGrafico | null)[] = Array.from({ length: alto }, () => null);
    let hechos = 0;
    const ordenados = [...polines].sort((a, b) => ordenPosicion(a.posicionPolin) - ordenPosicion(b.posicionPolin));
    ordenados.forEach((polin, indice) => {
      const fila = conPosicion ? posiciones.indexOf(filaDePosicion(polin.posicionPolin)) : indice;
      const estado = estadoGrafico(polin.estado);
      const tieneHoy = polinesHoy.has(polin.id);
      const pendiente = polinesPendientes.has(polin.id);
      estados.add(estado);
      total++;
      if (tieneHoy) {
        hechos++;
      }
      hayPendientes = hayPendientes || pendiente;
      const partes = [polin.identificador || `Polín ${polin.id}`, NOMBRES[estado] ?? 'Sin estado'];
      if (tieneHoy) {
        partes.push('con registro hoy');
      }
      if (pendiente) {
        partes.push('pendiente de envío');
      }
      celdas[fila] = { polinId: polin.id, estado, marca: marcaDe(estado, tieneHoy), hoy: tieneHoy, pendiente, titulo: partes.join(' · ') };
    });
    totalHoy += hechos;
    return {
      estacionId: estacion.id,
      clave: `est-${estacion.id}`,
      nombre,
      estado: estadoEstacion,
      celdas,
      conRegistroHoy: hechos,
    };
  });

  return { filas, columnas, polines: total, conRegistroHoy: totalHoy, estados, hayPendientes };
}
