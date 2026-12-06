/**
 * @jest-environment node
 */
import { MIGRACIONES } from './migraciones';
import { Migracion, ejecutarMigraciones, versionActual } from './migration-runner';
import { SqlDriver } from './sql-driver';
import { crearDriverEnMemoria } from './testing/sqljs-driver';

const V1: Migracion = { version: 1, descripcion: 'uno', sentencias: ['CREATE TABLE uno (id INTEGER PRIMARY KEY);'] };
const V2: Migracion = {
  version: 2,
  descripcion: 'dos',
  sentencias: ['CREATE TABLE dos (id INTEGER PRIMARY KEY);', 'INSERT INTO dos (id) VALUES (1);'],
};

async function tablas(db: SqlDriver): Promise<string[]> {
  const filas = await db.query<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;");
  return filas.map(fila => fila.name);
}

describe('ejecutarMigraciones', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
  });

  it('aplica todas las migraciones en una base vacía y registra cada versión', async () => {
    await expect(ejecutarMigraciones(db, [V1, V2])).resolves.toBe(2);

    expect(await tablas(db)).toEqual(expect.arrayContaining(['schema_version', 'uno', 'dos']));
    const versiones = await db.query<{ version: number }>('SELECT version FROM schema_version ORDER BY version;');
    expect(versiones.map(v => v.version)).toEqual([1, 2]);
  });

  it('es idempotente: una segunda ejecución no reaplica nada', async () => {
    await ejecutarMigraciones(db, [V1, V2]);
    await ejecutarMigraciones(db, [V1, V2]);

    const [{ total }] = await db.query<{ total: number }>('SELECT COUNT(*) AS total FROM dos;');
    expect(total).toBe(1);
    await expect(versionActual(db)).resolves.toBe(2);
  });

  it('aplica solo las migraciones pendientes', async () => {
    await ejecutarMigraciones(db, [V1]);
    await expect(versionActual(db)).resolves.toBe(1);

    await ejecutarMigraciones(db, [V1, V2]);

    await expect(versionActual(db)).resolves.toBe(2);
  });

  it('revierte por completo una migración que falla y deja la versión anterior', async () => {
    const rota: Migracion = {
      version: 2,
      descripcion: 'rota',
      sentencias: ['CREATE TABLE parcial (id INTEGER PRIMARY KEY);', 'INSERT INTO tabla_inexistente VALUES (1);'],
    };
    await ejecutarMigraciones(db, [V1]);

    await expect(ejecutarMigraciones(db, [V1, rota])).rejects.toThrow();

    expect(await tablas(db)).not.toContain('parcial');
    await expect(versionActual(db)).resolves.toBe(1);
  });

  it('rechaza migraciones fuera de secuencia', async () => {
    await expect(ejecutarMigraciones(db, [V2])).rejects.toThrow('fuera de secuencia');
    await expect(ejecutarMigraciones(db, [V1, V1])).rejects.toThrow('fuera de secuencia');
  });

  it('rechaza una base más nueva que la app', async () => {
    await ejecutarMigraciones(db, [V1, V2]);

    await expect(ejecutarMigraciones(db, [V1])).rejects.toThrow('versión 2');
  });

  it('las migraciones reales de la app se aplican sin error', async () => {
    await expect(ejecutarMigraciones(db, MIGRACIONES)).resolves.toBe(MIGRACIONES.length);
    expect(await tablas(db)).toContain('app_meta');
  });
});
