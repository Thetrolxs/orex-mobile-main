import { Injectable, inject } from '@angular/core';

import { CatalogoApi, CatalogoApiService } from '../../api/catalogo/catalogo-api.service';
import { AreaDto, CorreaDto, EstacionDto, FaenaDto, MesaDto, PolinDto } from '../../api/catalogo/catalogo.dto';
import { DatabaseService } from '../../db/database.service';
import { SqlDriver, SqlValor } from '../../db/sql-driver';
import { CambiosLocalesService } from '../registros/cambios-locales.service';
import {
  CorreaConMesas,
  EstadoCatalogo,
  NivelCatalogo,
  OpcionFaena,
  ProgresoCatalogo,
  ResumenCatalogo,
  TotalesCatalogo,
} from './catalogo.model';

const META_FAENA_ID = 'catalogo.faenaId';
const META_FAENA_NOMBRE = 'catalogo.faenaNombre';
const META_ACTUALIZADO = 'catalogo.actualizadoEn';
/** Alcance de la última preparación: 'FAENA' (completa) o 'MESAS' (subconjunto). Guía el refresco. */
const META_ALCANCE = 'catalogo.alcance';

/** Tablas del catálogo en orden. Cada una tiene su gemela `stg_`. */
const TABLAS = ['faena', 'area', 'correa', 'mesa', 'estacion', 'polin'] as const;

/**
 * Catálogo local de terreno. Descarga la jerarquía por nivel (pocas llamadas, no una por nodo),
 * la recorta a la faena elegida, la escribe en staging y la aplica al catálogo operativo en una
 * sola transacción (ADR-08). Solo las features acceden a este repositorio a través de sus servicios.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoRepository {
  private readonly base = inject(DatabaseService);
  private readonly api = inject(CatalogoApiService);
  private readonly cambios = inject(CambiosLocalesService);

  /** Faenas disponibles para preparar terreno. */
  async listarFaenas(): Promise<OpcionFaena[]> {
    const faenas = await this.api.getFaenas();
    return faenas.map(faena => ({ id: faena.id, nombre: faena.nombre ?? null }));
  }

  async descargarFaena(faenaId: number, onProgreso?: (progreso: ProgresoCatalogo) => void): Promise<ResumenCatalogo> {
    return this.avisar(await descargarCatalogo(this.base.db, this.api, faenaId, onProgreso));
  }

  /** Mesas de la faena, agrupadas por correa, para el multi-select del selector (antes de descargar). */
  async listarMesasDeFaena(faenaId: number): Promise<CorreaConMesas[]> {
    const correas = (await this.api.getCorreas()).filter(c => c.areaFaena?.faena?.id === faenaId);
    return Promise.all(
      correas.map(async correa => ({
        correa: { id: correa.id, tagId: correa.tagId ?? null, descripcion: correa.descripcion ?? null },
        mesas: (await this.api.getMesasPorCorrea(correa.id)).map(m => ({
          id: m.id,
          identificador: m.identificador ?? null,
          correaId: correa.id,
        })),
      })),
    );
  }

  /** Descarga solo las mesas elegidas y reemplaza el catálogo local. No cambia nada si falla. */
  async descargarMesas(
    faenaId: number,
    mesaIds: readonly number[],
    onProgreso?: (progreso: ProgresoCatalogo) => void,
  ): Promise<ResumenCatalogo> {
    return this.avisar(await descargarPorMesas(this.base.db, this.api, faenaId, mesaIds, onProgreso));
  }

  estado(): Promise<EstadoCatalogo | null> {
    return leerEstadoCatalogo(this.base.db);
  }

  /** Re-descarga el catálogo ya preparado (mismo alcance) para traer estados frescos. Requiere conexión. */
  async actualizar(onProgreso?: (progreso: ProgresoCatalogo) => void): Promise<ResumenCatalogo> {
    return this.avisar(await actualizarCatalogo(this.base.db, this.api, onProgreso));
  }

  /** El catálogo local cambió: las pantallas que lo muestran deben repintar. */
  private avisar(resumen: ResumenCatalogo): ResumenCatalogo {
    this.cambios.notificar();
    return resumen;
  }
}

/**
 * Descarga el catálogo por nivel, lo recorta a la faena elegida enlazando por el id del padre,
 * lo escribe en staging y reemplaza el catálogo operativo. Cualquier error aborta antes del
 * reemplazo, así el catálogo guardado nunca queda a medias.
 */
