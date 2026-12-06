import { Injectable, inject } from '@angular/core';

import { NetworkService } from '../../core/native/network/network.service';

/** Estado de conexión para la vista de Home. La página no accede al dispositivo directamente. */
@Injectable({ providedIn: 'root' })
export class ConexionService {
  private readonly network = inject(NetworkService);

  /** Señal de solo lectura, true cuando hay conexión. */
  readonly enLinea = this.network.isOnline;
}
