import { ResultadoEnvio } from '../repositories/sync/sincronizador.repository';
import { backoffMs, clasificarError, decidirAccion } from './politica';

describe('clasificarError', () => {
  it('401 pausa la corrida', () => {
    expect(clasificarError(401)).toBe('PAUSA');
  });

  it('red caída, timeout, 429 y 5xx son transitorios', () => {
    expect(clasificarError(0)).toBe('TRANSITORIO');
    expect(clasificarError(408)).toBe('TRANSITORIO');
    expect(clasificarError(429)).toBe('TRANSITORIO');
    expect(clasificarError(503)).toBe('TRANSITORIO');
  });

  it('otros 4xx son permanentes', () => {
    expect(clasificarError(400)).toBe('PERMANENTE');
    expect(clasificarError(404)).toBe('PERMANENTE');
    expect(clasificarError(409)).toBe('PERMANENTE');
  });
});

describe('backoffMs', () => {
  it('crece con los intentos y tiene tope de 5 minutos', () => {
    expect(backoffMs(0)).toBe(5000);
    expect(backoffMs(1)).toBe(10000);
    expect(backoffMs(2)).toBeGreaterThan(backoffMs(1));
    expect(backoffMs(20)).toBe(300000);
  });
});

describe('decidirAccion', () => {
  const ok: ResultadoEnvio = { tipo: 'OK', serverId: 7 };
  const sinEvidencia: ResultadoEnvio = { tipo: 'SIN_EVIDENCIA', serverId: 8 };

  it('OK sincroniza con el serverId', () => {
    expect(decidirAccion(ok, 0)).toEqual({ tipo: 'SINCRONIZADA', serverId: 7 });
  });

  it('sin evidencia es fallo permanente', () => {
    expect(decidirAccion(sinEvidencia, 0).tipo).toBe('PERMANENTE');
  });

  it('401 pausa', () => {
    expect(decidirAccion({ tipo: 'ERROR', status: 401, mensaje: 'x' }, 0).tipo).toBe('PAUSA');
  });

  it('un 4xx es permanente', () => {
    expect(decidirAccion({ tipo: 'ERROR', status: 400, mensaje: 'malo' }, 0).tipo).toBe('PERMANENTE');
  });

  it('un error transitorio con intentos disponibles reintenta más tarde', () => {
    const accion = decidirAccion({ tipo: 'ERROR', status: 503, mensaje: 'servidor' }, 0);
    expect(accion.tipo).toBe('REINTENTO');
  });

  it('un error transitorio con los intentos agotados pasa a permanente', () => {
    expect(decidirAccion({ tipo: 'ERROR', status: 503, mensaje: 'servidor' }, 4).tipo).toBe('PERMANENTE');
  });
});
