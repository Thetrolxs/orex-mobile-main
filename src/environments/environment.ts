import type { AppConfig } from '../app/core/config/app-config';

/** PROD. Build publicado en Google Play contra el backend de producción. */
export const environment: AppConfig = {
  ambiente: 'PROD',
  apiUrl: 'https://orex.cl/api',
  enviarClientOperationId: true,
  escrituraRemotaHabilitada: true,
};
