import { Injectable } from '@angular/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';

import { CapacitorSqlDriver } from './capacitor-sql-driver';
import { MIGRACIONES } from './migraciones';
import { ejecutarMigraciones } from './migration-runner';
import { SqlDriver } from './sql-driver';
import { prepararWeb } from './web/preparar-web';

const NOMBRE_BASE = 'orex';

/**
 * Abre la base local y la lleva a la última versión del esquema al iniciar la app.
 * SQLite es la fuente operativa local desde el primer módulo (ADR-03).
 * Solo core/repositories usa este servicio.
 */
@Injectable({ providedIn: 'root' })
export class DatabaseService {
  private driver?: SqlDriver;
  private inicio?: Promise<void>;

  /** Idempotente: llamadas repetidas comparten la misma apertura. */
  init(): Promise<void> {
    this.inicio ??= this.abrir();
    return this.inicio;
  }

  get db(): SqlDriver {
    if (!this.driver) {
      throw new Error('La base local no está inicializada.');
    }
    return this.driver;
  }

  private async abrir(): Promise<void> {
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    const web = Capacitor.getPlatform() === 'web';
    if (web) {
      await prepararWeb();
      await sqlite.initWebStore();
    }

    const conexion = await obtenerConexion(sqlite);
    await conexion.open();
    await conexion.execute('PRAGMA foreign_keys = ON;', false);

    const persistir = web ? () => sqlite.saveToStore(NOMBRE_BASE) : () => Promise.resolve();
    const driver = new CapacitorSqlDriver(conexion, persistir);
    await ejecutarMigraciones(driver, MIGRACIONES);
    this.driver = driver;
  }
}

async function obtenerConexion(sqlite: SQLiteConnection): Promise<SQLiteDBConnection> {
  const consistente = (await sqlite.checkConnectionsConsistency()).result;
  const existe = (await sqlite.isConnection(NOMBRE_BASE, false)).result;
  if (consistente && existe) {
    return sqlite.retrieveConnection(NOMBRE_BASE, false);
  }
  return sqlite.createConnection(NOMBRE_BASE, false, 'no-encryption', 1, false);
}
