import { Injectable, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { LifecycleService } from '../native/lifecycle/lifecycle.service';
import { NetworkService } from '../native/network/network.service';
import { SyncService } from './sync.service';

/**
 * Dispara la sincronización ante los eventos de foreground (ADR-09): conexión recuperada,
 * app reanudada y arranque con conexión. Se instancia al iniciar la app.
 */
@Injectable({ providedIn: 'root' })
export class SyncCoordinador {
  private readonly network = inject(NetworkService);
  private readonly lifecycle = inject(LifecycleService);
  private readonly sync = inject(SyncService);

  constructor() {
    // Cada vez que hay conexión (incluido el arranque con red) se intenta sincronizar.
    // La llamada se difiere fuera del effect para no escribir señales dentro de él (NG0600).
    effect(() => {
      const enLinea = this.network.isOnline();
      if (enLinea) {
        setTimeout(() => void this.sync.sincronizar());
      }
    });
    // Al volver la app a primer plano.
    this.lifecycle.reanudado$.pipe(takeUntilDestroyed()).subscribe(() => void this.sync.sincronizar());
  }

  /** Se llama al iniciar la app para dejar el contador de pendientes al día. */
  iniciar(): void {
    void this.sync.refrescarPendientes();
  }
}
