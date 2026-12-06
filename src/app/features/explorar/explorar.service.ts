import { Injectable, computed, inject, signal } from '@angular/core';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { AreaLocal, CorreaLocal, FaenaLocal, MesaConConteos } from '../../core/repositories/catalogo/catalogo.model';
import { TipoElemento } from '../../shared/ui/elemento';
import { EstadoFiltro } from '../../shared/ui/estado';

/** Totales de la correa abierta, para las cifras que filtran sus mesas. */
export interface TotalesMesas {
  readonly polines: number;
  readonly noOperativo: number;
  readonly observacion: number;
  readonly operativo: number;
}

/**
 * Navegación jerárquica del catálogo local, faena → área → correa → mesa.
 * La página lee las señales y llama a los métodos; el nivel visible se deduce de qué hay seleccionado.
 * Al abrir una correa, sus mesas traen los polines contados por estado y se pueden filtrar.
 */
@Injectable({ providedIn: 'root' })
export class ExplorarService {
  private readonly consulta = inject(CatalogoConsultaRepository);

  readonly cargando = signal(false);
  readonly sinCatalogo = signal(false);
  readonly faena = signal<FaenaLocal | null>(null);
  readonly areas = signal<AreaLocal[]>([]);
  readonly correas = signal<CorreaLocal[]>([]);
  readonly mesas = signal<MesaConConteos[]>([]);
  readonly areaSel = signal<AreaLocal | null>(null);
  readonly correaSel = signal<CorreaLocal | null>(null);
  /** Estado por el que se filtran las mesas de la correa abierta, o null para verlas todas. */
  readonly filtro = signal<EstadoFiltro | null>(null);
  /** Qué se cuenta en las mesas de la correa abierta: polines o estaciones. */
  readonly tipo = signal<TipoElemento>('POLIN');

  readonly totales = computed<TotalesMesas>(() => {
    const totales = { polines: 0, noOperativo: 0, observacion: 0, operativo: 0 };
    for (const mesa of this.mesas()) {
      totales.polines += mesa.polines;
      totales.noOperativo += mesa.noOperativo;
      totales.observacion += mesa.observacion;
      totales.operativo += mesa.operativo;
    }
    return totales;
  });

  /**
   * Mesas a mostrar según el filtro. Sin filtro van todas, en orden de identificador. Con críticos u
   * observación quedan las que tienen polines en ese estado, primero las de más. Con operativos
   * quedan las que no tienen ningún hallazgo.
   */
  readonly mesasVisibles = computed<MesaConConteos[]>(() => {
    const mesas = this.mesas();
    switch (this.filtro()) {
      case 'NO_OPERATIVO':
        return mesas.filter(m => m.noOperativo > 0).sort((a, b) => b.noOperativo - a.noOperativo);
      case 'OBSERVACION':
        return mesas.filter(m => m.observacion > 0).sort((a, b) => b.observacion - a.observacion);
      case 'OPERATIVO':
        return mesas.filter(m => m.noOperativo === 0 && m.observacion === 0);
      default:
        return mesas;
    }
  });

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.sinCatalogo.set(false);
    try {
      const faena = await this.consulta.faena();
      if (!faena) {
        this.sinCatalogo.set(true);
        return;
      }
      this.faena.set(faena);
      this.areas.set(await this.consulta.areas());
      this.volverAAreas();
    } finally {
      this.cargando.set(false);
    }
  }

  async abrirArea(area: AreaLocal): Promise<void> {
    this.areaSel.set(area);
    this.correaSel.set(null);
    this.mesas.set([]);
    this.filtro.set(null);
    this.correas.set(await this.consulta.correasPorArea(area.id));
  }

  async abrirCorrea(correa: CorreaLocal, filtro: EstadoFiltro | null = null, tipo: TipoElemento = this.tipo()): Promise<void> {
    this.correaSel.set(correa);
    this.filtro.set(filtro);
    this.tipo.set(tipo);
    this.mesas.set(await this.consulta.mesasConConteos(correa.id, tipo));
  }

  /** Cambia entre contar polines y contar estaciones en la correa abierta. El filtro se conserva. */
  async cambiarTipo(tipo: TipoElemento): Promise<void> {
    if (this.tipo() === tipo) {
      return;
    }
    this.tipo.set(tipo);
    await this.refrescarMesas();
  }

  /**
   * Abre directo una correa por su id, con un filtro opcional, como cuando se llega desde el Inicio.
   * Deja seleccionada su área para que el botón de volver funcione. Devuelve false si no existe.
   */
  async abrirCorreaPorId(correaId: number, filtro: EstadoFiltro | null = null, tipo: TipoElemento = 'POLIN'): Promise<boolean> {
    const correa = await this.consulta.correa(correaId);
    if (!correa) {
      return false;
    }
    const area = this.areas().find(a => a.id === correa.areaId) ?? null;
    this.areaSel.set(area);
    this.correas.set(area ? await this.consulta.correasPorArea(area.id) : [correa]);
    await this.abrirCorrea(correa, filtro, tipo);
    return true;
  }

  /** Vuelve a contar los polines de la correa abierta, sin cambiar la selección ni el filtro. */
  async refrescarMesas(): Promise<void> {
    const correa = this.correaSel();
    if (!correa) {
      return;
    }
    const tipo = this.tipo();
    const mesas = await this.consulta.mesasConConteos(correa.id, tipo);
    if (this.correaSel()?.id === correa.id && this.tipo() === tipo) {
      this.mesas.set(mesas);
    }
  }

  volverAAreas(): void {
    this.areaSel.set(null);
    this.correaSel.set(null);
    this.correas.set([]);
    this.mesas.set([]);
    this.filtro.set(null);
  }

  volverACorreas(): void {
    this.correaSel.set(null);
    this.mesas.set([]);
    this.filtro.set(null);
  }
}
