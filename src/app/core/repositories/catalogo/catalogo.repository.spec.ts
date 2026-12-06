/**
 * @jest-environment node
 */
import { CatalogoApi } from '../../api/catalogo/catalogo-api.service';
import { MIGRACIONES } from '../../db/migraciones';
import { ejecutarMigraciones } from '../../db/migration-runner';
import { SqlDriver } from '../../db/sql-driver';
import { crearDriverEnMemoria } from '../../db/testing/sqljs-driver';
import { descargarCatalogo, descargarPorMesas, leerEstadoCatalogo } from './catalogo.repository';

/** Catálogo de prueba de la faena 1: 2 áreas, 2 correas, 2 mesas, 2 estaciones y 4 polines. */
function apiFaena1(): CatalogoApi {
  const mesas = [
    { id: 500, identificador: 'M1', tipo: 'MESA_UNO', correaTransportadora: { id: 100 } },
    { id: 501, identificador: 'M2', correaTransportadora: { id: 101 } },
  ];
  const estaciones = [
    { id: 700, identificador: 'E1', tipoEstacion: 'CARGA', cantidadPolines: 2, estado: 'OPERATIVO', mesaTrabajo: { id: 500 } },
    { id: 701, identificador: 'E2', cantidadPolines: 2, estado: 'OPERATIVO', mesaTrabajo: { id: 501 } },
  ];
  const polines = [
    { id: 900, identificador: 'P1', tipoPolin: 'CENTRAL', estado: 'OPERATIVO', estacion: { id: 700 } },
    { id: 901, identificador: 'P2', estado: 'NO_OPERATIVO', estacion: { id: 700 } },
    { id: 902, identificador: 'P3', estacion: { id: 701 } },
    { id: 903, identificador: 'P4', estacion: { id: 701 } },
  ];
  const estacionesDeMesa = (mesaId: number) => estaciones.filter(e => e.mesaTrabajo.id === mesaId);
  return {
    getFaenas: async () => [{ id: 1, nombre: 'Minera X', clienteMandante: { id: 9, razonSocial: 'Cliente X' } }],
    getAreas: async () => [
      { id: 10, nombre: 'Área A' },
      { id: 11, nombre: 'Área B' },
    ],
    getCorreas: async () => [
      { id: 100, tagId: 'CV-1', areaFaena: { id: 1000, area: { id: 10 }, faena: { id: 1 } } },
      { id: 101, tagId: 'CV-2', areaFaena: { id: 1001, area: { id: 11 }, faena: { id: 1 } } },
    ],
    getMesas: async () => mesas,
    getEstaciones: async () => estaciones,
    getPolines: async () => polines,
    getMesasPorCorrea: async (correaId: number) => mesas.filter(m => m.correaTransportadora.id === correaId),
    getEstacionesPorMesa: async (mesaId: number) => estacionesDeMesa(mesaId),
    getPolinesPorMesa: async (mesaId: number) => {
      const ids = new Set(estacionesDeMesa(mesaId).map(e => e.id));
      return polines.filter(p => ids.has(p.estacion.id));
    },
  };
}

