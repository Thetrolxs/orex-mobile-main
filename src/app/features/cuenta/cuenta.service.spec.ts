import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Account, AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { NetworkService } from '../../core/native/network/network.service';
import { SyncService } from '../../core/sync/sync.service';
import { CuentaService } from './cuenta.service';

function preparar(cuenta: Account | null, enLinea = true) {
  const account = signal<Account | null>(cuenta);
  const auth = {
    account,
    fetchAccount: jest.fn().mockImplementation(async () => {
      account.set({ login: 'user', firstName: 'Ana', lastName: 'Rojas', authorities: [] });
    }),
    logout: jest.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: auth },
      { provide: SyncService, useValue: { pendientes: signal(2), refrescarPendientes: jest.fn() } },
      { provide: NetworkService, useValue: { isOnline: signal(enLinea) } },
      {
        provide: APP_CONFIG,
        useValue: { ambiente: 'TEST', apiUrl: '/api', escrituraRemotaHabilitada: true, enviarClientOperationId: true },
      },
    ],
  });
  return { servicio: TestBed.inject(CuentaService), auth };
}

describe('CuentaService', () => {
  it('muestra nombre, usuario e iniciales cuando hay cuenta', () => {
    const { servicio } = preparar({ login: 'arojas', firstName: 'Ana', lastName: 'Rojas', authorities: [] });

    expect(servicio.nombre()).toBe('Ana Rojas');
    expect(servicio.usuario()).toBe('arojas');
    expect(servicio.iniciales()).toBe('AR');
    expect(servicio.ambiente).toBe('TEST');
  });

  it('usa el usuario si el servidor no entrega nombre', () => {
    const { servicio } = preparar({ login: 'user', authorities: [] });

    expect(servicio.nombre()).toBe('user');
    expect(servicio.iniciales()).toBe('US');
  });

  it('sin cuenta muestra un texto genérico y la pide si hay conexión', async () => {
    const { servicio, auth } = preparar(null);
    expect(servicio.nombre()).toBe('Sesión iniciada');
    expect(servicio.iniciales()).toBe('');

    await servicio.cargarCuenta();

    expect(auth.fetchAccount).toHaveBeenCalledTimes(1);
    expect(servicio.nombre()).toBe('Ana Rojas');
  });

  it('no pide la cuenta sin conexión ni si ya la tiene', async () => {
    const sinRed = preparar(null, false);
    await sinRed.servicio.cargarCuenta();
    expect(sinRed.auth.fetchAccount).not.toHaveBeenCalled();
  });

  it('no falla si el servidor no responde', async () => {
    const { servicio, auth } = preparar(null);
    auth.fetchAccount.mockRejectedValue(new Error('sin respuesta'));

    await expect(servicio.cargarCuenta()).resolves.toBeUndefined();
    expect(servicio.nombre()).toBe('Sesión iniciada');
  });
});
