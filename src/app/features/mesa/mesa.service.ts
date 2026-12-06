import { Injectable, inject, signal } from '@angular/core';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { EstacionConPolines, MesaContexto } from '../../core/repositories/catalogo/catalogo.model';
import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { RegistroLocal } from '../../core/repositories/registros/registro.model';
import { RegistroRepository } from '../../core/repositories/registros/registro.repository';

/** Estado del hub de una mesa. La página solo lee las señales y llama a cargar o refrescar. */
@Injectable({ providedIn: 'root' })
export class MesaService {
  private readonly consulta = inject(CatalogoConsultaRepository);
  private readonly registrosRepo = inject(RegistroRepository);
  private readonly cambios = inject(CambiosLocalesService);

  /** Sube cuando cambia algo local que esta pantalla muestra (registro guardado o sincronizado). */
  readonly revision = this.cambios.revision;

  readonly cargando = signal(false);
  readonly contexto = signal<MesaContexto | null>(null);
  readonly estaciones = signal<readonly EstacionConPolines[]>([]);
  readonly registros = signal<readonly RegistroLocal[]>([]);
  readonly noEncontrada = signal(false);

  /** Mesa que muestran las señales. El servicio es único, así que puede no ser la de la página que pregunta. */
  private mesaActual: number | null = null;
  private recargando = false;
  private recargaPendiente = false;

  async cargar(mesaId: number): Promise<void> {
    this.mesaActual = mesaId;
    this.cargando.set(true);
    this.noEncontrada.set(false);
    this.contexto.set(null);
    this.estaciones.set([]);
    this.registros.set([]);
    try {
      const contexto = await this.consulta.mesaContexto(mesaId);
      if (!contexto) {
        this.noEncontrada.set(true);
        return;
      }
      this.contexto.set(contexto);
      this.estaciones.set(await this.consulta.estacionesConPolines(mesaId));
      this.registros.set(await this.registrosRepo.porMesa(mesaId));
    } finally {
      this.cargando.set(false);
    }
  }

  /**
   * Deja al día la mesa indicada. Si es la que ya está en pantalla, vuelve a leer estados y registros
   * sin vaciar la vista ni mostrar el indicador de carga, para no perder el desplazamiento ni la
   * estación abierta. Si es otra, o la anterior no se encontró, hace la carga completa.
   */
  async refrescar(mesaId: number): Promise<void> {
    if (this.mesaActual !== mesaId || this.noEncontrada()) {
      await this.cargar(mesaId);
      return;
    }
    if (this.cargando()) {
      return;
    }
    if (this.recargando) {
      this.recargaPendiente = true;
      return;
    }
    this.recargando = true;
    try {
      do {
        this.recargaPendiente = false;
        const estaciones = await this.consulta.estacionesConPolines(mesaId);
        const registros = await this.registrosRepo.porMesa(mesaId);
        if (this.mesaActual !== mesaId || this.cargando()) {
          return;
        }
        this.estaciones.set(estaciones);
        this.registros.set(registros);
      } while (this.recargaPendiente);
    } finally {
      this.recargando = false;
      this.recargaPendiente = false;
    }
  }
}
