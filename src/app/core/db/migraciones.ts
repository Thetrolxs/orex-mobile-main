import { Migracion } from './migration-runner';

/**
 * Columnas del catálogo. Se usan para crear la tabla operativa y su gemela de staging,
 * de modo que `INSERT INTO <t> SELECT * FROM stg_<t>` calce columna a columna.
 */
const COLUMNAS: Record<string, string> = {
  faena: 'id INTEGER PRIMARY KEY NOT NULL, nombre TEXT, cliente_mandante TEXT',
  area: 'id INTEGER PRIMARY KEY NOT NULL, nombre TEXT, faena_id INTEGER NOT NULL',
  correa: 'id INTEGER PRIMARY KEY NOT NULL, tag_id TEXT, descripcion TEXT, area_id INTEGER NOT NULL, faena_id INTEGER NOT NULL',
  mesa: 'id INTEGER PRIMARY KEY NOT NULL, identificador TEXT, descripcion TEXT, tipo TEXT, correa_id INTEGER NOT NULL',
  estacion:
    'id INTEGER PRIMARY KEY NOT NULL, identificador TEXT, descripcion TEXT, tipo_estacion TEXT, cantidad_polines INTEGER, estado TEXT, mesa_id INTEGER NOT NULL',
  polin:
    'id INTEGER PRIMARY KEY NOT NULL, identificador TEXT, descripcion TEXT, posicion_polin TEXT, tipo_polin TEXT, estado TEXT, codigo_sap TEXT, estacion_id INTEGER NOT NULL',
};

const esquemaCatalogo: string[] = [
  ...Object.entries(COLUMNAS).map(([tabla, cols]) => `CREATE TABLE ${tabla} (${cols});`),
  ...Object.entries(COLUMNAS).map(([tabla, cols]) => `CREATE TABLE stg_${tabla} (${cols});`),
  'CREATE INDEX idx_area_faena ON area (faena_id);',
  'CREATE INDEX idx_correa_area ON correa (area_id);',
  'CREATE INDEX idx_mesa_correa ON mesa (correa_id);',
  'CREATE INDEX idx_estacion_mesa ON estacion (mesa_id);',
  'CREATE INDEX idx_polin_estacion ON polin (estacion_id);',
];

/**
 * Registros de terreno (inspecciones y mantenimientos) capturados offline. Una sola tabla con
 * discriminador `clase`. Guarda snapshot de ubicación, rutas relativas de fotos y estado de
 * sincronización. El id lo asigna SQLite; el id del servidor se guarda al sincronizar (fase 3).
 */
const esquemaRegistros: string[] = [
  'CREATE TABLE registro (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'clase TEXT NOT NULL, ' +
    'tipo TEXT NOT NULL, ' +
    'mesa_id INTEGER NOT NULL, ' +
    'estacion_id INTEGER, ' +
    'polin_id INTEGER, ' +
    'estacion_identificador TEXT, ' +
    'polin_identificador TEXT, ' +
    'condicion TEXT NOT NULL, ' +
    'criticidad TEXT, ' +
    'tipo_falla TEXT, ' +
    'tipo_servicio TEXT, ' +
    'tipo_mantenimiento TEXT, ' +
    'comentarios TEXT, ' +
    'foto_general TEXT, ' +
    'foto_detalle TEXT, ' +
    'fecha_creacion TEXT NOT NULL, ' +
    'estado_sync TEXT NOT NULL, ' +
    'creado_en TEXT NOT NULL);',
  'CREATE INDEX idx_registro_mesa ON registro (mesa_id);',
  'CREATE INDEX idx_registro_sync ON registro (estado_sync);',
];

/**
 * Cola de sincronización. Cada registro capturado crea aquí su operación CREATE en PENDING,
 * en la misma transacción. El motor de sincronización (fase 3) la procesa con reintentos y backoff.
 */
const esquemaSync: string[] = [
  'CREATE TABLE sync_operation (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'registro_id INTEGER NOT NULL, ' +
    'entity_type TEXT NOT NULL, ' +
    'operacion TEXT NOT NULL, ' +
    'client_operation_id TEXT NOT NULL, ' +
    'server_id INTEGER, ' +
    'estado TEXT NOT NULL, ' +
    'intentos INTEGER NOT NULL, ' +
    'proximo_intento TEXT, ' +
    'ultimo_error TEXT, ' +
    'creado_en TEXT NOT NULL, ' +
    'actualizado_en TEXT NOT NULL);',
  'CREATE INDEX idx_sync_operation_estado ON sync_operation (estado);',
  'CREATE INDEX idx_sync_operation_registro ON sync_operation (registro_id);',
];

/**
 * Historial de esquema de la base local. Solo se agregan migraciones al final;
 * una migración publicada nunca se modifica.
 */
export const MIGRACIONES: readonly Migracion[] = [
  {
    version: 1,
    descripcion: 'Metadatos de la app (fechas de última descarga y sincronización)',
    sentencias: ['CREATE TABLE app_meta (clave TEXT PRIMARY KEY NOT NULL, valor TEXT NOT NULL);'],
  },
  {
    version: 2,
    descripcion: 'Catálogo jerárquico operativo y de staging (faena, área, correa, mesa, estación, polín)',
    sentencias: esquemaCatalogo,
  },
  {
    version: 3,
    descripcion: 'Registros de terreno (inspecciones y mantenimientos) con fotos y estado de sincronización',
    sentencias: esquemaRegistros,
  },
  {
    version: 4,
    descripcion: 'Cola de sincronización (sync_operation) con estado, reintentos y backoff',
    sentencias: esquemaSync,
  },
];
