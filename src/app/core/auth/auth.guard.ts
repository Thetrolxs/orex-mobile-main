import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/** Protege las rutas privadas. Sin token válido redirige al login. */
export const authGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (await authService.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

/** Reserva las rutas públicas (login) para invitados. Con sesión activa redirige a Inicio. */
export const guestGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return (await authService.isAuthenticated()) ? router.createUrlTree(['/tabs/inicio']) : true;
};