async function contar(db: SqlDriver, tabla: string): Promise<number> {
  const [fila] = await db.query<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla};`);
  return fila.n;
}

describe('descargarCatalogo', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('descarga la jerarquía por nivel, la enlaza y la aplica al catálogo operativo', async () => {
    const resumen = await descargarCatalogo(db, apiFaena1(), 1);

    expect(resumen.totales).toEqual({ areas: 2, correas: 2, mesas: 2, estaciones: 2, polines: 4 });
    expect(resumen.polinesIncompletos).toBe(0);
    expect(resumen.faenaNombre).toBe('Minera X');

    expect(await contar(db, 'polin')).toBe(4);
    const [polin] = await db.query<{ estacion_id: number }>('SELECT estacion_id FROM polin WHERE id = 900;');
    expect(polin.estacion_id).toBe(700);
    const [mesa] = await db.query<{ correa_id: number }>('SELECT correa_id FROM mesa WHERE id = 500;');
    expect(mesa.correa_id).toBe(100);
  });

  it('deja el staging vacío tras aplicar', async () => {
    await descargarCatalogo(db, apiFaena1(), 1);
    expect(await contar(db, 'stg_polin')).toBe(0);
    expect(await contar(db, 'stg_faena')).toBe(0);
  });

  it('guarda el estado del catálogo y lo lee de vuelta', async () => {
    const resumen = await descargarCatalogo(db, apiFaena1(), 1);
    const estado = await leerEstadoCatalogo(db);

    expect(estado?.faenaId).toBe(1);
    expect(estado?.faenaNombre).toBe('Minera X');
    expect(estado?.totales.polines).toBe(4);
    expect(estado?.actualizadoEn).toBe(resumen.actualizadoEn);
  });

  it('excluye los datos que pertenecen a otra faena', async () => {
    const api = apiFaena1();
    const base = api.getCorreas;
    // Agrega una correa (y su mesa, estación y polín) de la faena 2, que no debe quedar en la descarga de la 1.
    api.getAreas = async () => [...(await apiFaena1().getAreas()), { id: 12, nombre: 'Área de otra faena' }];
    api.getCorreas = async () => [
      ...(await base()),
      { id: 199, tagId: 'CV-X', areaFaena: { id: 1099, area: { id: 12 }, faena: { id: 2 } } },
    ];
    api.getMesas = async () => [...(await apiFaena1().getMesas()), { id: 599, identificador: 'MX', correaTransportadora: { id: 199 } }];
    api.getEstaciones = async () => [...(await apiFaena1().getEstaciones()), { id: 799, identificador: 'EX', mesaTrabajo: { id: 599 } }];
    api.getPolines = async () => [...(await apiFaena1().getPolines()), { id: 999, identificador: 'PX', estacion: { id: 799 } }];

    const resumen = await descargarCatalogo(db, api, 1);

    expect(resumen.totales).toEqual({ areas: 2, correas: 2, mesas: 2, estaciones: 2, polines: 4 });
    expect(await contar(db, 'area')).toBe(2);
    expect(await contar(db, 'polin')).toBe(4);
    const [{ n }] = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM polin WHERE id = 999;');
    expect(n).toBe(0);
  });

  it('reemplaza por completo el catálogo anterior en una segunda descarga', async () => {
    await descargarCatalogo(db, apiFaena1(), 1);

    const apiOtra: CatalogoApi = {
      getFaenas: async () => [{ id: 2, nombre: 'Spence' }],
      getAreas: async () => [{ id: 20, nombre: 'Área 2' }],
      getCorreas: async () => [{ id: 200, tagId: 'CV', areaFaena: { id: 2000, area: { id: 20 }, faena: { id: 2 } } }],
      getMesas: async () => [{ id: 600, identificador: 'M', correaTransportadora: { id: 200 } }],
      getEstaciones: async () => [{ id: 800, identificador: 'E', cantidadPolines: 1, mesaTrabajo: { id: 600 } }],
      getPolines: async () => [{ id: 1000, identificador: 'P', estacion: { id: 800 } }],
      getMesasPorCorrea: async () => [{ id: 600, identificador: 'M', correaTransportadora: { id: 200 } }],
      getEstacionesPorMesa: async () => [{ id: 800, identificador: 'E', cantidadPolines: 1, mesaTrabajo: { id: 600 } }],
      getPolinesPorMesa: async () => [{ id: 1000, identificador: 'P', estacion: { id: 800 } }],
    };
    await descargarCatalogo(db, apiOtra, 2);

    expect(await contar(db, 'polin')).toBe(1);
    const [faena] = await db.query<{ id: number }>('SELECT id FROM faena;');
    expect(faena.id).toBe(2);
    expect((await leerEstadoCatalogo(db))?.faenaId).toBe(2);
  });

  it('marca las estaciones cuyo conteo de polines no calza con cantidadPolines', async () => {
    const api = apiFaena1();
    api.getEstaciones = async () => [
      { id: 700, identificador: 'E1', cantidadPolines: 5, mesaTrabajo: { id: 500 } },
      { id: 701, identificador: 'E2', cantidadPolines: 2, mesaTrabajo: { id: 501 } },
    ];
    const resumen = await descargarCatalogo(db, api, 1);
    expect(resumen.polinesIncompletos).toBe(1);
  });

  it('aborta sin tocar el catálogo guardado si la faena no existe', async () => {
    await descargarCatalogo(db, apiFaena1(), 1);
    await expect(descargarCatalogo(db, apiFaena1(), 999)).rejects.toThrow('ya no está disponible');
    expect(await contar(db, 'polin')).toBe(4);
    expect((await leerEstadoCatalogo(db))?.faenaId).toBe(1);
  });
});

describe('descargarPorMesas', () => {
  let db: SqlDriver;

  beforeEach(async () => {
    db = await crearDriverEnMemoria();
    await ejecutarMigraciones(db, MIGRACIONES);
  });

  it('descarga solo el subárbol de las mesas elegidas', async () => {
    const resumen = await descargarPorMesas(db, apiFaena1(), 1, [500]);

    expect(resumen.totales).toEqual({ areas: 1, correas: 1, mesas: 1, estaciones: 1, polines: 2 });
    expect(await contar(db, 'mesa')).toBe(1);
    expect(await contar(db, 'estacion')).toBe(1);
    expect(await contar(db, 'polin')).toBe(2);
    const [{ n: otras }] = await db.query<{ n: number }>('SELECT COUNT(*) AS n FROM mesa WHERE id = 501;');
    expect(otras).toBe(0);
    const [est] = await db.query<{ mesa_id: number }>('SELECT mesa_id FROM estacion WHERE id = 700;');
    expect(est.mesa_id).toBe(500);
  });

  it('reemplaza una preparación completa anterior al preparar un subconjunto', async () => {
    await descargarCatalogo(db, apiFaena1(), 1);
    expect(await contar(db, 'mesa')).toBe(2);

    await descargarPorMesas(db, apiFaena1(), 1, [501]);

    expect(await contar(db, 'mesa')).toBe(1);
    const [mesa] = await db.query<{ id: number }>('SELECT id FROM mesa;');
    expect(mesa.id).toBe(501);
    expect(await contar(db, 'polin')).toBe(2);
    expect((await leerEstadoCatalogo(db))?.faenaId).toBe(1);
  });

  it('aborta sin tocar el catálogo guardado si ninguna mesa elegida existe', async () => {
    await descargarCatalogo(db, apiFaena1(), 1);
    await expect(descargarPorMesas(db, apiFaena1(), 1, [99999])).rejects.toThrow('No se encontraron las mesas');
    expect(await contar(db, 'mesa')).toBe(2);
  });
});
