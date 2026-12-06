/**
 * @jest-environment node
 */
import { MIGRACIONES } from '../../db/migraciones';
import { ejecutarMigraciones } from '../../db/migration-runner';
import { SqlDriver } from '../../db/sql-driver';
import { crearDriverEnMemoria } from '../../db/testing/sqljs-driver';
import {
  areasLocal,
  buscarCorrea,
  buscarMesa,
  correasPorArea,
  estacionesConPolines,
  faenaLocal,
  mesaContexto,
  mesasConConteos,
  mesasPorCorrea,
  resumenFaena,
  ubicacionDeEstacion,
  ubicacionDePolin,
} from './catalogo-consulta.repository';

async function sembrar(db: SqlDriver): Promise<void> {
  await db.run('INSERT INTO faena (id, nombre, cliente_mandante) VALUES (1, ?, ?);', ['Minera X', 'Cliente X']);
  await db.run('INSERT INTO area (id, nombre, faena_id) VALUES (10, ?, 1);', ['Área A']);
  await db.run('INSERT INTO correa (id, tag_id, descripcion, area_id, faena_id) VALUES (100, ?, NULL, 10, 1);', ['CV-1']);
  await db.run('INSERT INTO mesa (id, identificador, descripcion, tipo, correa_id) VALUES (500, ?, NULL, ?, 100);', ['M1', 'MESA_UNO']);
  await db.run(
    'INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (700, ?, NULL, ?, 2, ?, 500);',
    ['E1', 'CARGA', 'OPERATIVO'],
  );
  await db.run(
    'INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (701, ?, NULL, NULL, 1, NULL, 500);',
    ['E2'],
  );
  await db.run(
    'INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (900, ?, NULL, NULL, ?, ?, NULL, 700);',
    ['P1', 'CENTRAL', 'OPERATIVO'],
  );
  await db.run(
    'INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (901, ?, NULL, NULL, NULL, ?, NULL, 700);',
    ['P2', 'NO_OPERATIVO'],
  );
  await db.run(
    'INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (902, ?, NULL, NULL, NULL, NULL, NULL, 701);',
    ['P3'],
  );
}

