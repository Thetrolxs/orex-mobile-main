import { SqlDriver } from './sql-driver';

export interface Migracion {
  readonly version: number;
  readonly descripcion: string;
  /** Sentencias DDL o de datos, sin parámetros. Se ejecutan en orden dentro de una transacción. */
  readonly sentencias: readonly string[];
}

/**
 * Lleva la base local a la última versión. Cada migración pendiente corre en su propia transacción
 * junto con el registro de su versión, así una falla deja la base en la versión anterior.
 * @returns la versión resultante
 */
export async function ejecutarMigraciones(db: SqlDriver, migraciones: readonly Migracion[]): Promise<number> {
  validarSecuencia(migraciones);
  const ultima = migraciones.length;

  await db.execute(
    'CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY NOT NULL, descripcion TEXT NOT NULL, aplicada_en TEXT NOT NULL);',
  );
  const actual = await versionActual(db);
  if (actual > ultima) {
    throw new Error(`La base local está en la versión ${actual} y la app solo conoce hasta la ${ultima}.`);
  }

  for (const migracion of migraciones.slice(actual)) {
    await db.transaction(async tx => {
      for (const sentencia of migracion.sentencias) {
        await tx.execute(sentencia);
      }
      await tx.run('INSERT INTO schema_version (version, descripcion, aplicada_en) VALUES (?, ?, ?);', [
        migracion.version,
        migracion.descripcion,
        new Date().toISOString(),
      ]);
    });
  }
  return ultima;
}

export async function versionActual(db: SqlDriver): Promise<number> {
  const [fila] = await db.query<{ version: number | null }>('SELECT MAX(version) AS version FROM schema_version;');
  return fila?.version ?? 0;
}

/** Las versiones deben ser 1, 2, 3… sin saltos ni repeticiones. */
function validarSecuencia(migraciones: readonly Migracion[]): void {
  migraciones.forEach((migracion, indice) => {
    if (migracion.version !== indice + 1) {
      throw new Error(`Migración fuera de secuencia: se esperaba la versión ${indice + 1} y llegó la ${migracion.version}.`);
    }
  });
}
