import { TIPOS_FALLA_ESTACION, TIPOS_FALLA_POLIN, etiquetaEnum, fallasPara } from './enumeraciones';

describe('enumeraciones de registros', () => {
  it('ofrece fallas de polín o de estación según el tipo', () => {
    expect(fallasPara('POLIN')).toBe(TIPOS_FALLA_POLIN);
    expect(fallasPara('ESTACION')).toBe(TIPOS_FALLA_ESTACION);
  });

  it('humaniza los tokens de enumeración', () => {
    expect(etiquetaEnum('CON_RUIDO_Y_GOLPETEO')).toBe('Con ruido y golpeteo');
    expect(etiquetaEnum('CAMBIO')).toBe('Cambio');
  });
});
