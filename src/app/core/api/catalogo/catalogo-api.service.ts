import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { APP_CONFIG } from '../../config/app-config';
import { AreaDto, CorreaDto, EstacionDto, FaenaDto, MesaDto, PolinDto } from './catalogo.dto';

/** Avance de la descarga de un nivel paginado. */
export type ProgresoPagina = (cargados: number, total: number) => void;

/**
 * Contrato de descarga del catálogo, por nivel. Lo implementa CatalogoApiService y permite
 * probar el repositorio con un doble sin tocar la red. Los niveles grandes se paginan por dentro.
 */
export interface CatalogoApi {
  getFaenas(): Promise<FaenaDto[]>;
  getAreas(): Promise<AreaDto[]>;
  getCorreas(): Promise<CorreaDto[]>;
  getMesas(onProgreso?: ProgresoPagina): Promise<MesaDto[]>;
  getEstaciones(onProgreso?: ProgresoPagina): Promise<EstacionDto[]>;
  getPolines(onProgreso?: ProgresoPagina): Promise<PolinDto[]>;
  getMesasPorCorrea(correaId: number): Promise<MesaDto[]>;
  getEstacionesPorMesa(mesaId: number): Promise<EstacionDto[]>;
  getPolinesPorMesa(mesaId: number): Promise<PolinDto[]>;
}

/** Tamaño de página para los niveles grandes. El backend admite hasta 2000; 1000 acota el peso por respuesta. */
const TAMANO_PAGINA = 1000;

/**
 * Cliente de los endpoints de catálogo del backend OREX. Los niveles chicos (faena, área, correa)
 * se traen en una sola llamada con los endpoints `-no-page`; los grandes (mesa, estación, polín) se
 * paginan con `?page&size` leyendo `X-Total-Count`. Así una faena completa baja en unas pocas decenas
 * de llamadas en vez de una por nodo, con respuestas acotadas y reanudables.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoApiService implements CatalogoApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  getFaenas(): Promise<FaenaDto[]> {
    return firstValueFrom(this.http.get<FaenaDto[]>(`${this.apiUrl}/faenas-no-page`));
  }

  getAreas(): Promise<AreaDto[]> {
    return firstValueFrom(this.http.get<AreaDto[]>(`${this.apiUrl}/areas-no-page`));
  }

  getCorreas(): Promise<CorreaDto[]> {
    return firstValueFrom(this.http.get<CorreaDto[]>(`${this.apiUrl}/correa-transportadoras-no-page`));
  }

  getMesas(onProgreso?: ProgresoPagina): Promise<MesaDto[]> {
    return recolectarPaginado((page, size) => this.pagina<MesaDto>('mesa-trabajos', page, size), onProgreso);
  }

  getEstaciones(onProgreso?: ProgresoPagina): Promise<EstacionDto[]> {
    return recolectarPaginado((page, size) => this.pagina<EstacionDto>('estacions', page, size), onProgreso);
  }

  getPolines(onProgreso?: ProgresoPagina): Promise<PolinDto[]> {
    return recolectarPaginado((page, size) => this.pagina<PolinDto>('polins', page, size), onProgreso);
  }

  getMesasPorCorrea(correaId: number): Promise<MesaDto[]> {
    return firstValueFrom(this.http.get<MesaDto[]>(`${this.apiUrl}/mesa-trabajos-by-correa/${correaId}`));
  }

  getEstacionesPorMesa(mesaId: number): Promise<EstacionDto[]> {
    return firstValueFrom(this.http.get<EstacionDto[]>(`${this.apiUrl}/estacions-by-mesa/${mesaId}`));
  }

  /** Polines de una sola mesa, filtrados en el servidor (`polins-by-filter` con `idMesa`). Una mesa cabe en una página. */
  getPolinesPorMesa(mesaId: number): Promise<PolinDto[]> {
    return recolectarPaginado((page, size) => this.paginaPost<PolinDto>('polins-by-filter', { idMesa: mesaId }, page, size));
  }

  private async pagina<T>(endpoint: string, page: number, size: number): Promise<{ items: T[]; total: number | null }> {
    const respuesta = await firstValueFrom(
      this.http.get<T[]>(`${this.apiUrl}/${endpoint}`, { observe: 'response', params: { page: String(page), size: String(size) } }),
    );
    const items = respuesta.body ?? [];
    const cabecera = respuesta.headers.get('X-Total-Count');
    return { items, total: cabecera === null ? null : Number(cabecera) };
  }

  private async paginaPost<T>(endpoint: string, body: unknown, page: number, size: number): Promise<{ items: T[]; total: number | null }> {
    const respuesta = await firstValueFrom(
      this.http.post<T[]>(`${this.apiUrl}/${endpoint}`, body, {
        observe: 'response',
        params: { page: String(page), size: String(size) },
      }),
    );
    const items = respuesta.body ?? [];
    const cabecera = respuesta.headers.get('X-Total-Count');
    return { items, total: cabecera === null ? null : Number(cabecera) };
  }
}

/**
 * Recorre un endpoint paginado hasta traer todas las filas. Usa el total declarado por el servidor y
 * corta si una página vuelve vacía, para no quedar en bucle si el total viene mal.
 */
export async function recolectarPaginado<T>(
  obtenerPagina: (page: number, size: number) => Promise<{ items: T[]; total: number | null }>,
  onProgreso?: ProgresoPagina,
  size: number = TAMANO_PAGINA,
): Promise<T[]> {
  const items: T[] = [];
  let page = 0;
  let total: number | null = null;

  for (;;) {
    const pagina = await obtenerPagina(page, size);
    total = pagina.total ?? total;
    items.push(...pagina.items);
    onProgreso?.(items.length, total ?? items.length);
    const fin = total !== null ? items.length >= total : pagina.items.length < size;
    if (fin || pagina.items.length === 0) {
      break;
    }
    page += 1;
  }

  return items;
}
