import { RegistroVista, claveRevision, polinesPorRevisar, puedeRevisar, revisadosHoy, todosRevisados } from './mesa.vista';

function registro(parcial: Partial<RegistroVista>): RegistroVista {
  return { clase: 'REVISION', tipo: 'POLIN', estacionId: 700, polinId: 900, fechaCreacion: '2026-12-01T15:00:00.000Z', ...parcial };
}

describe('puedeRevisar', () => {
  it('permite la revisión rápida cuando está operativo o sin estado', () => {
    expect(puedeRevisar('OPERATIVO')).toBe(true);
    expect(puedeRevisar('SIN_ESTADO')).toBe(true);
    expect(puedeRevisar(null)).toBe(true);
  });

  it('la bloquea en observación y en crítico, para no borrar un hallazgo con un toque', () => {
    expect(puedeRevisar('OBSERVACION')).toBe(false);
    expect(puedeRevisar('NO_OPERATIVO')).toBe(false);
  });
});

describe('revisadosHoy', () => {
  const ahora = new Date('2026-12-01T18:00:00.000Z');

  it('marca el polín y la estación con una revisión de hoy', () => {
    const claves = revisadosHoy([registro({}), registro({ tipo: 'ESTACION', polinId: null, estacionId: 701 })], ahora);

    expect(claves.has(claveRevision('POLIN', 900))).toBe(true);
    expect(claves.has(claveRevision('ESTACION', 701))).toBe(true);
  });

  it('una revisión de polín no marca a su estación', () => {
    const claves = revisadosHoy([registro({})], ahora);

    expect(claves.has(claveRevision('ESTACION', 700))).toBe(false);
  });

  it('ignora inspecciones, mantenimientos y revisiones de otros días', () => {
    const claves = revisadosHoy(
      [
        registro({ clase: 'INSPECCION' }),
        registro({ clase: 'MANTENIMIENTO', polinId: 901 }),
        registro({ polinId: 902, fechaCreacion: '2026-11-28T15:00:00.000Z' }),
      ],
      ahora,
    );

    expect(claves.size).toBe(0);
  });
});

describe('polinesPorRevisar', () => {
  const ok = (id: number) => ({ id, identificador: `P${id}`, estado: 'OPERATIVO' });

  it('devuelve todos los polines cuando todos cumplen el requisito', () => {
    expect(polinesPorRevisar([ok(1), ok(2), { id: 3, identificador: 'P3', estado: null }], new Set()).map(p => p.id)).toEqual([1, 2, 3]);
  });

  it('queda vacío si un polín está en observación o crítico', () => {
    expect(polinesPorRevisar([ok(1), { id: 2, identificador: 'P2', estado: 'OBSERVACION' }], new Set())).toEqual([]);
    expect(polinesPorRevisar([ok(1), { id: 2, identificador: 'P2', estado: 'NO_OPERATIVO' }], new Set())).toEqual([]);
  });

  it('se salta los que ya fueron revisados hoy', () => {
    const revisados = new Set([claveRevision('POLIN', 1)]);

    expect(polinesPorRevisar([ok(1), ok(2)], revisados).map(p => p.id)).toEqual([2]);
    expect(todosRevisados([ok(1), ok(2)], revisados)).toBe(false);
  });

  it('reconoce cuando todos ya están revisados, y una estación sin polines no cuenta', () => {
    const revisados = new Set([claveRevision('POLIN', 1), claveRevision('POLIN', 2)]);

    expect(polinesPorRevisar([ok(1), ok(2)], revisados)).toEqual([]);
    expect(todosRevisados([ok(1), ok(2)], revisados)).toBe(true);
    expect(todosRevisados([], revisados)).toBe(false);
    expect(polinesPorRevisar([], new Set())).toEqual([]);
  });
});
