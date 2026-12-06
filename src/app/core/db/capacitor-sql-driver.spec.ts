import type { SQLiteDBConnection } from '@capacitor-community/sqlite';

import { CapacitorSqlDriver } from './capacitor-sql-driver';

/** Conexión simulada que registra el orden de las llamadas. */
function crearConexion(registro: string[]): SQLiteDBConnection {
  const conexion = {
    execute: jest.fn(async (sql: string, transaccion: boolean) => {
      registro.push(`execute:${sql}:${transaccion}`);
      return { changes: { changes: 0 } };
    }),
    run: jest.fn(async (sql: string, _params: unknown[], transaccion: boolean) => {
      registro.push(`run:${sql}:${transaccion}`);
      return { changes: { changes: 1, lastId: 7 } };
    }),
    query: jest.fn(async (sql: string) => {
      registro.push(`query:${sql}`);
      return { values: [{ uno: 1 }] };
    }),
    beginTransaction: jest.fn(async () => void registro.push('begin')),
    commitTransaction: jest.fn(async () => void registro.push('commit')),
    rollbackTransaction: jest.fn(async () => void registro.push('rollback')),
  };
  return conexion as unknown as SQLiteDBConnection;
}

describe('CapacitorSqlDriver', () => {
  let registro: string[];
  let persistir: jest.Mock;
  let driver: CapacitorSqlDriver;

  beforeEach(() => {
    registro = [];
    persistir = jest.fn(async () => void registro.push('persistir'));
    driver = new CapacitorSqlDriver(crearConexion(registro), persistir);
  });

  it('fuera de una transacción usa la transacción implícita del plugin y persiste', async () => {
    await expect(driver.run('INSERT', [1])).resolves.toEqual({ cambios: 1, ultimoId: 7 });

    expect(registro).toEqual(['run:INSERT:true', 'persistir']);
  });

  it('dentro de una transacción no usa transacciones implícitas y persiste solo al confirmar', async () => {
    await driver.transaction(async tx => {
      await tx.execute('CREATE');
      await tx.run('INSERT');
      await tx.transaction(async anidada => anidada.run('UPDATE'));
    });

    expect(registro).toEqual(['begin', 'execute:CREATE:false', 'run:INSERT:false', 'run:UPDATE:false', 'commit', 'persistir']);
  });

  it('revierte y relanza el error si el trabajo falla', async () => {
    await expect(
      driver.transaction(async tx => {
        await tx.run('INSERT');
        throw new Error('falla');
      }),
    ).rejects.toThrow('falla');

    expect(registro).toEqual(['begin', 'run:INSERT:false', 'rollback']);
    expect(persistir).not.toHaveBeenCalled();
  });

  it('una operación pedida durante una transacción espera a que termine', async () => {
    let liberar!: () => void;
    const pausa = new Promise<void>(resolve => (liberar = resolve));

    const transaccion = driver.transaction(async tx => {
      await tx.run('INSERT');
      await pausa;
    });
    const consulta = driver.query('SELECT');
    await Promise.resolve();
    liberar();
    await Promise.all([transaccion, consulta]);

    expect(registro).toEqual(['begin', 'run:INSERT:false', 'commit', 'persistir', 'query:SELECT']);
  });

  it('la cola sigue funcionando después de un error', async () => {
    await expect(driver.transaction(async () => Promise.reject(new Error('x')))).rejects.toThrow('x');

    await expect(driver.query<{ uno: number }>('SELECT')).resolves.toEqual([{ uno: 1 }]);
  });
});
