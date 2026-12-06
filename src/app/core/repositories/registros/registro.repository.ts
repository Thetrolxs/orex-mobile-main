import { Injectable, inject } from '@angular/core';

import { DatabaseService } from '../../db/database.service';
import { SqlDriver } from '../../db/sql-driver';
import { eliminarOperacionPendiente, insertarOperacionCreate } from '../sync/cola.repository';
import { NuevaRevision, NuevoRegistro, RegistroLocal } from './registro.model';

/**
 * Registros de terreno en la base local. Guarda inspecciones, mantenimientos y revisiones capturados offline
 * en estado PENDING; el motor de sincronización (fase 3) los procesa después.
 * Solo las features acceden a este repositorio a través de sus servicios.
 */
@Injectable({ providedIn: 'root' })
export class RegistroRepository {
  private readonly base = inject(DatabaseService);

  guardar(nuevo: NuevoRegistro): Promise<number> {
    return guardarRegistro(this.base.db, nuevo);
  }

  /** Guarda una revisión rápida. Su envío queda retenido `ventanaMs`, para poder deshacerla. */
  guardarRevision(nueva: NuevaRevision, ventanaMs: number): Promise<number> {
    return guardarRevision(this.base.db, nueva, ventanaMs);
  }

  /** Guarda varias revisiones juntas, todas o ninguna. Devuelve sus ids locales en el mismo orden. */
  guardarRevisiones(nuevas: readonly NuevaRevision[], ventanaMs: number): Promise<number[]> {
    return guardarRevisiones(this.base.db, nuevas, ventanaMs);
  }

  /** Deshace una revisión que todavía no se envió. Devuelve false si ya no se puede. */
  deshacerRevision(registroId: number): Promise<boolean> {
    return deshacerRevision(this.base.db, registroId);
  }

  /** Deshace varias revisiones. Devuelve cuántas se pudieron deshacer. */
  deshacerRevisiones(registroIds: readonly number[]): Promise<number> {
    return deshacerRevisiones(this.base.db, registroIds);
  }

  porMesa(mesaId: number): Promise<RegistroLocal[]> {
    return registrosPorMesa(this.base.db, mesaId);
  }

  porId(id: number): Promise<RegistroLocal | null> {
    return registroPorId(this.base.db, id);
  }

  contarPendientes(): Promise<number> {
    return contarPendientes(this.base.db);
  }
}

const COLUMNAS_INSERT =
  'clase, tipo, mesa_id, estacion_id, polin_id, estacion_identificador, polin_identificador, condicion, criticidad, ' +
  'tipo_falla, tipo_servicio, tipo_mantenimiento, comentarios, foto_general, foto_detalle, fecha_creacion, estado_sync, creado_en';

const SELECT_REGISTRO =
  'SELECT id, clase, tipo, mesa_id AS mesaId, estacion_id AS estacionId, polin_id AS polinId, ' +
  'estacion_identificador AS estacionIdentificador, polin_identificador AS polinIdentificador, condicion, criticidad, ' +
  'tipo_falla AS tipoFalla, tipo_servicio AS tipoServicio, tipo_mantenimiento AS tipoMantenimiento, comentarios, ' +
  'foto_general AS fotoGeneral, foto_detalle AS fotoDetalle, fecha_creacion AS fechaCreacion, estado_sync AS estadoSync, creado_en AS creadoEn ' +
  'FROM registro';

/**
 * Guarda un registro nuevo en estado PENDING y encola su operación CREATE en la misma transacción,
 * así el registro y su pendiente de sincronización nunca quedan desalineados (ADR-05).
 * Devuelve el id local del registro.
 */
export async function guardarRegistro(db: SqlDriver, nuevo: NuevoRegistro, noAntesDe: string | null = null): Promise<number> {
  const creadoEn = new Date().toISOString();
  const clientOperationId = crypto.randomUUID();
  return db.transaction(async tx => {
    const resultado = await tx.run(`INSERT INTO registro (${COLUMNAS_INSERT}) VALUES (${'?, '.repeat(17)}?);`, [
      nuevo.clase,
      nuevo.tipo,
      nuevo.mesaId,
      nuevo.estacionId,
      nuevo.polinId,
      nuevo.estacionIdentificador,
      nuevo.polinIdentificador,
      nuevo.condicion,
      nuevo.criticidad,
      nuevo.tipoFalla,
      nuevo.tipoServicio,
      nuevo.tipoMantenimiento,
      nuevo.comentarios,
      nuevo.fotoGeneral,
      nuevo.fotoDetalle,
      nuevo.fechaCreacion,
      'PENDING',
      creadoEn,
    ]);
    const registroId = resultado.ultimoId ?? 0;
    await insertarOperacionCreate(tx, registroId, nuevo.clase, clientOperationId, creadoEn, noAntesDe);
    return registroId;
  });
}

