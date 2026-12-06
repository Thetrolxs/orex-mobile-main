import { Injectable, signal } from '@angular/core';

/**
 * Aviso de que cambió algo en la base local que las pantallas muestran: se guardó un registro
 * o la cola de sincronización cambió el estado de alguno. Las pantallas leen `revision` y vuelven
 * a consultar cuando sube; el valor en sí no significa nada.
 */
@Injectable({ providedIn: 'root' })
export class CambiosLocalesService {
  private readonly contador = signal(0);
  readonly revision = this.contador.asReadonly();

  notificar(): void {
    this.contador.update(valor => valor + 1);
  }
}
