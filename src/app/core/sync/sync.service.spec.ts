import { TestBed } from '@angular/core/testing';

import { APP_CONFIG, AppConfig } from '../config/app-config';
import { NetworkService } from '../native/network/network.service';
import { CambiosLocalesService } from '../repositories/registros/cambios-locales.service';
import { OperacionSync } from '../repositories/sync/cola.model';
import { ColaRepository } from '../repositories/sync/cola.repository';
import { ResultadoEnvio, SincronizadorRepository } from '../repositories/sync/sincronizador.repository';
import { SyncService } from './sync.service';

const CONFIG: AppConfig = { ambiente: 'TEST', apiUrl: '/api', escrituraRemotaHabilitada: true, enviarClientOperationId: true };

function operacion(id: number): OperacionSync {
  return {
    id,
    registroId: id,
    entityType: 'INSPECCION',
    operacion: 'CREATE',
    clientOperationId: `op-${id}`,
    serverId: null,
    estado: 'PENDING',
    intentos: 0,
    proximoIntento: null,
    ultimoError: null,
    creadoEn: '2026-11-25T12:00:00.000Z',
    actualizadoEn: '2026-11-25T12:00:00.000Z',
  };
}

function preparar(pendientes: OperacionSync[], resultado: ResultadoEnvio, enLinea = true) {
  const cola = {
    recuperarEnVuelo: jest.fn().mockResolvedValue(undefined),
    pendientes: jest.fn().mockResolvedValue(pendientes),
    contarPendientes: jest.fn().mockResolvedValue(0),
    marcarEnVuelo: jest.fn().mockResolvedValue(undefined),
    marcarSincronizada: jest.fn().mockResolvedValue(undefined),
    marcarFallidaPermanente: jest.fn().mockResolvedValue(undefined),
    reintentarMasTarde: jest.fn().mockResolvedValue(undefined),
    reponer: jest.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: ColaRepository, useValue: cola },
      { provide: SincronizadorRepository, useValue: { enviar: jest.fn().mockResolvedValue(resultado) } },
      { provide: NetworkService, useValue: { isOnline: () => enLinea } },
      { provide: APP_CONFIG, useValue: CONFIG },
    ],
  });
  return { sync: TestBed.inject(SyncService), cambios: TestBed.inject(CambiosLocalesService), cola };
}

describe('SyncService, aviso de cambios locales', () => {
  it('avisa una sola vez al terminar una corrida que procesó operaciones', async () => {
    const { sync, cambios, cola } = preparar([operacion(1), operacion(2)], { tipo: 'OK', serverId: 10 });
    const antes = cambios.revision();

    await sync.sincronizar();

    expect(cola.marcarSincronizada).toHaveBeenCalledTimes(2);
    expect(cambios.revision()).toBe(antes + 1);
  });

  it('avisa también cuando la operación falla, porque el registro cambió de estado', async () => {
    const { sync, cambios } = preparar([operacion(1)], { tipo: 'ERROR', status: 400, mensaje: 'Rechazado' });
    const antes = cambios.revision();

    await sync.sincronizar();

    expect(cambios.revision()).toBe(antes + 1);
  });

  it('no avisa si no había nada que enviar', async () => {
    const { sync, cambios } = preparar([], { tipo: 'OK', serverId: 10 });
    const antes = cambios.revision();

    await sync.sincronizar();

    expect(cambios.revision()).toBe(antes);
  });

  it('no avisa sin conexión', async () => {
    const { sync, cambios, cola } = preparar([operacion(1)], { tipo: 'OK', serverId: 10 }, false);
    const antes = cambios.revision();

    await sync.sincronizar();

    expect(cola.pendientes).not.toHaveBeenCalled();
    expect(cambios.revision()).toBe(antes);
  });
});
