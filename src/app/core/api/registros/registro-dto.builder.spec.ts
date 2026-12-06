import { EntradaRegistroDto, construirInspeccionDto, construirMantenimientoDto, construirRevisionDto } from './registro-dto.builder';

const polin: EntradaRegistroDto = {
  tipo: 'POLIN',
  estacionId: 700,
  polinId: 900,
  condicion: 'NO_OPERATIVO',
  criticidad: 'URGENTE',
  tipoFalla: 'DESGASTADO',
  tipoServicio: null,
  tipoMantenimiento: 'CAMBIO',
  comentarios: 'ruido',
  fechaCreacion: '2026-10-20T12:00:00.000Z',
};

const CLAVES_INSPECCION = [
  'fechaCreacion',
  'condicion',
  'criticidad',
  'tipoFalla',
  'tipo',
  'tipoServicio',
  'comentarios',
  'polin',
  'estacion',
  'clientOperationId',
];
const CLAVES_MANTENIMIENTO = [
  'fechaCreacion',
  'condicion',
  'tipoFalla',
  'tipo',
  'tipoServicio',
  'tipoMantenimiento',
  'comentarios',
  'polin',
  'estacion',
  'clientOperationId',
];

describe('construirInspeccionDto', () => {
  it('anida polin.id con su estacion.id para un registro de polín', () => {
    const dto = construirInspeccionDto(polin, { enviarClientOperationId: false });
    expect(dto['polin']).toEqual({ id: 900, estacion: { id: 700 } });
    expect(dto['estacion']).toBeUndefined();
    expect(dto['tipo']).toBe('POLIN');
    expect(dto['criticidad']).toBe('URGENTE');
    expect(dto['fechaCreacion']).toBe('2026-10-20T12:00:00.000Z');
  });

  it('para una estación lleva solo estacion.id, sin polin', () => {
    const dto = construirInspeccionDto({ ...polin, tipo: 'ESTACION', polinId: null }, { enviarClientOperationId: false });
    expect(dto['estacion']).toEqual({ id: 700 });
    expect(dto['polin']).toBeUndefined();
  });

  it('no incluye campos ajenos al DTO ni tipoMantenimiento', () => {
    const dto = construirInspeccionDto(polin, { enviarClientOperationId: false });
    expect(dto['tipoMantenimiento']).toBeUndefined();
    expect(dto['id']).toBeUndefined();
    expect(dto['rutaFotoGeneral']).toBeUndefined();
    expect(dto['applicationUser']).toBeUndefined();
    expect(Object.keys(dto).every(k => CLAVES_INSPECCION.includes(k))).toBe(true);
  });

  it('solo agrega clientOperationId cuando el flag está activo', () => {
    expect(
      construirInspeccionDto(polin, { enviarClientOperationId: false, clientOperationId: 'abc' })['clientOperationId'],
    ).toBeUndefined();
    expect(construirInspeccionDto(polin, { enviarClientOperationId: true, clientOperationId: 'abc' })['clientOperationId']).toBe('abc');
  });
});

describe('construirMantenimientoDto', () => {
  it('incluye tipoMantenimiento y no incluye criticidad', () => {
    const dto = construirMantenimientoDto(polin, { enviarClientOperationId: false });
    expect(dto['tipoMantenimiento']).toBe('CAMBIO');
    expect(dto['criticidad']).toBeUndefined();
    expect(Object.keys(dto).every(k => CLAVES_MANTENIMIENTO.includes(k))).toBe(true);
  });
});

describe('construirRevisionDto', () => {
  it('lleva solo fecha, tipo, ubicación y el identificador de operación', () => {
    const dto = construirRevisionDto({ tipo: 'POLIN', estacionId: 700, polinId: 900, fechaCreacion: '2026-12-01T15:00:00.000Z' }, 'op-1');

    expect(dto).toEqual({
      fechaCreacion: '2026-12-01T15:00:00.000Z',
      tipo: 'POLIN',
      polin: { id: 900, estacion: { id: 700 } },
      clientOperationId: 'op-1',
    });
  });

  it('para una estación lleva solo estacion.id', () => {
    const dto = construirRevisionDto(
      { tipo: 'ESTACION', estacionId: 700, polinId: null, fechaCreacion: '2026-12-01T15:00:00.000Z' },
      'op-2',
    );

    expect(dto['estacion']).toEqual({ id: 700 });
    expect(dto['polin']).toBeUndefined();
  });
});
