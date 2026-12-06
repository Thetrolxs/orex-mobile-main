/** Valores admitidos como parámetros de una sentencia. */
export type SqlValor = string | number | null;

export interface ResultadoEscritura {
  readonly cambios: number;
  readonly ultimoId?: number;
}

/**
 * Acceso mínimo a SQLite que usan las migraciones y los repositorios.
 * Oculta el plugin concreto para poder probar con un SQLite en memoria.
 */
export interface SqlDriver {
  /** Ejecuta una o varias sentencias sin parámetros (DDL). */
  execute(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValor[]): Promise<ResultadoEscritura>;
  query<T>(sql: string, params?: readonly SqlValor[]): Promise<T[]>;
  /**
   * Ejecuta el trabajo en una transacción. Si falla, revierte todo y relanza el error.
   * Dentro del trabajo se usa el driver recibido; una transacción anidada se une a la exterior.
   */
  transaction<T>(trabajo: (tx: SqlDriver) => Promise<T>): Promise<T>;
}
