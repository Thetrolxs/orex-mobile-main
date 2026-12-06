import { InjectionToken } from '@angular/core';

import { environment } from '../../../environments/environment';

/** Ambientes de build. TEST apunta al backend local de pruebas y PROD a producción (ADR-13). */
export type Ambiente = 'DEV' | 'TEST' | 'PROD';

/** Parámetros no secretos por ambiente. Nunca se agregan credenciales ni claves aquí. */
export interface AppConfig {
  readonly ambiente: Ambiente;
  readonly apiUrl: string;
  readonly escrituraRemotaHabilitada: boolean;
  /** Envía clientOperationId en las creaciones. Se activa cuando el backend declare el campo (D3). */
  readonly enviarClientOperationId: boolean;
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  providedIn: 'root',
  factory: () => environment,
});
