import { CorreaResumen, ResumenFaena } from '../../core/repositories/catalogo/catalogo.model';
import { datoDuro, filasCorrea, mensajeVacio, porcentaje, tituloLista } from './inicio.vista';

function correa(
  id: number,
  tag: string,
  t: { polines: number; no: number; obs: number; mesas: number; mc: number; mo: number },
): CorreaResumen {
  return {
    correa: { id, tagId: tag, descripcion: null, areaId: 1 },
    mesas: Array.from({ length: t.mesas }, (_, i) => ({
      id: id * 1000 + i,
      identificador: `M${i}`,
      estado: 'OPERATIVO',
      noOperativo: 0,
      observacion: 0,
      operativo: 0,
    })),
    totales: {
      polines: t.polines,
      noOperativo: t.no,
      observacion: t.obs,
      operativo: t.polines - t.no - t.obs,
      mesasConCriticos: t.mc,
      mesasConObservacion: t.mo,
    },
  };
}

const RESUMEN: ResumenFaena = {
  faena: { id: 1, nombre: 'Minera X' },
  totales: { operativo: 18411, observacion: 27, noOperativo: 12, sinEstado: 0, total: 18450 },
  correas: [
    correa(1, 'CT-011', { polines: 3854, no: 0, obs: 4, mesas: 321, mc: 0, mo: 4 }),
    correa(2, 'CT-003', { polines: 180, no: 2, obs: 3, mesas: 15, mc: 1, mo: 2 }),
    correa(3, 'CT-2C', { polines: 10296, no: 7, obs: 14, mesas: 858, mc: 3, mo: 9 }),
    correa(4, 'CT-005', { polines: 4120, no: 3, obs: 6, mesas: 343, mc: 2, mo: 4 }),
  ],
};

describe('filasCorrea', () => {
  it('sin filtro muestra todas las correas, primero las de más críticos, con sus dos conteos', () => {
    const filas = filasCorrea(RESUMEN, null);

    expect(filas.map(f => f.titulo)).toEqual(['CT-2C', 'CT-005', 'CT-003', 'CT-011']);
    expect(filas[0]).toEqual({
      id: 3,
      titulo: 'CT-2C',
      subtitulo: '858 mesas',
      barra: 'estado--no',
      badges: [
        { clase: 'badge badge--no', texto: '7 crít.' },
        { clase: 'badge badge--obs', texto: '14 obs.' },
      ],
    });
    expect(filas[3].barra).toBe('estado--obs');
    expect(filas[3].badges[0]).toEqual({ clase: 'badge', texto: '0 crít.' });
  });

  it('con críticos deja solo las correas que los tienen y dice en cuántas mesas están', () => {
    const filas = filasCorrea(RESUMEN, 'NO_OPERATIVO');

    expect(filas.map(f => f.titulo)).toEqual(['CT-2C', 'CT-005', 'CT-003']);
    expect(filas[2].subtitulo).toBe('En 1 mesa');
    expect(filas[0].badges).toEqual([{ clase: 'badge badge--no', texto: '7 crít.' }]);
  });

  it('con observación ordena por cantidad de polines en observación', () => {
    const filas = filasCorrea(RESUMEN, 'OBSERVACION');

    expect(filas.map(f => f.titulo)).toEqual(['CT-2C', 'CT-005', 'CT-011', 'CT-003']);
    expect(filas[0].subtitulo).toBe('En 9 mesas');
  });

  it('con operativos muestra todas con su porcentaje, primero la más baja', () => {
    const filas = filasCorrea(RESUMEN, 'OPERATIVO');

    expect(filas).toHaveLength(4);
    expect(filas[0].titulo).toBe('CT-003');
    expect(filas[0].badges).toEqual([{ clase: 'badge badge--ok', texto: '97,2%' }]);
    expect(filas[0].subtitulo).toBe('175 de 180 polines');
  });

  it('no altera el resumen original al ordenar', () => {
    filasCorrea(RESUMEN, 'OPERATIVO');
    expect(RESUMEN.correas.map(c => c.correa.tagId)).toEqual(['CT-011', 'CT-003', 'CT-2C', 'CT-005']);
  });
});

