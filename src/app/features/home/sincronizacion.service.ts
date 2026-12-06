import { Injectable, inject } from '@angular/core';

import { SyncService } from '../../core/sync/sync.service';

/** Estado de sincronización para la vista de Home. La página no accede al motor directamente. */
@Injectable({ providedIn: 'root' })
export class SincronizacionService {
  private readonly sync = inject(SyncService);

  readonly pendientes = this.sync.pendientes;
  readonly sincronizando = this.sync.sincronizando;
  readonly pausadoPorSesion = this.sync.pausadoPorSesion;

  refrescar(): Promise<void> {
    return this.sync.refrescarPendientes();
  }

  sincronizar(): Promise<void> {
    return this.sync.sincronizar();
  }
}
