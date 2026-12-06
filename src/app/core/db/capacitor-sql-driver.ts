import type { SQLiteDBConnection } from '@capacitor-community/sqlite';

import { ResultadoEscritura, SqlDriver, SqlValor } from './sql-driver';

/**
 * SqlDriver sobre una conexión de @capacitor-community/sqlite.
 * Todas las operaciones pasan por una cola: la conexión es única y una sentencia suelta
 * no puede colarse dentro de una transacción en curso.
 */
export class CapacitorSqlDriver implements SqlDriver {
  private cola: Promise<unknown> = Promise.resolve();

  /**
   * @param conexion conexión abierta
   * @param persistir guarda los cambios en el almacenamiento del navegador; en Android no hace nada
   */
  constructor(
    private readonly conexion: SQLiteDBConnection,
    private readonly persistir: () => Promise<void>,
  ) {}

  execute(sql: string): Promise<void> {
    return this.enCola(async () => {
      await this.conexion.execute(sql, true);
      await this.persistir();
    });
  }

  run(sql: string, params: readonly SqlValor[] = []): Promise<ResultadoEscritura> {
    return this.enCola(async () => {
      const resultado = await ejecutarRun(this.conexion, sql, params, true);
      await this.persistir();
      return resultado;
    });
  }

  query<T>(sql: string, params: readonly SqlValor[] = []): Promise<T[]> {
    return this.enCola(() => ejecutarQuery<T>(this.conexion, sql, params));
  }

  transaction<T>(trabajo: (tx: SqlDriver) => Promise<T>): Promise<T> {
    return this.enCola(async () => {
      await this.conexion.beginTransaction();
      try {
        const resultado = await trabajo(new TransaccionDriver(this.conexion));
        await this.conexion.commitTransaction();
        await this.persistir();
        return resultado;
      } catch (error) {
        await this.conexion.rollbackTransaction();
        throw error;
      }
    });
  }

  private enCola<T>(operacion: () => Promise<T>): Promise<T> {
    const resultado = this.cola.then(operacion);
    // La cola sigue aunque una operación falle; el error lo recibe quien la pidió
    this.cola = resultado.catch(() => undefined);
    return resultado;
  }
}

/** Vista del driver dentro de una transacción abierta: sin cola y sin transacciones implícitas del plugin. */
class TransaccionDriver implements SqlDriver {
  constructor(private readonly conexion: SQLiteDBConnection) {}

  async execute(sql: string): Promise<void> {
    await this.conexion.execute(sql, false);
  }

  run(sql: string, params: readonly SqlValor[] = []): Promise<ResultadoEscritura> {
    return ejecutarRun(this.conexion, sql, params, false);
  }

  query<T>(sql: string, params: readonly SqlValor[] = []): Promise<T[]> {
    return ejecutarQuery<T>(this.conexion, sql, params);
  }

  transaction<T>(trabajo: (tx: SqlDriver) => Promise<T>): Promise<T> {
    return trabajo(this);
  }
}

async function ejecutarRun(
  conexion: SQLiteDBConnection,
  sql: string,
  params: readonly SqlValor[],
  transaccionImplicita: boolean,
): Promise<ResultadoEscritura> {
  const { changes } = await conexion.run(sql, [...params], transaccionImplicita);
  return { cambios: changes?.changes ?? 0, ultimoId: changes?.lastId };
}

async function ejecutarQuery<T>(conexion: SQLiteDBConnection, sql: string, params: readonly SqlValor[]): Promise<T[]> {
  const { values } = await conexion.query(sql, [...params]);
  return (values ?? []) as T[];
}