describe('textos del Inicio', () => {
  const texto = (filtro: Parameters<typeof datoDuro>[1], resumen = RESUMEN): string =>
    datoDuro(resumen, filtro)
      .map(p => p.texto)
      .join('');

  it('sin filtro y con críticos habla de los puntos críticos', () => {
    expect(texto(null)).toBe('12 polines críticos en 6 mesas de 3 correas');
    expect(texto('NO_OPERATIVO')).toBe('12 polines críticos en 6 mesas de 3 correas');
  });

  it('con observación y con operativos cambia el dato', () => {
    expect(texto('OBSERVACION')).toBe('27 polines en observación en 19 mesas de 4 correas');
    expect(texto('OPERATIVO')).toBe('18.411 de 18.450 polines operativos, 99,8%');
  });

  it('avisa cuando no hay críticos', () => {
    const sinCriticos: ResumenFaena = { ...RESUMEN, totales: { ...RESUMEN.totales, noOperativo: 0 } };
    expect(texto(null, sinCriticos)).toBe('Sin polines críticos en la faena');
  });

  it('marca los números como destacados', () => {
    expect(
      datoDuro(RESUMEN, null)
        .filter(p => p.fuerte)
        .map(p => p.texto),
    ).toEqual(['12', '6', '3']);
  });

  it('entrega título y mensaje vacío por filtro', () => {
    expect(tituloLista(null)).toBe('Por correa');
    expect(tituloLista('NO_OPERATIVO')).toBe('Correas con críticos');
    expect(mensajeVacio('OBSERVACION')).toBe('Ninguna correa tiene polines en observación.');
  });

  it('calcula el porcentaje con un decimal y coma', () => {
    expect(porcentaje(10275, 10296)).toBe('99,8%');
    expect(porcentaje(0, 0)).toBe('0%');
  });
});

describe('textos de Inicio para estaciones', () => {
  function faena(no: number, obs: number, mc: number, mo: number): ResumenFaena {
    return {
      faena: { id: 1, nombre: 'Minera X' },
      totales: { operativo: 100 - no - obs, observacion: obs, noOperativo: no, sinEstado: 0, total: 100 },
      correas: [correa(1, 'CT-2C', { polines: 100, no, obs, mesas: 10, mc, mo })],
    };
  }
  const texto = (partes: { texto: string }[]): string => partes.map(p => p.texto).join('');

  it('el dato duro habla de estaciones críticas, en femenino', () => {
    expect(texto(datoDuro(faena(2, 1, 2, 1), null, 'ESTACION'))).toBe('2 estaciones críticas en 2 mesas de 1 correa');
  });

  it('en singular dice estación crítica', () => {
    expect(texto(datoDuro(faena(1, 0, 1, 0), null, 'ESTACION'))).toBe('1 estación crítica en 1 mesa de 1 correa');
  });

  it('con el filtro de operativos dice estaciones operativas', () => {
    expect(texto(datoDuro(faena(2, 1, 2, 1), 'OPERATIVO', 'ESTACION'))).toContain('estaciones operativas');
  });

  it('sin críticos lo dice con la palabra del tipo', () => {
    expect(texto(datoDuro(faena(0, 0, 0, 0), null, 'ESTACION'))).toBe('Sin estaciones críticas en la faena');
    expect(texto(datoDuro(faena(0, 0, 0, 0), null))).toBe('Sin polines críticos en la faena');
  });

  it('el subtítulo de operativos y el mensaje vacío usan estaciones', () => {
    expect(filasCorrea(faena(2, 1, 2, 1), 'OPERATIVO', 'ESTACION')[0].subtitulo).toBe('97 de 100 estaciones');
    expect(mensajeVacio('NO_OPERATIVO', 'ESTACION')).toBe('Ninguna correa tiene estaciones críticas.');
    expect(mensajeVacio('OBSERVACION')).toBe('Ninguna correa tiene polines en observación.');
  });
});
