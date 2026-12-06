import { Injectable, inject } from '@angular/core';

import { sqlOrdenPosicion } from '../../../shared/mesa/posicion-polin';
import { TipoElemento } from '../../../shared/ui/elemento';
import { DatabaseService } from '../../db/database.service';
import { SqlDriver } from '../../db/sql-driver';
import {
  AreaLocal,
  ConteoEstados,
  CorreaLocal,
  CorreaResumen,
  EstacionConPolines,
  EstacionLocal,
  EstadoPolin,
  FaenaLocal,
  MesaConConteos,
  MesaContexto,
  MesaLocal,
  MesaResumen,
  PolinLocal,
  ResumenFaena,
  TotalesCorrea,
  UbicacionRegistro,
} from './catalogo.model';

/**
 * Consultas de solo lectura sobre el catálogo local. Las usan las features de terreno
 * (escaneo, explorar, hub de mesa) a través de sus servicios.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoConsultaRepository {
  private readonly base = inject(DatabaseService);

  faena(): Promise<FaenaLocal | null> {
    return faenaLocal(this.base.db);
  }

  areas(): Promise<AreaLocal[]> {
    return areasLocal(this.base.db);
  }

  correasPorArea(areaId: number): Promise<CorreaLocal[]> {
    return correasPorArea(this.base.db, areaId);
  }

  mesasPorCorrea(correaId: number): Promise<MesaLocal[]> {
    return mesasPorCorrea(this.base.db, correaId);
  }

  /** Mesas de la correa con sus polines, o sus estaciones, contados por estado efectivo. */
  mesasConConteos(correaId: number, tipo: TipoElemento = 'POLIN'): Promise<MesaConConteos[]> {
    return mesasConConteos(this.base.db, correaId, tipo);
  }

  correa(correaId: number): Promise<CorreaLocal | null> {
    return buscarCorrea(this.base.db, correaId);
  }

  buscarMesa(mesaId: number): Promise<MesaLocal | null> {
    return buscarMesa(this.base.db, mesaId);
  }

  mesaContexto(mesaId: number): Promise<MesaContexto | null> {
    return mesaContexto(this.base.db, mesaId);
  }

  estacionesConPolines(mesaId: number): Promise<EstacionConPolines[]> {
    return estacionesConPolines(this.base.db, mesaId);
  }

  resumenFaena(tipo: TipoElemento = 'POLIN'): Promise<ResumenFaena> {
    return resumenFaena(this.base.db, tipo);
  }

  ubicacionDePolin(polinId: number): Promise<UbicacionRegistro | null> {
    return ubicacionDePolin(this.base.db, polinId);
  }

  ubicacionDeEstacion(estacionId: number): Promise<UbicacionRegistro | null> {
    return ubicacionDeEstacion(this.base.db, estacionId);
  }
}

/**
 * Overlay del mapa de calor. El registro local más reciente que todavía NO está reflejado en el
 * catálogo descargado pinta el estado efectivo, para que el inspector vea su trabajo al instante
 * (su condición es, 1:1, el estado del polín/estación). "No reflejado" = PENDING (no sincronizado)
 * o creado después de la última descarga; así, cuando un registro sincroniza y recién después se
 * descarga el catálogo, no hay parpadeo. El `?` enlaza la fecha de la última descarga (ISO).
 */
const OVERLAY_POLIN =
  'LEFT JOIN (SELECT r.polin_id AS ref_id, r.condicion AS condicion FROM registro r ' +
  'JOIN (SELECT polin_id, MAX(id) AS max_id FROM registro ' +
  "WHERE polin_id IS NOT NULL AND (estado_sync = 'PENDING' OR creado_en > ?) GROUP BY polin_id) u " +
  'ON u.polin_id = r.polin_id AND u.max_id = r.id) ov ON ov.ref_id = p.id';
const EFECTIVO_POLIN = 'COALESCE(ov.condicion, p.estado)';

