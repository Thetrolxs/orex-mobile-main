import type { AppConfig } from '../app/core/config/app-config';

/** DEV. `ng serve` en el navegador. `/api` pasa por proxy.conf.json hacia el backend local. */
export const environment: AppConfig = {
  ambiente: 'DEV',
  apiUrl: '/api',
  enviarClientOperationId: true,
  escrituraRemotaHabilitada: true,
};
