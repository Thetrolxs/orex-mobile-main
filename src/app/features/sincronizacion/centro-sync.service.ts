import { Injectable, computed, inject, signal } from '@angular/core';

import { NetworkService } from '../../core/native/network/network.service';
import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { OperacionConRegistro } from '../../core/repositories/sync/cola.model';
import { ColaRepository } from '../../core/repositories/sync/cola.repository';
import { SyncService } from '../../core/sync/sync.service';

/** Estado del centro de sincronización. La página solo lee las señales y llama a los métodos. */
@Injectable({ providedIn: 'root' })
export class CentroSyncService {
  private readonly cola = inject(ColaRepository);
  private readonly sync = inject(SyncService);
  private readonly network = inject(NetworkService);
  private readonly cambios = inject(CambiosLocalesService);

  readonly enLinea = this.network.isOnline;
  readonly pendientes = this.sync.pendientes;
  readonly sincronizando = this.sync.sincronizando;
  readonly pausadoPorSesion = this.sync.pausadoPorSesion;
  /** Sube cuando termina una corrida de sincronización o se guarda un registro. */
  readonly revision = this.cambios.revision;

  readonly operaciones = signal<readonly OperacionConRegistro[]>([]);
  readonly cargando = signal(false);
  readonly rechazadas = computed(() => this.operaciones().filter(op => op.estado === 'FAILED_PERMANENT').length);

  /** Carga inicial, con indicador. */
  async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      await this.refrescar();
    } finally {
      this.cargando.set(false);
    }
  }

  /** Vuelve a leer la cola y el contador de pendientes sin indicador de carga. */
  async refrescar(): Promise<void> {
    this.operaciones.set(await this.cola.recientes());
    await this.sync.refrescarPendientes();
  }

  sincronizar(): Promise<void> {
    return this.sync.sincronizar();
  }
}
