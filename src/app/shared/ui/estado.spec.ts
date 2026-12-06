import { claseBadgeEstado, claseBarraEstado, etiquetaEstado, miles } from './estado';

describe('utilidades de estado', () => {
  it('asigna la clase del badge por estado y deja la neutra para lo desconocido', () => {
    expect(claseBadgeEstado('OPERATIVO')).toBe('badge badge--ok');
    expect(claseBadgeEstado('OBSERVACION')).toBe('badge badge--obs');
    expect(claseBadgeEstado('NO_OPERATIVO')).toBe('badge badge--no');
    expect(claseBadgeEstado(null)).toBe('badge');
    expect(claseBadgeEstado('SIN_ESTADO')).toBe('badge');
  });

  it('entrega la etiqueta larga y la corta', () => {
    expect(etiquetaEstado('NO_OPERATIVO')).toBe('Crítico');
    expect(etiquetaEstado('NO_OPERATIVO', true)).toBe('Falla');
    expect(etiquetaEstado('OBSERVACION', true)).toBe('OBS');
    expect(etiquetaEstado(null)).toBe('Sin estado');
  });

  it('asigna la barra de estado de la tarjeta de registro', () => {
    expect(claseBarraEstado('NO_OPERATIVO')).toBe('estado--no');
    expect(claseBarraEstado(null)).toBe('');
  });

  it('separa los miles con punto', () => {
    expect(miles(0)).toBe('0');
    expect(miles(999)).toBe('999');
    expect(miles(3854)).toBe('3.854');
    expect(miles(18411)).toBe('18.411');
    expect(miles(1234567)).toBe('1.234.567');
  });
});
