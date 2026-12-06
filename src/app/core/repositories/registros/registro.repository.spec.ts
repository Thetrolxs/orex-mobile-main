/**
 * @jest-environment node
 */
import { MIGRACIONES } from '../../db/migraciones';
import { ejecutarMigraciones } from '../../db/migration-runner';
import { SqlDriver } from '../../db/sql-driver';
import { crearDriverEnMemoria } from '../../db/testing/sqljs-driver';
import { operacionesPendientes } from '../sync/cola.repository';
import { NuevaRevision, NuevoRegistro } from './registro.model';
import {
  contarPendientes,
  deshacerRevision,
  deshacerRevisiones,
  guardarRegistro,
  guardarRevision,
  guardarRevisiones,
  registrosPorMesa,
} from './registro.repository';

function inspeccionDePolin(): NuevoRegistro {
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
    comentarios: 'Ruido al girar',
    fotoGeneral: 'fotos/insp-general.jpeg',
    fotoDetalle: 'fotos/insp-detalle.jpeg',
    fechaCreacion: '2026-10-20T12:00:00.000Z',
  };
}

describe('RegistroRepository', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('la migración v3 crea la tabla registro', async () => {
    const tablas = await db.query<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name='registro';");
    expect(tablas).toHaveLength(1);
  });

  it('guarda un registro en PENDING y lo devuelve por mesa', async () => {
    const id = await guardarRegistro(db, inspeccionDePolin());
    expect(id).toBeGreaterThan(0);

    const registros = await registrosPorMesa(db, 500);
    expect(registros).toHaveLength(1);
    const registro = registros[0];
    expect(registro.id).toBe(id);
    expect(registro.clase).toBe('INSPECCION');
    expect(registro.polinId).toBe(900);
    expect(registro.condicion).toBe('NO_OPERATIVO');
    expect(registro.tipoFalla).toBe('DESGASTADO');
    expect(registro.fotoGeneral).toBe('fotos/insp-general.jpeg');
    expect(registro.estadoSync).toBe('PENDING');
    expect(registro.creadoEn).toBeTruthy();
  });

  it('guarda un mantenimiento de estación con tipoMantenimiento y sin polín', async () => {
    await guardarRegistro(db, {
      ...inspeccionDePolin(),
      clase: 'MANTENIMIENTO',
      tipo: 'ESTACION',
      polinId: null,
      polinIdentificador: null,
      criticidad: null,
      tipoMantenimiento: 'CAMBIO',
    });
    const [registro] = await registrosPorMesa(db, 500);
    expect(registro.clase).toBe('MANTENIMIENTO');
    expect(registro.tipo).toBe('ESTACION');
    expect(registro.polinId).toBeNull();
    expect(registro.tipoMantenimiento).toBe('CAMBIO');
  });

  it('cuenta los registros pendientes', async () => {
    await guardarRegistro(db, inspeccionDePolin());
    await guardarRegistro(db, inspeccionDePolin());
    await expect(contarPendientes(db)).resolves.toBe(2);
  });

  it('solo devuelve los registros de la mesa pedida', async () => {
    await guardarRegistro(db, inspeccionDePolin());
    await guardarRegistro(db, { ...inspeccionDePolin(), mesaId: 999 });
    expect(await registrosPorMesa(db, 500)).toHaveLength(1);
    expect(await registrosPorMesa(db, 999)).toHaveLength(1);
  });
});

function revisionDePolin(): NuevaRevision {
  return {
    tipo: 'POLIN',
    mesaId: 500,
    estacionId: 700,
    polinId: 900,
    estacionIdentificador: 'E1',
    polinIdentificador: 'P1',
    fechaCreacion: '2026-12-01T15:00:00.000Z',
  };
}

describe('revisión rápida', () => {
  let db: SqlDriver;
  const VENTANA = 6000;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('guarda un registro de clase REVISION en operativo, sin fotos ni campos de formulario', async () => {
    const id = await guardarRevision(db, revisionDePolin(), VENTANA);

    const [registro] = await registrosPorMesa(db, 500);
    expect(registro).toMatchObject({
      id,
      clase: 'REVISION',
      tipo: 'POLIN',
      polinId: 900,
      condicion: 'OPERATIVO',
      criticidad: null,
      fotoGeneral: null,
      fotoDetalle: null,
      estadoSync: 'PENDING',
    });
  });

  it('retiene el envío durante la ventana para deshacer y lo libera después', async () => {
    await guardarRevision(db, revisionDePolin(), VENTANA);

    const ahora = Date.now();
    expect(await operacionesPendientes(db, new Date(ahora).toISOString())).toHaveLength(0);
    const despues = await operacionesPendientes(db, new Date(ahora + VENTANA + 1000).toISOString());
    expect(despues).toHaveLength(1);
    expect(despues[0].entityType).toBe('REVISION');
  });

  it('deshacer borra el registro y su operación', async () => {
    const id = await guardarRevision(db, revisionDePolin(), VENTANA);

    await expect(deshacerRevision(db, id)).resolves.toBe(true);

    expect(await registrosPorMesa(db, 500)).toHaveLength(0);
    expect(await contarPendientes(db)).toBe(0);
    expect(await db.query('SELECT id FROM sync_operation;')).toHaveLength(0);
  });

  it('no deshace si la operación ya salió hacia el servidor', async () => {
    const id = await guardarRevision(db, revisionDePolin(), VENTANA);
    await db.run("UPDATE sync_operation SET estado = 'IN_FLIGHT' WHERE registro_id = ?;", [id]);

    await expect(deshacerRevision(db, id)).resolves.toBe(false);

    expect(await registrosPorMesa(db, 500)).toHaveLength(1);
  });

  it('no deshace una inspección ni un registro que no existe', async () => {
    const id = await guardarRegistro(db, inspeccionDePolin());

    await expect(deshacerRevision(db, id)).resolves.toBe(false);
    await expect(deshacerRevision(db, 9999)).resolves.toBe(false);
    expect(await registrosPorMesa(db, 500)).toHaveLength(1);
  });
});

describe('revisión de varios polines a la vez', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  function tresPolines(): NuevaRevision[] {
    return [900, 901, 902].map(polinId => ({ ...revisionDePolin(), polinId, polinIdentificador: `P${polinId}` }));
  }

  it('guarda una revisión por polín, cada una con su operación', async () => {
    const ids = await guardarRevisiones(db, tresPolines(), 6000);

    expect(ids).toHaveLength(3);
    const registros = await registrosPorMesa(db, 500);
    expect(registros.map(r => r.polinId).sort()).toEqual([900, 901, 902]);
    expect(registros.every(r => r.clase === 'REVISION' && r.condicion === 'OPERATIVO')).toBe(true);
    expect(await contarPendientes(db)).toBe(3);
  });

  it('deshace todas juntas', async () => {
    const ids = await guardarRevisiones(db, tresPolines(), 6000);

    await expect(deshacerRevisiones(db, ids)).resolves.toBe(3);

    expect(await registrosPorMesa(db, 500)).toHaveLength(0);
  });

  it('al deshacer deja las que ya salieron hacia el servidor e informa cuántas deshizo', async () => {
    const ids = await guardarRevisiones(db, tresPolines(), 6000);
    await db.run("UPDATE sync_operation SET estado = 'SYNCED' WHERE registro_id = ?;", [ids[0]]);

    await expect(deshacerRevisiones(db, ids)).resolves.toBe(2);

    expect(await registrosPorMesa(db, 500)).toHaveLength(1);
  });
});
