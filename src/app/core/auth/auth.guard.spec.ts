import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';

import { authGuard, guestGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('authGuard & guestGuard', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  const runAuthGuard = () => TestBed.runInInjectionContext(() => authGuard(route, state));
  const runGuestGuard = () => TestBed.runInInjectionContext(() => guestGuard(route, state));

  function configure(authenticated: boolean): void {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => Promise.resolve(authenticated) },
        },
        {
          provide: Router,
          useValue: {
            createUrlTree: (commands: string[]) => ({ commands }) as unknown as UrlTree,
          },
        },
      ],
    });
  }

  it('guestGuard redirige a /tabs/inicio cuando hay sesión', async () => {
    configure(true);
    const result = await runGuestGuard();
    expect(result).toEqual({ commands: ['/tabs/inicio'] } as unknown as UrlTree);
  });

  it('guestGuard permite el login sin sesión', async () => {
    configure(false);
    const result = await runGuestGuard();
    expect(result).toEqual(true);
  });

  it('authGuard permite el acceso cuando hay sesión activa', async () => {
    configure(true);
    const result = await runAuthGuard();
    expect(result).toEqual(true);
  });

  it('authGuard redirige al login cuando no hay sesión', async () => {
    configure(false);
    const result = await runAuthGuard();
    expect(result).toEqual({ commands: ['/login'] } as unknown as UrlTree);
  });
});

describe('guestGuard', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  const runGuard = () => TestBed.runInInjectionContext(() => guestGuard(route, state));

  function configure(authenticated: boolean): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: () => Promise.resolve(authenticated) } },
        { provide: Router, useValue: { createUrlTree: (commands: string[]) => ({ commands }) as unknown as UrlTree } },
      ],
    });
  }

  it('permite el login cuando no hay sesión', async () => {
    configure(false);
    await expect(runGuard()).resolves.toBe(true);
  });

  it('redirige al home cuando ya hay sesión', async () => {
    configure(true);
    const result = await runGuard();
    expect(result).not.toBe(true);
    expect(result).toEqual({ commands: ['/tabs/inicio'] });
  });
});
