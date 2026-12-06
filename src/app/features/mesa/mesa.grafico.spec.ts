import { EstacionGrafico, RegistroGrafico, construirGrafico, marcaEstado } from './mesa.grafico';

const AHORA = new Date('2026-12-01T18:00:00.000Z');
const HOY = '2026-12-01T15:00:00.000Z';
const AYER = '2026-11-28T15:00:00.000Z';

const SUFIJOS: Record<string, string> = {
  IZQUIERDO: 'PI',
  CENTRAL_IZQUIERDO: 'PCI',
  CENTRAL: 'PC',
  CENTRAL_DERECHO: 'PCD',
  DERECHO: 'PD',
  UNICO: 'PU',
};

/** Estación con sus polines como [id, posición, estado]. */
function estacion(id: number, nombre: string, estado: string | null, polines: [number, string | null, string | null][]): EstacionGrafico {
  return {
    estacion: { id, identificador: nombre, estado },
    polines: polines.map(([pid, posicion, est]) => ({
      id: pid,
      identificador: `${nombre}-${posicion ? SUFIJOS[posicion] : 'X'}`,
      posicionPolin: posicion,
      estado: est,
    })),
  };
}

function registro(polinId: number | null, parcial: Partial<RegistroGrafico> = {}): RegistroGrafico {
  return { tipo: polinId === null ? 'ESTACION' : 'POLIN', polinId, fechaCreacion: HOY, estadoSync: 'SYNCED', ...parcial };
}

// Los polines llegan en desorden a propósito: el gráfico los acomoda por posición.
const MESA: EstacionGrafico[] = [
  estacion(700, 'M1-EC1', 'OPERATIVO', [
    [900, 'CENTRAL', 'OPERATIVO'],
    [901, 'DERECHO', 'OPERATIVO'],
    [902, 'IZQUIERDO', 'NO_OPERATIVO'],
  ]),
  estacion(701, 'M1-EC2', 'NO_OPERATIVO', [
    [903, 'CENTRAL', 'OPERATIVO'],
    [904, 'DERECHO', 'OBSERVACION'],
    [905, 'IZQUIERDO', null],
  ]),
];

