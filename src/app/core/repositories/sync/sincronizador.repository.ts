import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import {
  EntradaRegistroDto,
  construirInspeccionDto,
  construirMantenimientoDto,
  construirRevisionDto,
} from '../../api/registros/registro-dto.builder';
import { FotosRegistro, RegistroApi } from '../../api/registros/registro-api.service';
import { APP_CONFIG } from '../../config/app-config';
import { DatabaseService } from '../../db/database.service';
import { FotoStorageService } from '../../native/filesystem/foto-storage.service';
import { RegistroLocal } from '../registros/registro.model';
import { registroPorId } from '../registros/registro.repository';
import { OperacionSync } from './cola.model';

/** Resultado de enviar una operación al servidor. */
export type ResultadoEnvio =
  | { readonly tipo: 'OK'; readonly serverId: number }
  | { readonly tipo: 'SIN_EVIDENCIA'; readonly serverId: number }
  | { readonly tipo: 'ERROR'; readonly status: number; readonly mensaje: string };

/**
 * Envía una operación de la cola: arma el DTO y el multipart desde el registro local y sus fotos,
 * crea en el servidor y verifica que las fotos hayan quedado guardadas (RI-12, ADR-21).
 * Una vez creado el registro no se reintenta el envío, para no duplicar.
 */
@Injectable({ providedIn: 'root' })
export class SincronizadorRepository {
  private readonly base = inject(DatabaseService);
  private readonly api = inject(RegistroApi);
  private readonly fotos = inject(FotoStorageService);
  private readonly config = inject(APP_CONFIG);

  async enviar(op: OperacionSync): Promise<ResultadoEnvio> {
    const registro = await registroPorId(this.base.db, op.registroId);
    if (!registro) {
      return { tipo: 'ERROR', status: 410, mensaje: 'Registro local no encontrado' };
    }

    if (op.entityType === 'REVISION') {
      return this.enviarRevision(registro, op);
    }

    let fotos: FotosRegistro;
    try {
      fotos = await this.leerFotos(registro);
    } catch {
      return { tipo: 'ERROR', status: 500, mensaje: 'No se pudieron leer las fotos locales' };
    }

    const dtoJson = JSON.stringify(this.construirDto(registro, op));

    let serverId: number;
    try {
      serverId =
        op.entityType === 'INSPECCION' ? await this.api.crearInspeccion(dtoJson, fotos) : await this.api.crearMantenimiento(dtoJson, fotos);
    } catch (error) {
      return { tipo: 'ERROR', status: estadoHttp(error), mensaje: mensajeHttp(error) };
    }

    // Ya creado en el servidor: pase lo que pase con la verificación, no se reintenta el envío.
    try {
      const guardadas =
        op.entityType === 'INSPECCION'
          ? await this.api.fotosGuardadasInspeccion(serverId)
          : await this.api.fotosGuardadasMantenimiento(serverId);
      return guardadas ? { tipo: 'OK', serverId } : { tipo: 'SIN_EVIDENCIA', serverId };
    } catch {
      // No se pudo verificar ahora; el registro quedó creado y se da por sincronizado.
      return { tipo: 'OK', serverId };
    }
  }

  /** Una revisión va sin fotos, así que no hay nada que verificar después de crearla. */
  private async enviarRevision(registro: RegistroLocal, op: OperacionSync): Promise<ResultadoEnvio> {
    const dto = construirRevisionDto(
      { tipo: registro.tipo, estacionId: registro.estacionId, polinId: registro.polinId, fechaCreacion: registro.fechaCreacion },
      op.clientOperationId,
    );
    try {
      return { tipo: 'OK', serverId: await this.api.crearRevision(dto) };
    } catch (error) {
      return { tipo: 'ERROR', status: estadoHttp(error), mensaje: mensajeHttp(error) };
    }
  }

  private async leerFotos(registro: RegistroLocal): Promise<FotosRegistro> {
    if (!registro.fotoGeneral || !registro.fotoDetalle) {
      throw new Error('El registro no tiene fotos');
    }
    const [general, detalle] = await Promise.all([this.fotos.leer(registro.fotoGeneral), this.fotos.leer(registro.fotoDetalle)]);
    return { general: aBlob(general), detalle: aBlob(detalle) };
  }

  private construirDto(registro: RegistroLocal, op: OperacionSync): Record<string, unknown> {
    const entrada: EntradaRegistroDto = {
      tipo: registro.tipo,
      estacionId: registro.estacionId,
      polinId: registro.polinId,
      condicion: registro.condicion,
      criticidad: registro.criticidad,
      tipoFalla: registro.tipoFalla,
      tipoServicio: registro.tipoServicio,
      tipoMantenimiento: registro.tipoMantenimiento,
      comentarios: registro.comentarios,
      fechaCreacion: registro.fechaCreacion,
    };
    const opciones = { enviarClientOperationId: this.config.enviarClientOperationId, clientOperationId: op.clientOperationId };
    return op.entityType === 'INSPECCION' ? construirInspeccionDto(entrada, opciones) : construirMantenimientoDto(entrada, opciones);
  }
}

function aBlob(base64: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/jpeg' });
}

function estadoHttp(error: unknown): number {
  return error instanceof HttpErrorResponse ? error.status : 0;
}

function mensajeHttp(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    return error.status === 0 ? 'Sin conexión con el servidor' : `El servidor respondió ${error.status}`;
  }
  return 'Error inesperado al sincronizar';
}