describe('consultas del catálogo', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
    await sembrar(db);
  });

  it('lee la faena guardada', async () => {
    await expect(faenaLocal(db)).resolves.toEqual({ id: 1, nombre: 'Minera X' });
  });

  it('navega la jerarquía área → correa → mesa', async () => {
    expect(await areasLocal(db)).toEqual([{ id: 10, nombre: 'Área A' }]);
    expect(await correasPorArea(db, 10)).toEqual([{ id: 100, tagId: 'CV-1', descripcion: null, areaId: 10 }]);
    expect(await mesasPorCorrea(db, 100)).toEqual([{ id: 500, identificador: 'M1', descripcion: null, tipo: 'MESA_UNO', correaId: 100 }]);
  });

  it('lista las mesas de una correa con sus polines contados por estado', async () => {
    const mesas = await mesasConConteos(db, 100);

    expect(mesas).toHaveLength(1);
    expect(mesas[0]).toMatchObject({ id: 500, identificador: 'M1', polines: 3, noOperativo: 1, observacion: 0, operativo: 1 });
    await expect(mesasConConteos(db, 999)).resolves.toEqual([]);
  });

  it('ordena mesas y estaciones en orden natural, con M2 antes que M10', async () => {
    await db.run("INSERT INTO mesa (id, identificador, descripcion, tipo, correa_id) VALUES (501, 'M10', NULL, NULL, 100);");
    await db.run("INSERT INTO mesa (id, identificador, descripcion, tipo, correa_id) VALUES (502, 'M2', NULL, NULL, 100);");
    await db.run(
      "INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (702, 'E10', NULL, NULL, 0, NULL, 500);",
    );

    expect((await mesasPorCorrea(db, 100)).map(m => m.identificador)).toEqual(['M1', 'M2', 'M10']);
    expect((await mesasConConteos(db, 100)).map(m => m.identificador)).toEqual(['M1', 'M2', 'M10']);
    expect((await estacionesConPolines(db, 500)).map(e => e.estacion.identificador)).toEqual(['E1', 'E2', 'E10']);
  });

  it('entrega los polines de una estación por posición, como la web, y no por nombre', async () => {
    const insertar = (id: number, nombre: string, posicion: string | null): Promise<unknown> =>
      db.run(
        'INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (?, ?, NULL, ?, NULL, ?, NULL, 701);',
        [id, nombre, posicion, 'OPERATIVO'],
      );
    await db.run('DELETE FROM polin WHERE estacion_id = 701;');
    await insertar(910, 'E2-PC', 'CENTRAL');
    await insertar(911, 'E2-PCD', 'CENTRAL_DERECHO');
    await insertar(912, 'E2-PCI', 'CENTRAL_IZQUIERDO');
    await insertar(913, 'E2-PD', 'DERECHO');
    await insertar(914, 'E2-PI', 'IZQUIERDO');
    await insertar(915, 'E2-A', null);

    const estaciones = await estacionesConPolines(db, 500);

    expect(estaciones[1].polines.map(p => p.identificador)).toEqual(['E2-PI', 'E2-PCI', 'E2-PC', 'E2-PCD', 'E2-PD', 'E2-A']);
  });

  it('resuelve una correa por id y devuelve null para una desconocida', async () => {
    await expect(buscarCorrea(db, 100)).resolves.toMatchObject({ id: 100, tagId: 'CV-1', areaId: 10 });
    await expect(buscarCorrea(db, 999)).resolves.toBeNull();
  });

  it('resuelve una mesa existente y devuelve null para una desconocida', async () => {
    expect((await buscarMesa(db, 500))?.id).toBe(500);
    await expect(buscarMesa(db, 999)).resolves.toBeNull();
  });

  it('arma el contexto de la mesa con correa, área y faena', async () => {
    const ctx = await mesaContexto(db, 500);
    expect(ctx?.mesa.identificador).toBe('M1');
    expect(ctx?.correa?.tagId).toBe('CV-1');
    expect(ctx?.area?.nombre).toBe('Área A');
    expect(ctx?.faena?.nombre).toBe('Minera X');
  });

  it('agrupa las estaciones de la mesa con sus polines', async () => {
    const estaciones = await estacionesConPolines(db, 500);
    expect(estaciones).toHaveLength(2);
    expect(estaciones[0].estacion.id).toBe(700);
    expect(estaciones[0].polines.map(p => p.id)).toEqual([900, 901]);
    expect(estaciones[1].polines.map(p => p.id)).toEqual([902]);
  });

  it('resuelve la ubicación de un polín con su estación y mesa', async () => {
    await expect(ubicacionDePolin(db, 900)).resolves.toEqual({
      mesaId: 500,
      estacionId: 700,
      estacionIdentificador: 'E1',
      polinId: 900,
      polinIdentificador: 'P1',
    });
    await expect(ubicacionDePolin(db, 999)).resolves.toBeNull();
  });

  it('resuelve la ubicación de una estación sin polín', async () => {
    await expect(ubicacionDeEstacion(db, 700)).resolves.toEqual({
      mesaId: 500,
      estacionId: 700,
      estacionIdentificador: 'E1',
      polinId: null,
      polinIdentificador: null,
    });
  });
});

describe('resumenFaena', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('cuenta los polines por estado en la faena', async () => {
    await sembrar(db);

    const resumen = await resumenFaena(db);

    expect(resumen.totales).toEqual({ operativo: 1, observacion: 0, noOperativo: 1, sinEstado: 1, total: 3 });
    expect(resumen.faena?.nombre).toBe('Minera X');
  });

  it('agrupa las mesas por correa con el peor estado de sus polines', async () => {
    await sembrar(db);

    const resumen = await resumenFaena(db);

    expect(resumen.correas.map(c => c.correa.tagId)).toEqual(['CV-1']);
    expect(resumen.correas[0].mesas).toEqual([
      { id: 500, identificador: 'M1', estado: 'NO_OPERATIVO', noOperativo: 1, observacion: 0, operativo: 1 },
    ]);
  });

  it('entrega los totales de cada correa y en cuántas mesas hay críticos u observaciones', async () => {
    await sembrar(db);

    const resumen = await resumenFaena(db);

    expect(resumen.correas[0].totales).toEqual({
      polines: 3,
      noOperativo: 1,
      observacion: 0,
      operativo: 1,
      mesasConCriticos: 1,
      mesasConObservacion: 0,
    });
  });

  it('devuelve totales en cero y sin correas cuando no hay catálogo', async () => {
    const resumen = await resumenFaena(db);

    expect(resumen.totales).toEqual({ operativo: 0, observacion: 0, noOperativo: 0, sinEstado: 0, total: 0 });
    expect(resumen.correas).toEqual([]);
    expect(resumen.faena).toBeNull();
  });
});

