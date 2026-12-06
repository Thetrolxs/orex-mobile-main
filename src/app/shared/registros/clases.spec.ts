import { barraClase, etiquetaClase } from './clases';

describe('clases de registro', () => {
  it('nombra las tres clases', () => {
    expect(etiquetaClase('INSPECCION')).toBe('Inspección');
    expect(etiquetaClase('MANTENIMIENTO')).toBe('Mantenimiento');
    expect(etiquetaClase('REVISION')).toBe('Revisión');
  });

  it('da a cada clase su barra: naranja, azul acero y verde', () => {
    expect(barraClase('INSPECCION')).toBe('estado--insp');
    expect(barraClase('MANTENIMIENTO')).toBe('estado--steel');
    expect(barraClase('REVISION')).toBe('estado--ok');
  });
});
