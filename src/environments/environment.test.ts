import type { AppConfig } from '../app/core/config/app-config';

/**
 * TEST. Build Android de pruebas y UAT contra el backend OREX local (puerto 8090).
 * En el emulador y en la S65 se expone el puerto del PC con `adb reverse tcp:8090 tcp:8090`.
 */
export const environment: AppConfig = {
  ambiente: 'TEST',
  apiUrl: 'http://localhost:8090/api',
  enviarClientOperationId: true,
  escrituraRemotaHabilitada: true,
};
