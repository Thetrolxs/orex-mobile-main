import { Injectable, inject } from '@angular/core';

import { DatabaseService } from '../../db/database.service';
import { SqlDriver } from '../../db/sql-driver';
import { EstadoOperacion, OperacionConRegistro, OperacionSync, TipoEntidad } from './cola.model';

const SELECT =
  'SELECT id, registro_id AS registroId, entity_type AS entityType, operacion, client_operation_id AS clientOperationId, ' +
  'server_id AS serverId, estado, intentos, proximo_intento AS proximoIntento, ultimo_error AS ultimoError, ' +
  'creado_en AS creadoEn, actualizado_en AS actualizadoEn FROM sync_operation';

/**
 * Cola de operaciones de sincronización. Guarda el estado de cada CREATE y refleja ese estado en el
 * registro para que la UI lo muestre. Es parte de la capa de repositorios; el motor de core/sync la usa.
 */
@Injectable({ providedIn: 'root' })
export class ColaRepository {
  private readonly base = inject(DatabaseService);

  pendientes(ahora = new Date().toISOString()): Promise<OperacionSync[]> {
    return operacionesPendientes(this.base.db, ahora);
  }

  recuperarEnVuelo(): Promise<void> {
    return recuperarEnVuelo(this.base.db, new Date().toISOString());
  }

  marcarEnVuelo(op: OperacionSync): Promise<void> {
    return marcarEnVuelo(this.base.db, op);
  }

  marcarSincronizada(op: OperacionSync, serverId: number): Promise<void> {
    return marcarSincronizada(this.base.db, op, serverId);
  }

  marcarFallidaPermanente(op: OperacionSync, error: string): Promise<void> {
    return marcarFallidaPermanente(this.base.db, op, error);
  }

  reintentarMasTarde(op: OperacionSync, proximoIntento: string, error: string): Promise<void> {
    return reintentarMasTarde(this.base.db, op, proximoIntento, error);
  }

  reponer(op: OperacionSync, error: string): Promise<void> {
    return reponer(this.base.db, op, error);
  }

  contarPendientes(): Promise<number> {
    return contarPendientes(this.base.db);
  }

  /** Operaciones recientes con su registro: primero lo que falta enviar o fue rechazado. */
  recientes(limite = 50): Promise<OperacionConRegistro[]> {
    return operacionesRecientes(this.base.db, limite);
  }
}

/**
 * Operaciones de la cola unidas a su registro. Van primero las que no están sincronizadas, y dentro
 * de cada grupo las más recientes, con un tope para no cargar todo el historial.
 */
export async function operacionesRecientes(db: SqlDriver, limite: number): Promise<OperacionConRegistro[]> {
  return db.query<OperacionConRegistro>(
    'SELECT o.id AS id, o.registro_id AS registroId, o.estado AS estado, o.intentos AS intentos, o.ultimo_error AS ultimoError, ' +
      'o.actualizado_en AS actualizadoEn, r.clase AS clase, r.mesa_id AS mesaId, r.estacion_identificador AS estacionIdentificador, ' +
      'r.polin_identificador AS polinIdentificador, r.condicion AS condicion, r.fecha_creacion AS fechaCreacion ' +
      'FROM sync_operation o JOIN registro r ON r.id = o.registro_id ' +
      "ORDER BY CASE WHEN o.estado = 'SYNCED' THEN 1 ELSE 0 END, o.id DESC LIMIT ?;",
    [limite],
  );
}

/** Inserta la operación CREATE de un registro. Se llama dentro de la transacción que guarda el registro. */
export async function insertarOperacionCreate(
  db: SqlDriver,
  registroId: number,
  entityType: TipoEntidad,
  clientOperationId: string,
  ahora: string,
  /** Si viene, la operación no se envía antes de ese instante. Deja una ventana para deshacer. */
  noAntesDe: string | null = null,
): Promise<void> {
  await db.run(
    'INSERT INTO sync_operation (registro_id, entity_type, operacion, client_operation_id, server_id, estado, intentos, proximo_intento, ultimo_error, creado_en, actualizado_en) ' +
      "VALUES (?, ?, 'CREATE', ?, NULL, 'PENDING', 0, ?, NULL, ?, ?);",
    [registroId, entityType, clientOperationId, noAntesDe, ahora, ahora],
  );
}

