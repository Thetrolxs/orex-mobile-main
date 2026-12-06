import { Injectable, inject, signal } from '@angular/core';

import { CatalogoRepository } from '../../core/repositories/catalogo/catalogo.repository';
import {
  CorreaConMesas,
  EstadoCatalogo,
  NivelCatalogo,
  OpcionFaena,
  ProgresoCatalogo,
  ResumenCatalogo,
} from '../../core/repositories/catalogo/catalogo.model';

export type { CorreaConMesas, MesaOpcion } from '../../core/repositories/catalogo/catalogo.model';

const NIVELES: readonly NivelCatalogo[] = ['faena', 'areas', 'correas', 'mesas', 'estaciones', 'polines'];

/** Estado de la pantalla Preparar terreno. La página solo lee estas señales y llama a los métodos. */
@Injectable({ providedIn: 'root' })
export class PrepararTerrenoService {
  private readonly catalogo = inject(CatalogoRepository);

  readonly faenas = signal<OpcionFaena[]>([]);
  readonly estado = signal<EstadoCatalogo | null>(null);
  readonly cargando = signal(false);
  readonly descargando = signal(false);
  readonly progreso = signal(0);
  readonly resultado = signal<ResumenCatalogo | null>(null);
  readonly error = signal<string | null>(null);
  readonly mesasPorCorrea = signal<CorreaConMesas[]>([]);
  readonly cargandoMesas = signal(false);

  /** Carga las faenas disponibles y el estado del catálogo guardado. */
  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const [faenas, estado] = await Promise.all([this.catalogo.listarFaenas(), this.catalogo.estado()]);
      this.faenas.set(faenas);
      this.estado.set(estado);
    } catch {
      this.error.set('No se pudieron cargar las faenas. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      this.cargando.set(false);
    }
  }

  /** Carga las mesas de la faena (agrupadas por correa) para el multi-select. */
  async cargarMesas(faenaId: number): Promise<void> {
    this.cargandoMesas.set(true);
    this.error.set(null);
    this.mesasPorCorrea.set([]);
    try {
      this.mesasPorCorrea.set(await this.catalogo.listarMesasDeFaena(faenaId));
    } catch {
      this.error.set('No se pudieron cargar las mesas. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      this.cargandoMesas.set(false);
    }
  }

  /**
   * Descarga el catálogo y reemplaza el local. `todas` usa la descarga completa por nivel;
   * un subconjunto baja solo esas mesas (estaciones y polines por mesa). No cambia nada si falla.
   */
  async descargar(faenaId: number, mesaIds: readonly number[], todas: boolean): Promise<void> {
    this.descargando.set(true);
    this.progreso.set(0);
    this.resultado.set(null);
    this.error.set(null);
    try {
      const resumen = todas
        ? await this.catalogo.descargarFaena(faenaId, progreso => this.progreso.set(porcentaje(progreso)))
        : await this.catalogo.descargarMesas(faenaId, mesaIds, progreso => this.progreso.set(porcentajeMesas(progreso)));
      this.progreso.set(100);
      this.resultado.set(resumen);
      this.estado.set({
        faenaId: resumen.faenaId,
        faenaNombre: resumen.faenaNombre,
        actualizadoEn: resumen.actualizadoEn,
        totales: resumen.totales,
      });
    } catch {
      this.error.set('La descarga no se completó. Se conservó el catálogo anterior.');
    } finally {
      this.descargando.set(false);
    }
  }
}

/** Avance global 0 a 100 repartiendo los seis niveles por igual. */
function porcentaje(progreso: ProgresoCatalogo): number {
  const indice = NIVELES.indexOf(progreso.nivel);
  const fraccion = progreso.total > 0 ? progreso.hechos / progreso.total : 1;
  return Math.round(((indice + fraccion) / NIVELES.length) * 100);
}

/** Avance 0 a 100 para la descarga por mesas, según mesas procesadas. */
function porcentajeMesas(progreso: ProgresoCatalogo): number {
  if (progreso.nivel !== 'mesas') {
    return 0;
  }
  return progreso.total > 0 ? Math.round((progreso.hechos / progreso.total) * 100) : 100;
}
