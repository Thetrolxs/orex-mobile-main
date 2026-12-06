import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NetworkService } from '../../core/native/network/network.service';
import { OperacionConRegistro } from '../../core/repositories/sync/cola.model';
import { ColaRepository } from '../../core/repositories/sync/cola.repository';
import { SyncService } from '../../core/sync/sync.service';
import { CentroSyncService } from './centro-sync.service';

function operacion(id: number, estado: OperacionConRegistro['estado']): OperacionConRegistro {
  return {
    id,
    registroId: id,
    estado,
    intentos: 0,
    ultimoError: null,
    actualizadoEn: '2026-11-25T12:00:00.000Z',
    clase: 'INSPECCION',
    mesaId: 500,
    estacionIdentificador: 'E1',
    polinIdentificador: 'P1',
    condicion: 'NO_OPERATIVO',
    fechaCreacion: '2026-11-25T12:00:00.000Z',
  };
}

function preparar() {
  const cola = {
    recientes: jest.fn().mockResolvedValue([operacion(1, 'PENDING'), operacion(2, 'FAILED_PERMANENT'), operacion(3, 'SYNCED')]),
  };
  const sync = {
    pendientes: signal(1),
    sincronizando: signal(false),
    pausadoPorSesion: signal(false),
    refrescarPendientes: jest.fn().mockResolvedValue(undefined),
    sincronizar: jest.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: ColaRepository, useValue: cola },
      { provide: SyncService, useValue: sync },
      { provide: NetworkService, useValue: { isOnline: signal(true) } },
    ],
  });
  return { servicio: TestBed.inject(CentroSyncService), cola, sync };
}

describe('CentroSyncService', () => {
  it('carga la cola, cuenta las rechazadas y deja el contador de pendientes al día', async () => {
    const { servicio, sync } = preparar();

    await servicio.cargar();

    expect(servicio.operaciones()).toHaveLength(3);
    expect(servicio.rechazadas()).toBe(1);
    expect(servicio.cargando()).toBe(false);
    expect(sync.refrescarPendientes).toHaveBeenCalledTimes(1);
  });

  it('refresca sin pasar por el indicador de carga', async () => {
    const { servicio, cola } = preparar();
    await servicio.cargar();
    const estados: boolean[] = [];
    cola.recientes.mockImplementationOnce(async () => {
      estados.push(servicio.cargando());
      return [operacion(1, 'SYNCED')];
    });

    await servicio.refrescar();

    expect(estados).toEqual([false]);
    expect(servicio.rechazadas()).toBe(0);
  });

  it('delega la sincronización en el motor', async () => {
    const { servicio, sync } = preparar();

    await servicio.sincronizar();

    expect(sync.sincronizar).toHaveBeenCalledTimes(1);
  });
});
