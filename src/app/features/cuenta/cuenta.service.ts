import { Injectable, computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { NetworkService } from '../../core/native/network/network.service';
import { SyncService } from '../../core/sync/sync.service';

/** Datos de la pestaña Cuenta. La página solo lee las señales y llama a los métodos. */
@Injectable({ providedIn: 'root' })
export class CuentaService {
  private readonly auth = inject(AuthService);
  private readonly sync = inject(SyncService);
  private readonly network = inject(NetworkService);

  readonly ambiente = inject(APP_CONFIG).ambiente;
  readonly pendientes = this.sync.pendientes;

  /** Nombre para mostrar: nombre y apellido si el servidor los entregó, o el usuario. */
  readonly nombre = computed(() => {
    const cuenta = this.auth.account();
    if (!cuenta) {
      return 'Sesión iniciada';
    }
    const completo = [cuenta.firstName, cuenta.lastName].filter(Boolean).join(' ').trim();
    return completo || cuenta.login;
  });

  readonly usuario = computed(() => this.auth.account()?.login ?? null);

  /** Una o dos letras para el avatar. */
  readonly iniciales = computed(() => {
    const cuenta = this.auth.account();
    if (!cuenta) {
      return '';
    }
    const partes = [cuenta.firstName, cuenta.lastName].filter((parte): parte is string => !!parte);
    const letras = partes.length ? partes.map(parte => parte.charAt(0)).join('') : cuenta.login.slice(0, 2);
    return letras.slice(0, 2).toUpperCase();
  });

  /**
   * Trae los datos de la cuenta si hay conexión y todavía no se tienen. Si falla no pasa nada:
   * la pantalla funciona igual sin el nombre.
   */
  async cargarCuenta(): Promise<void> {
    if (this.auth.account() || !this.network.isOnline()) {
      return;
    }
    try {
      await this.auth.fetchAccount();
    } catch {
      // Sin conexión real o sesión expirada: se muestra el texto genérico.
    }
  }

  refrescarPendientes(): Promise<void> {
    return this.sync.refrescarPendientes();
  }

  cerrarSesion(): Promise<void> {
    return this.auth.logout();
  }
}