const OVERLAY_ESTACION =
  'LEFT JOIN (SELECT r.estacion_id AS ref_id, r.condicion AS condicion FROM registro r ' +
  'JOIN (SELECT estacion_id, MAX(id) AS max_id FROM registro ' +
  "WHERE polin_id IS NULL AND estacion_id IS NOT NULL AND (estado_sync = 'PENDING' OR creado_en > ?) GROUP BY estacion_id) u " +
  'ON u.estacion_id = r.estacion_id AND u.max_id = r.id) ov ON ov.ref_id = e.id';
const EFECTIVO_ESTACION = 'COALESCE(ov.condicion, e.estado)';

/**
 * Piezas de SQL para contar por estado efectivo los polines o las estaciones. Las dos variantes parten de
 * `mesa m` y dejan el elemento contado bajo el mismo criterio de overlay que usa el detalle de la mesa.
 */
interface FuenteConteo {
  /** Expresión del estado efectivo del elemento. */
  readonly efectivo: string;
  /** Columna que identifica al elemento, para contarlo. */
  readonly id: string;
  /** Tabla del elemento con su overlay, para los totales de la faena. */
  readonly desdeElemento: string;
  /** Joins desde `mesa m` hasta el elemento, con su overlay. */
  readonly desdeMesa: string;
}

const FUENTES: Record<TipoElemento, FuenteConteo> = {
  POLIN: {
    efectivo: EFECTIVO_POLIN,
    id: 'p.id',
    desdeElemento: `polin p ${OVERLAY_POLIN}`,
    desdeMesa: `LEFT JOIN estacion e ON e.mesa_id = m.id LEFT JOIN polin p ON p.estacion_id = e.id ${OVERLAY_POLIN}`,
  },
  ESTACION: {
    efectivo: EFECTIVO_ESTACION,
    id: 'e.id',
    desdeElemento: `estacion e ${OVERLAY_ESTACION}`,
    desdeMesa: `LEFT JOIN estacion e ON e.mesa_id = m.id ${OVERLAY_ESTACION}`,
  },
};

/** Fecha ISO de la última descarga del catálogo, o cadena vacía si no hay catálogo guardado. */
async function leerActualizadoEn(db: SqlDriver): Promise<string> {
  const [fila] = await db.query<{ valor: string }>("SELECT valor FROM app_meta WHERE clave = 'catalogo.actualizadoEn';");
  return fila?.valor ?? '';
}

export async function faenaLocal(db: SqlDriver): Promise<FaenaLocal | null> {
  const [fila] = await db.query<FaenaLocal>('SELECT id, nombre FROM faena LIMIT 1;');
  return fila ?? null;
}

export async function areasLocal(db: SqlDriver): Promise<AreaLocal[]> {
  return db.query<AreaLocal>('SELECT id, nombre FROM area ORDER BY nombre;');
}

export async function correasPorArea(db: SqlDriver, areaId: number): Promise<CorreaLocal[]> {
  return db.query<CorreaLocal>(
    'SELECT id, tag_id AS tagId, descripcion, area_id AS areaId FROM correa WHERE area_id = ? ORDER BY tag_id;',
    [areaId],
  );
}

export async function mesasPorCorrea(db: SqlDriver, correaId: number): Promise<MesaLocal[]> {
  const mesas = await db.query<MesaLocal>(
    'SELECT id, identificador, descripcion, tipo, correa_id AS correaId FROM mesa WHERE correa_id = ? ORDER BY identificador;',
    [correaId],
  );
  return ordenarPorIdentificador(mesas);
}

export async function buscarCorrea(db: SqlDriver, correaId: number): Promise<CorreaLocal | null> {
  const [fila] = await db.query<CorreaLocal>('SELECT id, tag_id AS tagId, descripcion, area_id AS areaId FROM correa WHERE id = ?;', [
    correaId,
  ]);
  return fila ?? null;
}

