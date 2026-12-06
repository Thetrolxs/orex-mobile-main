/**
 * @jest-environment node
 */
import { MIGRACIONES } from '../../db/migraciones';
import { ejecutarMigraciones } from '../../db/migration-runner';
import { SqlDriver } from '../../db/sql-driver';
import { crearDriverEnMemoria } from '../../db/testing/sqljs-driver';
import { NuevoRegistro } from '../registros/registro.model';
import { guardarRegistro } from '../registros/registro.repository';
import {
  contarPendientes,
  marcarEnVuelo,
  marcarFallidaPermanente,
  marcarSincronizada,
  operacionesPendientes,
  operacionesRecientes,
  recuperarEnVuelo,
  reintentarMasTarde,
} from './cola.repository';

function nuevoRegistro(): NuevoRegistro {
  return {
    clase: 'INSPECCION',
    tipo: 'POLIN',
    mesaId: 500,
    estacionId: 700,
    polinId: 900,
    estacionIdentificador: 'E1',
    polinIdentificador: 'P1',
    condicion: 'NO_OPERATIVO',
    criticidad: 'URGENTE',
    tipoFalla: 'DESGASTADO',
    tipoServicio: null,
    tipoMantenimiento: null,
    comentarios: null,
    fotoGeneral: 'fotos/g.jpg',
    fotoDetalle: 'fotos/d.jpg',
    fechaCreacion: '2026-10-20T12:00:00.000Z',
  };
}

async function estadoRegistro(db: SqlDriver, id: number): Promise<string> {
  const [fila] = await db.query<{ e: string }>('SELECT estado_sync AS e FROM registro WHERE id = ?;', [id]);
  return fila.e;
}

const ahora = () => new Date().toISOString();

describe('cola de sincronización', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('guardar un registro encola su operación CREATE en PENDING', async () => {
    const registroId = await guardarRegistro(db, nuevoRegistro());
    const pendientes = await operacionesPendientes(db, ahora());

    expect(pendientes).toHaveLength(1);
    expect(pendientes[0].registroId).toBe(registroId);
    expect(pendientes[0].entityType).toBe('INSPECCION');
    expect(pendientes[0].operacion).toBe('CREATE');
    expect(pendientes[0].clientOperationId).toBeTruthy();
    await expect(contarPendientes(db)).resolves.toBe(1);
  });

  it('marca en vuelo y sincronizada, reflejando el estado en el registro', async () => {
    const registroId = await guardarRegistro(db, nuevoRegistro());
    const [op] = await operacionesPendientes(db, ahora());

    await marcarEnVuelo(db, op);
    expect(await estadoRegistro(db, registroId)).toBe('IN_FLIGHT');

    await marcarSincronizada(db, op, 12345);
    expect(await estadoRegistro(db, registroId)).toBe('SYNCED');
    const [row] = await db.query<{ s: number; estado: string }>('SELECT server_id AS s, estado FROM sync_operation WHERE id = ?;', [op.id]);
    expect(row.s).toBe(12345);
    expect(row.estado).toBe('SYNCED');
    await expect(contarPendientes(db)).resolves.toBe(0);
  });

  it('respeta el backoff: con proximo_intento futuro no sale como pendiente hasta que vence', async () => {
    await guardarRegistro(db, nuevoRegistro());
    const [op] = await operacionesPendientes(db, ahora());

    const futuro = new Date(Date.now() + 60_000).toISOString();
    await reintentarMasTarde(db, op, futuro, 'timeout');

    expect(await operacionesPendientes(db, ahora())).toHaveLength(0);
    expect(await operacionesPendientes(db, new Date(Date.now() + 120_000).toISOString())).toHaveLength(1);
    const [row] = await db.query<{ intentos: number; estado: string }>('SELECT intentos, estado FROM sync_operation WHERE id = ?;', [
      op.id,
    ]);
    expect(row.intentos).toBe(1);
    expect(row.estado).toBe('PENDING');
  });

  it('marca fallida permanente y la saca de la cola', async () => {
    const registroId = await guardarRegistro(db, nuevoRegistro());
    const [op] = await operacionesPendientes(db, ahora());

    await marcarFallidaPermanente(db, op, 'evidencia no guardada');
    expect(await operacionesPendientes(db, ahora())).toHaveLength(0);
    await expect(contarPendientes(db)).resolves.toBe(0);
    expect(await estadoRegistro(db, registroId)).toBe('FAILED_PERMANENT');
    const [row] = await db.query<{ e: string }>('SELECT ultimo_error AS e FROM sync_operation WHERE id = ?;', [op.id]);
    expect(row.e).toBe('evidencia no guardada');
  });

  it('recupera las operaciones IN_FLIGHT a PENDING al iniciar', async () => {
    await guardarRegistro(db, nuevoRegistro());
    const [op] = await operacionesPendientes(db, ahora());
    await marcarEnVuelo(db, op);
    expect(await operacionesPendientes(db, ahora())).toHaveLength(0);

    await recuperarEnVuelo(db, ahora());
    expect(await operacionesPendientes(db, ahora())).toHaveLength(1);
  });
  it('lista las operaciones recientes con su registro, primero las no sincronizadas', async () => {
    const primero = await guardarRegistro(db, nuevoRegistro());
    const segundo = await guardarRegistro(db, { ...nuevoRegistro(), polinIdentificador: 'P2' });
    const [opPrimero] = await operacionesPendientes(db, '2999-01-01T00:00:00.000Z');
    await marcarSincronizada(db, opPrimero, 77);

    const recientes = await operacionesRecientes(db, 10);

    expect(recientes.map(o => o.registroId)).toEqual([segundo, primero]);
    expect(recientes[0]).toMatchObject({ estado: 'PENDING', clase: 'INSPECCION', mesaId: 500, polinIdentificador: 'P2' });
    expect(recientes[1].estado).toBe('SYNCED');
    await expect(operacionesRecientes(db, 1)).resolves.toHaveLength(1);
  });
});
