import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';

import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

const API_PREFIX = `${environment.apiUrl}/`;

/** Adjunta el token JWT como cabecera Authorization en cada petición al backend. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_PREFIX) || req.url === `${API_PREFIX}authenticate`) {
    return next(req);
  }

  const authService = inject(AuthService);

  return from(authService.getToken()).pipe(
    switchMap(token => {
      const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
      return next(authorized);
    }),
  );
};
