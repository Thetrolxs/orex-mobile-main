import initSqlJs, { Database } from 'sql.js';

import { ResultadoEscritura, SqlDriver, SqlValor } from '../sql-driver';

/**
 * SqlDriver sobre sql.js (SQLite compilado a wasm) en memoria, solo para pruebas.
 * Permite probar migraciones y repositorios contra un SQLite real. Requiere `@jest-environment node`.
 */
export async function crearDriverEnMemoria(): Promise<SqlDriver> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON;');
  return new SqlJsDriver(db, false);
}

class SqlJsDriver implements SqlDriver {
  constructor(
    private readonly db: Database,
    private readonly enTransaccion: boolean,
  ) {}

  async execute(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async run(sql: string, params: readonly SqlValor[] = []): Promise<ResultadoEscritura> {
    this.db.run(sql, [...params]);
    const cambios = this.db.getRowsModified();
    const [fila] = await this.query<{ id: number }>('SELECT last_insert_rowid() AS id;');
    return { cambios, ultimoId: fila?.id };
  }

  async query<T>(sql: string, params: readonly SqlValor[] = []): Promise<T[]> {
    const sentencia = this.db.prepare(sql);
    try {
      sentencia.bind([...params]);
      const filas: T[] = [];
      while (sentencia.step()) {
        filas.push(sentencia.getAsObject() as T);
      }
      return filas;
    } finally {
      sentencia.free();
    }
  }

  async transaction<T>(trabajo: (tx: SqlDriver) => Promise<T>): Promise<T> {
    if (this.enTransaccion) {
      return trabajo(this);
    }
    this.db.exec('BEGIN;');
    try {
      const resultado = await trabajo(new SqlJsDriver(this.db, true));
      this.db.exec('COMMIT;');
      return resultado;
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }
}
