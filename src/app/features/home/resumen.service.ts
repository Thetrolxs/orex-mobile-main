import { Injectable, inject, signal } from '@angular/core';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { CatalogoRepository } from '../../core/repositories/catalogo/catalogo.repository';
import { ResumenFaena } from '../../core/repositories/catalogo/catalogo.model';
import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { TipoElemento } from '../../shared/ui/elemento';

/** Carga el resumen de la faena descargada para el mapa de calor del Home. */
@Injectable({ providedIn: 'root' })
export class ResumenService {
  private readonly consulta = inject(CatalogoConsultaRepository);
  private readonly descarga = inject(CatalogoRepository);
  private readonly cambios = inject(CambiosLocalesService);

  /** Sube cuando cambia algo local que el resumen muestra (registro guardado o catálogo descargado). */
  readonly revision = this.cambios.revision;

  /** Qué cuenta el resumen: polines o estaciones. Se conserva mientras la app está abierta. */
  readonly tipo = signal<TipoElemento>('POLIN');
  readonly resumen = signal<ResumenFaena | null>(null);
  readonly cargando = signal(false);
  readonly actualizando = signal(false);
  readonly error = signal<string | null>(null);

  private refrescando = false;
  private refrescoPendiente = false;

  async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.resumen.set(await this.consulta.resumenFaena(this.tipo()));
    } finally {
      this.cargando.set(false);
    }
  }

  /**
   * Vuelve a leer el resumen sin mostrar el indicador de carga, para repintar al volver a la pantalla
   * sin que el contenido desaparezca un instante. Si no hay nada cargado todavía, hace la carga normal.
   */
  async refrescar(): Promise<void> {
    if (this.cargando()) {
      return;
    }
    if (this.resumen() === null) {
      await this.cargar();
      return;
    }
    if (this.refrescando) {
      this.refrescoPendiente = true;
      return;
    }
    this.refrescando = true;
    try {
      do {
        this.refrescoPendiente = false;
        this.resumen.set(await this.consulta.resumenFaena(this.tipo()));
      } while (this.refrescoPendiente);
    } finally {
      this.refrescando = false;
      this.refrescoPendiente = false;
    }
  }

  /** Cambia entre polines y estaciones y vuelve a leer el resumen, sin indicador de carga. */
  async cambiarTipo(tipo: TipoElemento): Promise<void> {
    if (this.tipo() === tipo) {
      return;
    }
    this.tipo.set(tipo);
    await this.refrescar();
  }

  /**
   * Re-descarga los estados de lo que ya está preparado (mismo alcance) y repinta el mapa.
   * Requiere conexión; si falla, conserva el catálogo anterior y deja un mensaje de error.
   */
  async actualizar(): Promise<void> {
    if (this.actualizando()) {
      return;
    }
    this.actualizando.set(true);
    this.error.set(null);
    try {
      await this.descarga.actualizar();
      await this.cargar();
    } catch {
      this.error.set('No se pudieron actualizar los estados. Se conservó el catálogo anterior.');
    } finally {
      this.actualizando.set(false);
    }
  }
}