describe('overlay de registros locales', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
    await sembrarOperativo(db);
  });

  /** Catálogo mínimo con dos polines OPERATIVO, para ver cómo el overlay cambia el estado. */
  async function sembrarOperativo(d: SqlDriver): Promise<void> {
    await d.run("INSERT INTO faena (id, nombre, cliente_mandante) VALUES (1, 'Minera X', NULL);");
    await d.run("INSERT INTO area (id, nombre, faena_id) VALUES (10, 'Área A', 1);");
    await d.run("INSERT INTO correa (id, tag_id, descripcion, area_id, faena_id) VALUES (100, 'CV-1', NULL, 10, 1);");
    await d.run("INSERT INTO mesa (id, identificador, descripcion, tipo, correa_id) VALUES (500, 'M1', NULL, NULL, 100);");
    await d.run(
      "INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (700, 'E1', NULL, NULL, 2, 'OPERATIVO', 500);",
    );
    await d.run(
      "INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (900, 'P1', NULL, NULL, NULL, 'OPERATIVO', NULL, 700);",
    );
    await d.run(
      "INSERT INTO polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (901, 'P2', NULL, NULL, NULL, 'OPERATIVO', NULL, 700);",
    );
  }

  /** Inserta un registro de inspección (polín o estación) con la condición y sincronización dadas. */
  async function registrar(
    d: SqlDriver,
    campos: { polinId?: number | null; estacionId?: number | null; condicion: string; estadoSync?: string; creadoEn: string },
  ): Promise<void> {
    const polinId = campos.polinId ?? null;
    const estacionId = campos.estacionId ?? null;
    await d.run(
      'INSERT INTO registro (clase, tipo, mesa_id, estacion_id, polin_id, estacion_identificador, polin_identificador, ' +
        'condicion, criticidad, tipo_falla, tipo_servicio, tipo_mantenimiento, comentarios, foto_general, foto_detalle, ' +
        'fecha_creacion, estado_sync, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      [
        'INSPECCION',
        polinId != null ? 'POLIN' : 'ESTACION',
        500,
        estacionId,
        polinId,
        null,
        null,
        campos.condicion,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        campos.creadoEn,
        campos.estadoSync ?? 'PENDING',
        campos.creadoEn,
      ],
    );
  }

  async function marcarDescarga(d: SqlDriver, cuando: string): Promise<void> {
    await d.run("INSERT INTO app_meta (clave, valor) VALUES ('catalogo.actualizadoEn', ?);", [cuando]);
  }

  it('un registro PENDING pinta el estado del polín en el resumen', async () => {
    await registrar(db, { polinId: 900, condicion: 'NO_OPERATIVO', creadoEn: '2026-01-01T00:00:00.000Z' });

    const resumen = await resumenFaena(db);

    expect(resumen.totales).toEqual({ operativo: 1, observacion: 0, noOperativo: 1, sinEstado: 0, total: 2 });
    expect(resumen.correas[0].mesas[0].estado).toBe('NO_OPERATIVO');
  });

  it('un registro PENDING pinta el polín en el detalle de la mesa', async () => {
    await registrar(db, { polinId: 900, condicion: 'OBSERVACION', creadoEn: '2026-01-01T00:00:00.000Z' });

    const [estacion] = await estacionesConPolines(db, 500);

    expect(estacion.polines.find(p => p.id === 900)?.estado).toBe('OBSERVACION');
  });

  it('un registro PENDING cambia los conteos de la mesa en la lista de la correa', async () => {
    await registrar(db, { polinId: 900, condicion: 'NO_OPERATIVO', creadoEn: '2026-01-01T00:00:00.000Z' });

    const [mesa] = await mesasConConteos(db, 100);

    expect(mesa).toMatchObject({ polines: 2, noOperativo: 1, operativo: 1 });
  });

  it('un registro de estación PENDING pinta la estación en el detalle', async () => {
    await registrar(db, { estacionId: 700, condicion: 'OBSERVACION', creadoEn: '2026-01-01T00:00:00.000Z' });

    const [estacion] = await estacionesConPolines(db, 500);

    expect(estacion.estacion.estado).toBe('OBSERVACION');
  });

  it('gana el registro más reciente (un mantenimiento posterior repara el polín)', async () => {
    await registrar(db, { polinId: 900, condicion: 'NO_OPERATIVO', creadoEn: '2026-01-01T00:00:00.000Z' });
    await registrar(db, { polinId: 900, condicion: 'OPERATIVO', creadoEn: '2026-01-02T00:00:00.000Z' });

    const resumen = await resumenFaena(db);

    expect(resumen.correas[0].mesas[0].estado).toBe('OPERATIVO');
  });

  it('un registro ya sincronizado y anterior a la última descarga NO pisa el catálogo', async () => {
    await marcarDescarga(db, '2026-02-01T00:00:00.000Z');
    await registrar(db, { polinId: 900, condicion: 'NO_OPERATIVO', estadoSync: 'SYNCED', creadoEn: '2026-01-01T00:00:00.000Z' });

    const resumen = await resumenFaena(db);

    expect(resumen.totales.noOperativo).toBe(0);
    expect(resumen.correas[0].mesas[0].estado).toBe('OPERATIVO');
  });

  it('un registro sincronizado pero posterior a la última descarga sigue pintando (sin parpadeo)', async () => {
    await marcarDescarga(db, '2026-01-01T00:00:00.000Z');
    await registrar(db, { polinId: 900, condicion: 'NO_OPERATIVO', estadoSync: 'SYNCED', creadoEn: '2026-02-01T00:00:00.000Z' });

    const resumen = await resumenFaena(db);

    expect(resumen.correas[0].mesas[0].estado).toBe('NO_OPERATIVO');
  });
});