export async function descargarCatalogo(
  db: SqlDriver,
  api: CatalogoApi,
  faenaId: number,
  onProgreso?: (progreso: ProgresoCatalogo) => void,
): Promise<ResumenCatalogo> {
  const faena = (await api.getFaenas()).find(f => f.id === faenaId);
  if (!faena) {
    throw new Error('La faena seleccionada ya no está disponible en el servidor.');
  }
  reportar(onProgreso, 'faena', 1, 1);

  const areas = await api.getAreas();
  reportar(onProgreso, 'areas', areas.length, areas.length);
  const correas = await api.getCorreas();
  reportar(onProgreso, 'correas', correas.length, correas.length);
  const mesas = await api.getMesas((hechos, total) => reportar(onProgreso, 'mesas', hechos, total));
  const estaciones = await api.getEstaciones((hechos, total) => reportar(onProgreso, 'estaciones', hechos, total));
  const polines = await api.getPolines((hechos, total) => reportar(onProgreso, 'polines', hechos, total));

  // Recorte a la faena elegida, de arriba hacia abajo, enlazando por el id del padre.
  const correasFaena = correas.filter(c => c.areaFaena?.faena?.id === faenaId);
  if (correasFaena.length === 0) {
    throw new Error('La descarga no trajo correas para la faena. Se conserva el catálogo anterior.');
  }
  const correaIds = conjuntoDeIds(correasFaena);
  const areaIds = new Set(correasFaena.map(c => c.areaFaena?.area?.id).filter((id): id is number => id != null));
  const areasFaena = areas.filter(a => areaIds.has(a.id));
  const mesasFaena = mesas.filter(m => m.correaTransportadora != null && correaIds.has(m.correaTransportadora.id));
  const mesaIds = conjuntoDeIds(mesasFaena);
  const estacionesFaena = estaciones.filter(e => e.mesaTrabajo != null && mesaIds.has(e.mesaTrabajo.id));
  const estacionIds = conjuntoDeIds(estacionesFaena);
  const polinesFaena = polines.filter(p => p.estacion != null && estacionIds.has(p.estacion.id));

  const resumen = await escribirYaplicar(db, faena, areasFaena, correasFaena, mesasFaena, estacionesFaena, polinesFaena);
  await guardarMeta(db, META_ALCANCE, 'FAENA');
  return resumen;
}

/**
 * Descarga solo las mesas elegidas: baja faena, áreas y correas (liviano) y, por cada mesa,
 * sus estaciones y polines filtrados en el servidor (`estacions-by-mesa` + `polins-by-filter`).
 * Reemplaza el catálogo operativo con el mismo swap transaccional que la descarga completa.
 */
export async function descargarPorMesas(
  db: SqlDriver,
  api: CatalogoApi,
  faenaId: number,
  mesaIds: readonly number[],
  onProgreso?: (progreso: ProgresoCatalogo) => void,
): Promise<ResumenCatalogo> {
  const faena = (await api.getFaenas()).find(f => f.id === faenaId);
  if (!faena) {
    throw new Error('La faena seleccionada ya no está disponible en el servidor.');
  }
  reportar(onProgreso, 'faena', 1, 1);

  const areas = await api.getAreas();
  const correas = await api.getCorreas();
  const correasFaena = correas.filter(c => c.areaFaena?.faena?.id === faenaId);
  if (correasFaena.length === 0) {
    throw new Error('La descarga no trajo correas para la faena. Se conserva el catálogo anterior.');
  }
  const elegidas = new Set(mesaIds);
  const mesasDeFaena = (
    await Promise.all(
      correasFaena.map(async correa => {
        const mesas = await api.getMesasPorCorrea(correa.id);
        return mesas.map(m => ({ ...m, correaTransportadora: m.correaTransportadora ?? { id: correa.id } }));
      }),
    )
  ).flat();
  const mesasSel = mesasDeFaena.filter(m => elegidas.has(m.id));
  if (mesasSel.length === 0) {
    throw new Error('No se encontraron las mesas elegidas en la faena. Se conserva el catálogo anterior.');
  }

  // Área y correa se acotan a las de las mesas elegidas (contexto mínimo para el mapa de calor).
  const correaIdsSel = new Set(mesasSel.map(m => m.correaTransportadora?.id).filter((id): id is number => id != null));
  const correasSel = correasFaena.filter(c => correaIdsSel.has(c.id));
  const areaIdsSel = new Set(correasSel.map(c => c.areaFaena?.area?.id).filter((id): id is number => id != null));
  const areasSel = areas.filter(a => areaIdsSel.has(a.id));

  const estacionesSel: EstacionDto[] = [];
  const polinesSel: PolinDto[] = [];
  let hechas = 0;
  for (const mesa of mesasSel) {
    const [estaciones, polines] = await Promise.all([api.getEstacionesPorMesa(mesa.id), api.getPolinesPorMesa(mesa.id)]);
    estacionesSel.push(...estaciones);
    polinesSel.push(...polines);
    hechas += 1;
    reportar(onProgreso, 'mesas', hechas, mesasSel.length);
  }

  const resumen = await escribirYaplicar(db, faena, areasSel, correasSel, mesasSel, estacionesSel, polinesSel);
  await guardarMeta(db, META_ALCANCE, 'MESAS');
  return resumen;
}