/**
 * Mesas de una correa con sus polines, o sus estaciones, contados por estado. El estado es el efectivo
 * (overlay), igual que en el resumen de la faena, para que las cifras de ambas pantallas coincidan.
 * El campo `polines` trae la cantidad de elementos contados, sean polines o estaciones.
 */
export async function mesasConConteos(db: SqlDriver, correaId: number, tipo: TipoElemento = 'POLIN'): Promise<MesaConConteos[]> {
  const desde = await leerActualizadoEn(db);
  const f = FUENTES[tipo];
  const filas = await db.query<MesaConConteos>(
    `SELECT m.id AS id, m.identificador AS identificador, m.descripcion AS descripcion, m.tipo AS tipo, m.correa_id AS correaId,
       COUNT(${f.id}) AS polines,
       SUM(CASE WHEN ${f.efectivo} = 'NO_OPERATIVO' THEN 1 ELSE 0 END) AS noOperativo,
       SUM(CASE WHEN ${f.efectivo} = 'OBSERVACION' THEN 1 ELSE 0 END) AS observacion,
       SUM(CASE WHEN ${f.efectivo} = 'OPERATIVO' THEN 1 ELSE 0 END) AS operativo
     FROM mesa m
       ${f.desdeMesa}
     WHERE m.correa_id = ?
     GROUP BY m.id
     ORDER BY m.identificador;`,
    [desde, correaId],
  );
  return ordenarPorIdentificador(
    filas.map(fila => ({
      ...fila,
      noOperativo: fila.noOperativo ?? 0,
      observacion: fila.observacion ?? 0,
      operativo: fila.operativo ?? 0,
    })),
  );
}

export async function buscarMesa(db: SqlDriver, mesaId: number): Promise<MesaLocal | null> {
  const [fila] = await db.query<MesaLocal>('SELECT id, identificador, descripcion, tipo, correa_id AS correaId FROM mesa WHERE id = ?;', [
    mesaId,
  ]);
  return fila ?? null;
}

export async function mesaContexto(db: SqlDriver, mesaId: number): Promise<MesaContexto | null> {
  const mesa = await buscarMesa(db, mesaId);
  if (!mesa) {
    return null;
  }
  const [correa] = await db.query<CorreaLocal>('SELECT id, tag_id AS tagId, descripcion, area_id AS areaId FROM correa WHERE id = ?;', [
    mesa.correaId,
  ]);
  const [area] = correa ? await db.query<AreaLocal>('SELECT id, nombre FROM area WHERE id = ?;', [correa.areaId]) : [];
  const faena = await faenaLocal(db);
  return { mesa, correa: correa ?? null, area: area ?? null, faena };
}

export async function estacionesPorMesa(db: SqlDriver, mesaId: number, desde: string): Promise<EstacionLocal[]> {
  const estaciones = await db.query<EstacionLocal>(
    'SELECT e.id AS id, e.identificador AS identificador, e.descripcion AS descripcion, e.tipo_estacion AS tipoEstacion, ' +
      `e.cantidad_polines AS cantidadPolines, ${EFECTIVO_ESTACION} AS estado, e.mesa_id AS mesaId ` +
      `FROM estacion e ${OVERLAY_ESTACION} WHERE e.mesa_id = ? ORDER BY e.identificador;`,
    [desde, mesaId],
  );
  return ordenarPorIdentificador(estaciones);
}

export async function polinesPorEstacion(db: SqlDriver, estacionId: number, desde: string): Promise<PolinLocal[]> {
  return db.query<PolinLocal>(
    'SELECT p.id AS id, p.identificador AS identificador, p.descripcion AS descripcion, p.posicion_polin AS posicionPolin, ' +
      `p.tipo_polin AS tipoPolin, ${EFECTIVO_POLIN} AS estado, p.codigo_sap AS codigoSap, p.estacion_id AS estacionId ` +
      `FROM polin p ${OVERLAY_POLIN} WHERE p.estacion_id = ? ORDER BY ${sqlOrdenPosicion('p.posicion_polin')}, p.identificador;`,
    [desde, estacionId],
  );
}