/**
 * Quita la operación de un registro si todavía no empezó a enviarse. Devuelve false si ya está en
 * vuelo, sincronizada o rechazada, o si ya tuvo un intento, porque entonces el servidor puede tenerla.
 */
export async function eliminarOperacionPendiente(db: SqlDriver, registroId: number): Promise<boolean> {
  const resultado = await db.run("DELETE FROM sync_operation WHERE registro_id = ? AND estado = 'PENDING' AND intentos = 0;", [registroId]);
  return resultado.cambios > 0;
}

/** Operaciones listas para enviar: PENDING cuyo backoff ya venció. */
export async function operacionesPendientes(db: SqlDriver, ahora: string): Promise<OperacionSync[]> {
  return db.query<OperacionSync>(`${SELECT} WHERE estado = 'PENDING' AND (proximo_intento IS NULL OR proximo_intento <= ?) ORDER BY id;`, [
    ahora,
  ]);
}

/** Al iniciar, las operaciones que quedaron IN_FLIGHT (app cerrada a mitad de envío) vuelven a PENDING. */
export async function recuperarEnVuelo(db: SqlDriver, ahora: string): Promise<void> {
  const enVuelo = await db.query<{ registroId: number }>(
    "SELECT registro_id AS registroId FROM sync_operation WHERE estado = 'IN_FLIGHT';",
  );
  if (enVuelo.length === 0) {
    return;
  }
  await db.transaction(async tx => {
    await tx.run("UPDATE sync_operation SET estado = 'PENDING', actualizado_en = ? WHERE estado = 'IN_FLIGHT';", [ahora]);
    for (const { registroId } of enVuelo) {
      await tx.run("UPDATE registro SET estado_sync = 'PENDING' WHERE id = ?;", [registroId]);
    }
  });
}

export async function contarPendientes(db: SqlDriver): Promise<number> {
  const [fila] = await db.query<{ n: number }>("SELECT COUNT(*) AS n FROM sync_operation WHERE estado IN ('PENDING', 'IN_FLIGHT');");
  return fila?.n ?? 0;
}

export function marcarEnVuelo(db: SqlDriver, op: OperacionSync): Promise<void> {
  return cambiarEstado(db, op, { estado: 'IN_FLIGHT' });
}

export function marcarSincronizada(db: SqlDriver, op: OperacionSync, serverId: number): Promise<void> {
  return cambiarEstado(db, op, { estado: 'SYNCED', serverId, limpiarError: true });
}

export function marcarFallidaPermanente(db: SqlDriver, op: OperacionSync, error: string): Promise<void> {
  return cambiarEstado(db, op, { estado: 'FAILED_PERMANENT', error });
}

export function reintentarMasTarde(db: SqlDriver, op: OperacionSync, proximoIntento: string, error: string): Promise<void> {
  return cambiarEstado(db, op, { estado: 'PENDING', intentos: op.intentos + 1, proximoIntento, error });
}

/** Devuelve la operación a PENDING sin gastar un intento (p. ej. al pausar por sesión expirada). */
export function reponer(db: SqlDriver, op: OperacionSync, error: string): Promise<void> {
  return cambiarEstado(db, op, { estado: 'PENDING', error });
}

interface CambioEstado {
  readonly estado: EstadoOperacion;
  readonly serverId?: number;
  readonly intentos?: number;
  readonly proximoIntento?: string;
  readonly error?: string;
  readonly limpiarError?: boolean;
}

/** Aplica el cambio de estado a la operación y lo refleja en el registro, en una transacción. */
async function cambiarEstado(db: SqlDriver, op: OperacionSync, cambio: CambioEstado): Promise<void> {
  const ahora = new Date().toISOString();
  await db.transaction(async tx => {
    await tx.run(
      'UPDATE sync_operation SET estado = ?, intentos = ?, server_id = ?, proximo_intento = ?, ultimo_error = ?, actualizado_en = ? WHERE id = ?;',
      [
        cambio.estado,
        cambio.intentos ?? op.intentos,
        cambio.serverId ?? op.serverId,
        cambio.proximoIntento ?? null,
        cambio.limpiarError ? null : (cambio.error ?? op.ultimoError),
        ahora,
        op.id,
      ],
    );
    await tx.run('UPDATE registro SET estado_sync = ? WHERE id = ?;', [cambio.estado, op.registroId]);
  });
}