/**
 * Escribe los seis niveles en staging y los aplica al catálogo operativo en una sola transacción
 * (reemplazo total). Compartido por la descarga completa y la descarga de mesas elegidas.
 */
async function escribirYaplicar(
  db: SqlDriver,
  faena: FaenaDto,
  areas: readonly AreaDto[],
  correas: readonly CorreaDto[],
  mesas: readonly MesaDto[],
  estaciones: readonly EstacionDto[],
  polines: readonly PolinDto[],
): Promise<ResumenCatalogo> {
  await limpiarStaging(db);
  const faenaId = faena.id;

  await insertar(db, [faena], 'INSERT INTO stg_faena (id, nombre, cliente_mandante) VALUES (?, ?, ?);', f => [
    f.id,
    f.nombre ?? null,
    f.clienteMandante?.razonSocial ?? null,
  ]);
  await insertar(db, areas, 'INSERT INTO stg_area (id, nombre, faena_id) VALUES (?, ?, ?);', a => [a.id, a.nombre ?? null, faenaId]);
  await insertar(db, correas, 'INSERT INTO stg_correa (id, tag_id, descripcion, area_id, faena_id) VALUES (?, ?, ?, ?, ?);', c => [
    c.id,
    c.tagId ?? null,
    c.descripcion ?? null,
    c.areaFaena?.area?.id ?? null,
    faenaId,
  ]);
  await insertar(db, mesas, 'INSERT INTO stg_mesa (id, identificador, descripcion, tipo, correa_id) VALUES (?, ?, ?, ?, ?);', m => [
    m.id,
    m.identificador ?? null,
    m.descripcion ?? null,
    m.tipo ?? null,
    m.correaTransportadora?.id ?? null,
  ]);
  await insertar(
    db,
    estaciones,
    'INSERT INTO stg_estacion (id, identificador, descripcion, tipo_estacion, cantidad_polines, estado, mesa_id) VALUES (?, ?, ?, ?, ?, ?, ?);',
    e => [
      e.id,
      e.identificador ?? null,
      e.descripcion ?? null,
      e.tipoEstacion ?? null,
      e.cantidadPolines ?? null,
      e.estado ?? null,
      e.mesaTrabajo?.id ?? null,
    ],
  );
  await insertar(
    db,
    polines,
    'INSERT INTO stg_polin (id, identificador, descripcion, posicion_polin, tipo_polin, estado, codigo_sap, estacion_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
    p => [
      p.id,
      p.identificador ?? null,
      p.descripcion ?? null,
      p.posicionPolin ?? null,
      p.tipoPolin ?? null,
      p.estado ?? null,
      p.codigoSap ?? null,
      p.estacion?.id ?? null,
    ],
  );

  const polinesIncompletos = contarPolinesIncompletos(estaciones, polines);
  const actualizadoEn = new Date().toISOString();
  await aplicarStaging(db, faena.id, faena.nombre ?? '', actualizadoEn);
  await limpiarStaging(db);

  return {
    faenaId: faena.id,
    faenaNombre: faena.nombre ?? null,
    totales: {
      areas: areas.length,
      correas: correas.length,
      mesas: mesas.length,
      estaciones: estaciones.length,
      polines: polines.length,
    },
    polinesIncompletos,
    actualizadoEn,
  };
}

/** Lee el estado del catálogo guardado, o null si todavía no se descargó ninguna faena. */
export async function leerEstadoCatalogo(db: SqlDriver): Promise<EstadoCatalogo | null> {
  const faenaId = await leerMeta(db, META_FAENA_ID);
  const actualizadoEn = await leerMeta(db, META_ACTUALIZADO);
  if (!faenaId || !actualizadoEn) {
    return null;
  }
  return {
    faenaId: Number(faenaId),
    faenaNombre: (await leerMeta(db, META_FAENA_NOMBRE)) || null,
    actualizadoEn,
    totales: await contarTotales(db),
  };
}