export async function estacionesConPolines(db: SqlDriver, mesaId: number): Promise<EstacionConPolines[]> {
  const desde = await leerActualizadoEn(db);
  const estaciones = await estacionesPorMesa(db, mesaId, desde);
  const conPolines: EstacionConPolines[] = [];
  for (const estacion of estaciones) {
    conPolines.push({ estacion, polines: await polinesPorEstacion(db, estacion.id, desde) });
  }
  return conPolines;
}

/** Ubicación de un polín (mesa, estación y polín) para el snapshot del registro. */
export async function ubicacionDePolin(db: SqlDriver, polinId: number): Promise<UbicacionRegistro | null> {
  const [fila] = await db.query<UbicacionRegistro>(
    'SELECT e.mesa_id AS mesaId, e.id AS estacionId, e.identificador AS estacionIdentificador, p.id AS polinId, p.identificador AS polinIdentificador ' +
      'FROM polin p JOIN estacion e ON p.estacion_id = e.id WHERE p.id = ?;',
    [polinId],
  );
  return fila ?? null;
}

/** Ubicación de una estación (mesa y estación) para el snapshot del registro a nivel estación. */
export async function ubicacionDeEstacion(db: SqlDriver, estacionId: number): Promise<UbicacionRegistro | null> {
  const [fila] = await db.query<{ mesaId: number; estacionId: number; estacionIdentificador: string | null }>(
    'SELECT mesa_id AS mesaId, id AS estacionId, identificador AS estacionIdentificador FROM estacion WHERE id = ?;',
    [estacionId],
  );
  return fila
    ? {
        mesaId: fila.mesaId,
        estacionId: fila.estacionId,
        estacionIdentificador: fila.estacionIdentificador,
        polinId: null,
        polinIdentificador: null,
      }
    : null;
}

interface FilaTotales {
  readonly operativo: number;
  readonly observacion: number;
  readonly noOperativo: number;
  readonly sinEstado: number;
  readonly total: number;
}

interface FilaMesaResumen {
  readonly id: number;
  readonly identificador: string | null;
  readonly correaId: number;
  readonly noOperativo: number;
  readonly observacion: number;
  readonly operativo: number;
  readonly total: number;
}

/**
 * Resumen de la faena descargada para el Inicio. Totales de polines por estado y, por correa, sus
 * totales y cada mesa con su estado agregado y sus conteos. Usa agregados en SQL, no carga los polines.
 * El estado de cada polín es el efectivo (overlay): el registro local reciente aún no reflejado
 * en el catálogo manda sobre el estado descargado.
 */