describe('resumen y conteos por estación', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
    await sembrar(db);
    // Una segunda mesa con una estación crítica y otra en observación.
    await db.run("INSERT INTO mesa (id, identificador, descripcion, tipo, correa_id) VALUES (501, 'M2', NULL, NULL, 100);");
    await db.run(
      "INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (710, 'E3', NULL, NULL, 0, 'NO_OPERATIVO', 501);",
    );
    await db.run(
      "INSERT INTO estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (711, 'E4', NULL, NULL, 0, 'OBSERVACION', 501);",
    );
  });

  it('cuenta las estaciones de la faena por estado, sin mezclar los polines', async () => {
    const resumen = await resumenFaena(db, 'ESTACION');

    // E1 operativa, E2 sin estado, E3 crítica y E4 en observación.
    expect(resumen.totales).toEqual({ operativo: 1, observacion: 1, noOperativo: 1, sinEstado: 1, total: 4 });
  });

  it('entrega por correa los totales de estaciones y las mesas afectadas', async () => {
    const resumen = await resumenFaena(db, 'ESTACION');

    expect(resumen.correas).toHaveLength(1);
    expect(resumen.correas[0].totales).toEqual({
      polines: 4,
      noOperativo: 1,
      observacion: 1,
      operativo: 1,
      mesasConCriticos: 1,
      mesasConObservacion: 1,
    });
    expect(resumen.correas[0].mesas.map(m => [m.identificador, m.estado])).toEqual([
      ['M1', 'OPERATIVO'],
      ['M2', 'NO_OPERATIVO'],
    ]);
  });

  it('el resumen de polines no cambia por el estado de las estaciones', async () => {
    const resumen = await resumenFaena(db);

    expect(resumen.totales).toMatchObject({ operativo: 1, noOperativo: 1, total: 3 });
  });

  it('lista las mesas de una correa con sus estaciones contadas por estado', async () => {
    const mesas = await mesasConConteos(db, 100, 'ESTACION');

    expect(mesas.map(m => [m.identificador, m.polines, m.noOperativo, m.observacion, m.operativo])).toEqual([
      ['M1', 2, 0, 0, 1],
      ['M2', 2, 1, 1, 0],
    ]);
  });

  it('un registro local pendiente sobre la estación cambia su conteo, y uno sobre un polín no', async () => {
    await db.run("INSERT INTO app_meta (clave, valor) VALUES ('catalogo.actualizadoEn', '2026-12-01T00:00:00.000Z');");
    const insertar = (polinId: number | null, estacionId: number, condicion: string): Promise<unknown> =>
      db.run(
        'INSERT INTO registro (clase, tipo, mesa_id, estacion_id, polin_id, condicion, fecha_creacion, estado_sync, creado_en) ' +
          "VALUES ('INSPECCION', ?, 500, ?, ?, ?, '2026-12-01T10:00:00.000Z', 'PENDING', '2026-12-01T10:00:00.000Z');",
        [polinId === null ? 'ESTACION' : 'POLIN', estacionId, polinId, condicion],
      );
    await insertar(900, 700, 'NO_OPERATIVO');

    expect((await resumenFaena(db, 'ESTACION')).totales.noOperativo).toBe(1);

    await insertar(null, 700, 'NO_OPERATIVO');

    const resumen = await resumenFaena(db, 'ESTACION');
    expect(resumen.totales).toMatchObject({ noOperativo: 2, operativo: 0 });
  });
});
