import { Injectable, inject, signal } from '@angular/core';

import { NetworkService } from '../native/network/network.service';
import { CambiosLocalesService } from '../repositories/registros/cambios-locales.service';
import { OperacionSync } from '../repositories/sync/cola.model';
import { ColaRepository } from '../repositories/sync/cola.repository';
import { SincronizadorRepository } from '../repositories/sync/sincronizador.repository';
import { decidirAccion } from './politica';
import { APP_CONFIG } from '../config/app-config';

/**
 * Motor de sincronización (ADR-05). Procesa la cola con exclusión mutua, en orden de captura,
 * reintentos con backoff y pausa ante sesión expirada. Al iniciar recupera las operaciones que
 * quedaron en vuelo. No corre si no hay conexión.
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly cola = inject(ColaRepository);
  private readonly sincronizador = inject(SincronizadorRepository);
  private readonly network = inject(NetworkService);
  private readonly cambios = inject(CambiosLocalesService);

  private readonly config = inject(APP_CONFIG);
  private corriendo = false;
  readonly sincronizando = signal(false);
  readonly pendientes = signal(0);
  readonly pausadoPorSesion = signal(false);

  async refrescarPendientes(): Promise<void> {
    this.pendientes.set(await this.cola.contarPendientes());
  }

  /** Procesa toda la cola pendiente. Si ya está corriendo o no hay red, no hace nada. */
  async sincronizar(): Promise<void> {
    if (this.corriendo || !this.network.isOnline() || !this.config.escrituraRemotaHabilitada) {
      return;
    }
    this.corriendo = true;
    this.sincronizando.set(true);
    this.pausadoPorSesion.set(false);
    let procesadas = 0;
    try {
      await this.cola.recuperarEnVuelo();
      const operaciones = await this.cola.pendientes();
      for (const op of operaciones) {
        if (!this.network.isOnline()) {
          break;
        }
        procesadas++;
        const pausar = await this.procesar(op);
        if (pausar) {
          this.pausadoPorSesion.set(true);
          break;
        }
      }
    } finally {
      await this.refrescarPendientes();
      this.sincronizando.set(false);
      this.corriendo = false;
      // Un solo aviso por corrida: el estado de sincronización de los registros cambió.
      if (procesadas > 0) {
        this.cambios.notificar();
      }
    }
  }

  /** Procesa una operación. Devuelve true si hay que pausar la corrida (sesión expirada). */
  private async procesar(op: OperacionSync): Promise<boolean> {
    await this.cola.marcarEnVuelo(op);
    const resultado = await this.sincronizador.enviar(op);
    const accion = decidirAccion(resultado, op.intentos);
    switch (accion.tipo) {
      case 'SINCRONIZADA':
        await this.cola.marcarSincronizada(op, accion.serverId);
        return false;
      case 'PERMANENTE':
        await this.cola.marcarFallidaPermanente(op, accion.error);
        return false;
      case 'REINTENTO':
        await this.cola.reintentarMasTarde(op, accion.proximoIntento, accion.error);
        return false;
      case 'PAUSA':
        await this.cola.reponer(op, accion.error);
        return true;
    }
  }
}