/**
 * Re-descarga el catálogo ya preparado para refrescar los estados, respetando el alcance de la
 * última preparación: si fue por mesas, vuelve a bajar solo esas (liviano); si fue la faena
 * completa (o no hay marca de alcance), usa la descarga por nivel. Reemplaza el catálogo local.
 */
export async function actualizarCatalogo(
  db: SqlDriver,
  api: CatalogoApi,
  onProgreso?: (progreso: ProgresoCatalogo) => void,
): Promise<ResumenCatalogo> {
  const faenaId = await leerMeta(db, META_FAENA_ID);
  if (!faenaId) {
    throw new Error('No hay catálogo preparado para actualizar.');
  }
  const id = Number(faenaId);
  if ((await leerMeta(db, META_ALCANCE)) === 'MESAS') {
    const mesaIds = await idsDeMesasLocales(db);
    if (mesaIds.length === 0) {
      throw new Error('No hay mesas preparadas para actualizar.');
    }
    return descargarPorMesas(db, api, id, mesaIds, onProgreso);
  }
  return descargarCatalogo(db, api, id, onProgreso);
}

async function idsDeMesasLocales(db: SqlDriver): Promise<number[]> {
  const filas = await db.query<{ id: number }>('SELECT id FROM mesa;');
  return filas.map(fila => fila.id);
}

async function aplicarStaging(db: SqlDriver, faenaId: number, faenaNombre: string, actualizadoEn: string): Promise<void> {
  await db.transaction(async tx => {
    for (const tabla of TABLAS) {
      await tx.execute(`DELETE FROM ${tabla};`);
      await tx.execute(`INSERT INTO ${tabla} SELECT * FROM stg_${tabla};`);
    }
    await guardarMeta(tx, META_FAENA_ID, String(faenaId));
    await guardarMeta(tx, META_FAENA_NOMBRE, faenaNombre);
    await guardarMeta(tx, META_ACTUALIZADO, actualizadoEn);
  });
}

async function limpiarStaging(db: SqlDriver): Promise<void> {
  await db.transaction(async tx => {
    for (const tabla of TABLAS) {
      await tx.execute(`DELETE FROM stg_${tabla};`);
    }
  });
}

async function insertar<T>(db: SqlDriver, filas: readonly T[], sql: string, params: (fila: T) => SqlValor[]): Promise<void> {
  if (filas.length === 0) {
    return;
  }
  await db.transaction(async tx => {
    for (const fila of filas) {
      await tx.run(sql, params(fila));
    }
  });
}

function contarPolinesIncompletos(estaciones: readonly EstacionDto[], polines: readonly PolinDto[]): number {
  const porEstacion = new Map<number, number>();
  for (const polin of polines) {
    const id = polin.estacion?.id;
    if (id != null) {
      porEstacion.set(id, (porEstacion.get(id) ?? 0) + 1);
    }
  }
  return estaciones.filter(est => est.cantidadPolines != null && est.cantidadPolines !== (porEstacion.get(est.id) ?? 0)).length;
}

async function contarTotales(db: SqlDriver): Promise<TotalesCatalogo> {
  const contar = async (tabla: string): Promise<number> => {
    const [fila] = await db.query<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla};`);
    return fila?.n ?? 0;
  };
  return {
    areas: await contar('area'),
    correas: await contar('correa'),
    mesas: await contar('mesa'),
    estaciones: await contar('estacion'),
    polines: await contar('polin'),
  };
}

async function guardarMeta(db: SqlDriver, clave: string, valor: string): Promise<void> {
  await db.run('INSERT INTO app_meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor;', [
    clave,
    valor,
  ]);
}

async function leerMeta(db: SqlDriver, clave: string): Promise<string | null> {
  const [fila] = await db.query<{ valor: string }>('SELECT valor FROM app_meta WHERE clave = ?;', [clave]);
  return fila?.valor ?? null;
}

function conjuntoDeIds(filas: readonly { id: number }[]): Set<number> {
  return new Set(filas.map(fila => fila.id));
}

function reportar(cb: ((progreso: ProgresoCatalogo) => void) | undefined, nivel: NivelCatalogo, hechos: number, total: number): void {
  cb?.({ nivel, hechos, total });
}