export async function resumenFaena(db: SqlDriver, tipo: TipoElemento = 'POLIN'): Promise<ResumenFaena> {
  const faena = await faenaLocal(db);
  const desde = await leerActualizadoEn(db);
  const f = FUENTES[tipo];

  const [totalesFila] = await db.query<FilaTotales>(
    `SELECT
       SUM(CASE WHEN ${f.efectivo} = 'OPERATIVO' THEN 1 ELSE 0 END) AS operativo,
       SUM(CASE WHEN ${f.efectivo} = 'OBSERVACION' THEN 1 ELSE 0 END) AS observacion,
       SUM(CASE WHEN ${f.efectivo} = 'NO_OPERATIVO' THEN 1 ELSE 0 END) AS noOperativo,
       SUM(CASE WHEN ${f.efectivo} IS NULL OR ${f.efectivo} NOT IN ('OPERATIVO', 'OBSERVACION', 'NO_OPERATIVO') THEN 1 ELSE 0 END) AS sinEstado,
       COUNT(*) AS total
     FROM ${f.desdeElemento};`,
    [desde],
  );
  const totales: ConteoEstados = {
    operativo: totalesFila?.operativo ?? 0,
    observacion: totalesFila?.observacion ?? 0,
    noOperativo: totalesFila?.noOperativo ?? 0,
    sinEstado: totalesFila?.sinEstado ?? 0,
    total: totalesFila?.total ?? 0,
  };

  const correas = await db.query<CorreaLocal>('SELECT id, tag_id AS tagId, descripcion, area_id AS areaId FROM correa ORDER BY tag_id;');

  const filasMesa = await db.query<FilaMesaResumen>(
    `SELECT m.id AS id, m.identificador AS identificador, m.correa_id AS correaId,
       SUM(CASE WHEN ${f.efectivo} = 'NO_OPERATIVO' THEN 1 ELSE 0 END) AS noOperativo,
       SUM(CASE WHEN ${f.efectivo} = 'OBSERVACION' THEN 1 ELSE 0 END) AS observacion,
       SUM(CASE WHEN ${f.efectivo} = 'OPERATIVO' THEN 1 ELSE 0 END) AS operativo,
       COUNT(${f.id}) AS total
     FROM mesa m
       ${f.desdeMesa}
     GROUP BY m.id;`,
    [desde],
  );

  const porCorrea = new Map<number, MesaResumen[]>();
  const polinesPorCorrea = new Map<number, number>();
  for (const fila of filasMesa) {
    const mesa: MesaResumen = {
      id: fila.id,
      identificador: fila.identificador,
      estado: estadoAgregado(fila),
      noOperativo: fila.noOperativo ?? 0,
      observacion: fila.observacion ?? 0,
      operativo: fila.operativo ?? 0,
    };
    const lista = porCorrea.get(fila.correaId) ?? [];
    lista.push(mesa);
    porCorrea.set(fila.correaId, lista);
    polinesPorCorrea.set(fila.correaId, (polinesPorCorrea.get(fila.correaId) ?? 0) + (fila.total ?? 0));
  }

  const correasResumen: CorreaResumen[] = correas
    .map(correa => {
      const mesas = ordenarPorIdentificador(porCorrea.get(correa.id) ?? []);
      return { correa, mesas, totales: totalesDeCorrea(mesas, polinesPorCorrea.get(correa.id) ?? 0) };
    })
    .filter(entrada => entrada.mesas.length > 0);

  return { faena, totales, correas: correasResumen };
}

function totalesDeCorrea(mesas: readonly MesaResumen[], polines: number): TotalesCorrea {
  let noOperativo = 0;
  let observacion = 0;
  let operativo = 0;
  let mesasConCriticos = 0;
  let mesasConObservacion = 0;
  for (const mesa of mesas) {
    noOperativo += mesa.noOperativo;
    observacion += mesa.observacion;
    operativo += mesa.operativo;
    mesasConCriticos += mesa.noOperativo > 0 ? 1 : 0;
    mesasConObservacion += mesa.observacion > 0 ? 1 : 0;
  }
  return { polines, noOperativo, observacion, operativo, mesasConCriticos, mesasConObservacion };
}

/** El peor estado de una mesa manda el color: no operativo, luego observación, luego operativo. */
function estadoAgregado(fila: { noOperativo: number; observacion: number; operativo: number }): EstadoPolin {
  if (fila.noOperativo > 0) {
    return 'NO_OPERATIVO';
  }
  if (fila.observacion > 0) {
    return 'OBSERVACION';
  }
  if (fila.operativo > 0) {
    return 'OPERATIVO';
  }
  return 'SIN_ESTADO';
}

/**
 * Orden natural por identificador: M2 va antes que M10. SQLite ordena como texto y dejaría M10 antes que M2,
 * así que el orden final se resuelve aquí.
 */
function ordenarPorIdentificador<T extends { readonly identificador: string | null }>(filas: T[]): T[] {
  return filas.sort((a, b) =>
    (a.identificador ?? '').localeCompare(b.identificador ?? '', undefined, { numeric: true, sensitivity: 'base' }),
  );
}