describe('construirGrafico', () => {
  it('arma una columna por estación, con su nombre completo, su estado y la clave del acordeón', () => {
    const g = construirGrafico(MESA, [], AHORA);

    expect(g.columnas.map(c => [c.clave, c.nombre, c.estado])).toEqual([
      ['est-700', 'M1-EC1', 'OPERATIVO'],
      ['est-701', 'M1-EC2', 'NO_OPERATIVO'],
    ]);
  });

  it('ordena las filas como la web: izquierdo, central y derecho', () => {
    const g = construirGrafico(MESA, [], AHORA);

    expect(g.filas).toEqual(['PI', 'PC', 'PD']);
    expect(g.columnas[0].celdas.map(c => c?.polinId)).toEqual([902, 900, 901]);
    expect(g.columnas[0].celdas.map(c => c?.marca)).toEqual(['!', '', '']);
    expect(g.columnas[1].celdas.map(c => c?.estado)).toEqual(['SIN_ESTADO', 'OPERATIVO', 'OBSERVACION']);
    expect(g.columnas[1].celdas[2]?.marca).toBe('·');
    // Sin estado lleva su propio signo, para no distinguirse de operativo solo por el color.
    expect(g.columnas[1].celdas[0]?.marca).toBe('?');
  });

  it('cada estado tiene un signo que acompaña al color, salvo operativo', () => {
    expect(['NO_OPERATIVO', 'OBSERVACION', 'OPERATIVO', 'SIN_ESTADO', null].map(marcaEstado)).toEqual(['!', '·', '', '?', '?']);
  });

  it('con una estación de cinco polines muestra las cinco posiciones y deja huecos en las de tres', () => {
    const cinco = estacion(702, 'M1-EC3', 'OPERATIVO', [
      [910, 'DERECHO', 'OPERATIVO'],
      [911, 'CENTRAL_DERECHO', 'OPERATIVO'],
      [912, 'CENTRAL', 'OPERATIVO'],
      [913, 'CENTRAL_IZQUIERDO', 'OPERATIVO'],
      [914, 'IZQUIERDO', 'OPERATIVO'],
    ]);

    const g = construirGrafico([MESA[0], cinco], [], AHORA);

    expect(g.filas).toEqual(['PI', 'PCI', 'PC', 'PCD', 'PD']);
    expect(g.columnas[1].celdas.map(c => c?.polinId)).toEqual([914, 913, 912, 911, 910]);
    expect(g.columnas[0].celdas.map(c => c?.polinId ?? null)).toEqual([902, null, 900, null, 901]);
  });

  it('una estación de dos polines ocupa izquierdo y derecho, y el polín único va en la fila central', () => {
    const dos = estacion(703, 'M1-ER1', 'OPERATIVO', [
      [920, 'DERECHO', 'OPERATIVO'],
      [921, 'IZQUIERDO', 'OPERATIVO'],
    ]);
    const uno = estacion(704, 'M1-ER2', 'OPERATIVO', [[930, 'UNICO', 'OPERATIVO']]);

    const g = construirGrafico([MESA[0], dos, uno], [], AHORA);

    expect(g.filas).toEqual(['PI', 'PC', 'PD']);
    expect(g.columnas[1].celdas.map(c => c?.polinId ?? null)).toEqual([921, null, 920]);
    expect(g.columnas[2].celdas.map(c => c?.polinId ?? null)).toEqual([null, 930, null]);
  });

  it('el polín único abre la fila central aunque ninguna otra estación la use', () => {
    const dos = estacion(703, 'M1-ER1', 'OPERATIVO', [
      [920, 'DERECHO', 'OPERATIVO'],
      [921, 'IZQUIERDO', 'OPERATIVO'],
    ]);
    const uno = estacion(704, 'M1-ER2', 'OPERATIVO', [[930, 'UNICO', 'OPERATIVO']]);

    const g = construirGrafico([dos, uno], [], AHORA);

    expect(g.filas).toEqual(['PI', 'PC', 'PD']);
    expect(g.columnas[1].celdas.map(c => c?.polinId ?? null)).toEqual([null, 930, null]);
  });

  it('si un polín no trae posición, no rotula filas y los deja en orden, con los sin posición al final', () => {
    const rara = estacion(705, 'E1', null, [
      [940, null, 'OPERATIVO'],
      [941, 'DERECHO', 'OPERATIVO'],
      [942, 'IZQUIERDO', 'OPERATIVO'],
    ]);

    const g = construirGrafico([rara], [], AHORA);

    expect(g.filas).toEqual([]);
    expect(g.columnas[0].celdas.map(c => c?.polinId)).toEqual([942, 941, 940]);
    expect(g.columnas[0].estado).toBe('SIN_ESTADO');
  });

  it('si una estación repite una posición tampoco rotula filas, para no perder un polín', () => {
    const repetida = estacion(706, 'E2', 'OPERATIVO', [
      [950, 'CENTRAL', 'OPERATIVO'],
      [951, 'CENTRAL', 'OPERATIVO'],
    ]);

    const g = construirGrafico([repetida], [], AHORA);

    expect(g.filas).toEqual([]);
    expect(g.columnas[0].celdas.map(c => c?.polinId)).toEqual([950, 951]);
  });

  it('cuenta el avance con cualquier registro de polín hecho hoy y lo marca con un visto', () => {
    const g = construirGrafico(MESA, [registro(900), registro(900), registro(902), registro(903, { fechaCreacion: AYER })], AHORA);

    expect(g.polines).toBe(6);
    expect(g.conRegistroHoy).toBe(2);
    expect(g.columnas[0].conRegistroHoy).toBe(2);
    expect(g.columnas[0].celdas[1]).toMatchObject({ polinId: 900, hoy: true, marca: '✓' });
    // Un crítico con registro hoy conserva su signo; el visto es solo para lo que está bien.
    expect(g.columnas[0].celdas[0]).toMatchObject({ polinId: 902, hoy: true, marca: '!' });
    expect(g.columnas[1].celdas[1]).toMatchObject({ polinId: 903, hoy: false, marca: '' });
  });

  it('un registro hecho a la estación no cuenta como registro de sus polines', () => {
    expect(construirGrafico(MESA, [registro(null)], AHORA).conRegistroHoy).toBe(0);
  });

  it('marca los polines con registros que aún no llegan al servidor', () => {
    const g = construirGrafico(
      MESA,
      [registro(901, { estadoSync: 'PENDING' }), registro(903, { estadoSync: 'IN_FLIGHT', fechaCreacion: AYER })],
      AHORA,
    );

    expect(g.hayPendientes).toBe(true);
    expect(g.columnas[0].celdas[2]).toMatchObject({ polinId: 901, pendiente: true });
    expect(g.columnas[1].celdas[1]).toMatchObject({ polinId: 903, pendiente: true });
    expect(g.columnas[0].celdas[1]?.pendiente).toBe(false);
    expect(construirGrafico(MESA, [registro(901)], AHORA).hayPendientes).toBe(false);
  });

  it('reúne los estados presentes entre polines y estaciones, para la leyenda', () => {
    expect([...construirGrafico([MESA[0]], [], AHORA).estados].sort()).toEqual(['NO_OPERATIVO', 'OPERATIVO']);
  });

  it('el título de la celda describe el polín', () => {
    const g = construirGrafico(MESA, [registro(900, { estadoSync: 'PENDING' })], AHORA);

    expect(g.columnas[0].celdas[1]?.titulo).toBe('M1-EC1-PC · Operativo · con registro hoy · pendiente de envío');
  });

  it('una mesa sin estaciones da un gráfico vacío', () => {
    expect(construirGrafico([], [], AHORA)).toMatchObject({ filas: [], columnas: [], polines: 0, conRegistroHoy: 0 });
  });
});
