import { registerLocaleData } from '@angular/common';
import localeEsCl from '@angular/common/locales/es-CL';
import { APP_INITIALIZER, ApplicationConfig, LOCALE_ID, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { DatabaseService } from './core/db/database.service';

// Fechas y números con el formato de Chile en toda la app (DatePipe y afines).
registerLocaleData(localeEsCl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideIonicAngular(),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-CL' },
    {
      // Abre SQLite y aplica migraciones antes de mostrar la app. Un fallo no bloquea el arranque:
      // queda registrado y los repositorios lo informan al usarse.
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: () => {
        const database = inject(DatabaseService);
        return () => database.init().catch(error => console.error('No se pudo abrir la base local', error));
      },
    },
  ],
};
