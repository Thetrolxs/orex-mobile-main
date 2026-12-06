import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { APP_CONFIG } from '../../config/app-config';

/** Fotos ya resueltas como binario para el multipart. */
export interface FotosRegistro {
  readonly general: Blob;
  readonly detalle: Blob;
}

interface RegistroCreadoDto {
  id: number;
}

interface RegistroFotosDto {
  rutaFotoGeneral?: string;
  rutaFotoDetalle?: string;
}

/**
 * Cliente HTTP de creación y verificación de registros. El envío es multipart con tres partes
 * (el DTO como texto JSON, imagenGeneral e imagenDetalle), igual que lo espera web.rest (RI-01).
 */
@Injectable({ providedIn: 'root' })
export class RegistroApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  crearInspeccion(dtoJson: string, fotos: FotosRegistro): Promise<number> {
    return this.crear('inspeccions', 'inspeccionDTO', dtoJson, fotos);
  }

  crearMantenimiento(dtoJson: string, fotos: FotosRegistro): Promise<number> {
    return this.crear('mantenimientos', 'mantenimientoDTO', dtoJson, fotos);
  }

  /** Crea una revisión rápida. Va como JSON simple, sin fotos ni multipart. */
  async crearRevision(dto: Record<string, unknown>): Promise<number> {
    const creado = await firstValueFrom(this.http.post<RegistroCreadoDto>(`${this.apiUrl}/revisions`, dto));
    return creado.id;
  }

  /** Verifica que el servidor haya guardado ambas fotografías tras crear (RI-12, ADR-21). */
  async fotosGuardadasInspeccion(id: number): Promise<boolean> {
    return this.fotosGuardadas('inspeccions', id);
  }

  async fotosGuardadasMantenimiento(id: number): Promise<boolean> {
    return this.fotosGuardadas('mantenimientos', id);
  }

  private async crear(recurso: string, parteDto: string, dtoJson: string, fotos: FotosRegistro): Promise<number> {
    const form = new FormData();
    form.append(parteDto, dtoJson);
    form.append('imagenGeneral', fotos.general, 'general.jpg');
    form.append('imagenDetalle', fotos.detalle, 'detalle.jpg');
    const creado = await firstValueFrom(this.http.post<RegistroCreadoDto>(`${this.apiUrl}/${recurso}`, form));
    return creado.id;
  }

  private async fotosGuardadas(recurso: string, id: number): Promise<boolean> {
    const dto = await firstValueFrom(this.http.get<RegistroFotosDto>(`${this.apiUrl}/${recurso}/${id}`));
    return !!dto.rutaFotoGeneral && !!dto.rutaFotoDetalle;
  }
}