/**
 * Guarda una revisión rápida: un registro de clase REVISION en condición OPERATIVO, sin fotos ni campos
 * de formulario, con su operación CREATE en la misma transacción. La operación no se envía hasta que
 * pase la ventana, así la revisión se puede deshacer mientras tanto.
 */
export async function guardarRevision(db: SqlDriver, nueva: NuevaRevision, ventanaMs: number): Promise<number> {
  const noAntesDe = new Date(Date.now() + ventanaMs).toISOString();
  return guardarRegistro(
    db,
    {
      clase: 'REVISION',
      tipo: nueva.tipo,
      mesaId: nueva.mesaId,
      estacionId: nueva.estacionId,
      polinId: nueva.polinId,
      estacionIdentificador: nueva.estacionIdentificador,
      polinIdentificador: nueva.polinIdentificador,
      condicion: 'OPERATIVO',
      criticidad: null,
      tipoFalla: null,
      tipoServicio: null,
      tipoMantenimiento: null,
      comentarios: null,
      fotoGeneral: null,
      fotoDetalle: null,
      fechaCreacion: nueva.fechaCreacion,
    },
    noAntesDe,
  );
}

/**
 * Guarda varias revisiones en una sola transacción, por ejemplo todos los polines de una estación.
 * Si una falla no queda ninguna. Comparten la misma ventana para deshacer.
 */
export async function guardarRevisiones(db: SqlDriver, nuevas: readonly NuevaRevision[], ventanaMs: number): Promise<number[]> {
  return db.transaction(async tx => {
    const ids: number[] = [];
    for (const nueva of nuevas) {
      ids.push(await guardarRevision(tx, nueva, ventanaMs));
    }
    return ids;
  });
}

/** Deshace varias revisiones en una transacción. Devuelve cuántas se deshicieron; las ya enviadas quedan. */
export async function deshacerRevisiones(db: SqlDriver, registroIds: readonly number[]): Promise<number> {
  return db.transaction(async tx => {
    let deshechas = 0;
    for (const id of registroIds) {
      if (await deshacerRevision(tx, id)) {
        deshechas++;
      }
    }
    return deshechas;
  });
}

/**
 * Deshace una revisión: borra su operación y el registro, solo si la operación sigue pendiente y sin
 * intentos de envío. Devuelve false si ya salió hacia el servidor o si el registro no es una revisión.
 */
export async function deshacerRevision(db: SqlDriver, registroId: number): Promise<boolean> {
  return db.transaction(async tx => {
    const [fila] = await tx.query<{ clase: string }>('SELECT clase FROM registro WHERE id = ?;', [registroId]);
    if (fila?.clase !== 'REVISION') {
      return false;
    }
    if (!(await eliminarOperacionPendiente(tx, registroId))) {
      return false;
    }
    await tx.run('DELETE FROM registro WHERE id = ?;', [registroId]);
    return true;
  });
}

/** Registros capturados en una mesa, el más reciente primero. */
export async function registrosPorMesa(db: SqlDriver, mesaId: number): Promise<RegistroLocal[]> {
  return db.query<RegistroLocal>(`${SELECT_REGISTRO} WHERE mesa_id = ? ORDER BY creado_en DESC, id DESC;`, [mesaId]);
}

/** Un registro por su id local, o null si no existe. */
export async function registroPorId(db: SqlDriver, id: number): Promise<RegistroLocal | null> {
  const [fila] = await db.query<RegistroLocal>(`${SELECT_REGISTRO} WHERE id = ?;`, [id]);
  return fila ?? null;
}

/** Cantidad de registros pendientes de sincronizar. */
export async function contarPendientes(db: SqlDriver): Promise<number> {
  const [fila] = await db.query<{ n: number }>("SELECT COUNT(*) AS n FROM registro WHERE estado_sync = 'PENDING';");
  return fila?.n ?? 0;
}
