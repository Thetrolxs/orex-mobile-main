import { mensajeCierre } from './cuenta.vista';

describe('mensajeCierre', () => {
  it('pregunta sin más cuando no hay registros pendientes', () => {
    expect(mensajeCierre(0)).toBe('¿Quieres salir de tu cuenta en este equipo?');
  });

  it('avisa de un registro sin enviar, en singular', () => {
    expect(mensajeCierre(1)).toContain('Hay 1 registro sin enviar.');
  });

  it('avisa de varios registros sin enviar y de que quedan guardados', () => {
    const mensaje = mensajeCierre(3);

    expect(mensaje).toContain('Hay 3 registros sin enviar.');
    expect(mensaje).toContain('Quedan guardados en este equipo');
  });
});
