import { signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';

import { MesaPage } from './mesa.page';
import { MesaService } from './mesa.service';
import { RevisionService } from './revision.service';

// La página se instancia sin renderizar: solo se prueba cuándo pide datos. Los componentes de Ionic
// no se cargan, porque Jest no resuelve sus módulos de Stencil.
jest.mock('@ionic/angular/standalone', () => ({}));
jest.mock('ionicons', () => ({ addIcons: jest.fn() }));

function preparar() {
  const revision = signal(0);
  const servicio = {
    cargando: signal(false),
    contexto: signal(null),
    estaciones: signal([]),
    noEncontrada: signal(false),
    registros: signal([]),
    revision,
    cargar: jest.fn().mockResolvedValue(undefined),
    refrescar: jest.fn().mockResolvedValue(undefined),
  };
  const revisiones = { revisar: jest.fn().mockResolvedValue(undefined), revisarPolines: jest.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: MesaService, useValue: servicio },
      { provide: RevisionService, useValue: revisiones },
      { provide: Router, useValue: { navigateByUrl: jest.fn() } },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ id: '500' }), queryParamMap: convertToParamMap({}) } },
      },
    ],
  });
  const pagina = TestBed.runInInjectionContext(() => new MesaPage());
  void pagina.ngOnInit();
  tick();
  return { pagina, servicio, revision, revisiones };
}

describe('MesaPage, refresco de estados', () => {
  it('no recarga en la primera entrada, porque ngOnInit ya cargó', fakeAsync(() => {
    const { pagina, servicio } = preparar();

    pagina.ionViewWillEnter();

    expect(servicio.cargar).toHaveBeenCalledWith(500);
    expect(servicio.refrescar).not.toHaveBeenCalled();
  }));

  it('refresca al volver a la mesa, que Ionic reutiliza sin correr ngOnInit de nuevo', fakeAsync(() => {
    const { pagina, servicio } = preparar();
    pagina.ionViewWillEnter();
    pagina.ionViewWillLeave();

    pagina.ionViewWillEnter();

    expect(servicio.cargar).toHaveBeenCalledTimes(1);
    expect(servicio.refrescar).toHaveBeenCalledWith(500);
  }));

  it('refresca cuando hay un cambio local con la mesa a la vista', fakeAsync(() => {
    const { pagina, servicio, revision } = preparar();
    pagina.ionViewWillEnter();
    TestBed.flushEffects();

    revision.set(1);
    TestBed.flushEffects();
    tick();

    expect(servicio.refrescar).toHaveBeenCalledTimes(1);
    expect(servicio.refrescar).toHaveBeenCalledWith(500);
  }));

  it('no refresca por un cambio local si la mesa quedó detrás de otra pantalla', fakeAsync(() => {
    const { pagina, servicio, revision } = preparar();
    pagina.ionViewWillEnter();
    pagina.ionViewWillLeave();
    TestBed.flushEffects();

    revision.set(1);
    TestBed.flushEffects();
    tick();

    expect(servicio.refrescar).not.toHaveBeenCalled();
  }));
});

describe('MesaPage, revisión rápida', () => {
  const estacion = { id: 700, identificador: 'E1', estado: 'OPERATIVO' };
  const polin = { id: 900, identificador: 'P1', estado: 'OPERATIVO' };

  it('registra la revisión del polín en la mesa abierta', fakeAsync(() => {
    const { pagina, revisiones } = preparar();

    void pagina.revisar(estacion, polin);
    tick();

    expect(revisiones.revisar).toHaveBeenCalledWith(500, estacion, polin);
  }));

  it('sin polín registra la revisión de la estación', fakeAsync(() => {
    const { pagina, revisiones } = preparar();

    void pagina.revisar(estacion);
    tick();

    expect(revisiones.revisar).toHaveBeenCalledWith(500, estacion, null);
  }));

  it('no repite el registro si el polín ya fue revisado hoy', fakeAsync(() => {
    const { pagina, servicio, revisiones } = preparar();
    servicio.registros.set([
      { clase: 'REVISION', tipo: 'POLIN', estacionId: 700, polinId: 900, fechaCreacion: new Date().toISOString() },
    ] as never);

    void pagina.revisar(estacion, polin);
    tick();

    expect(pagina.yaRevisado('POLIN', 900)).toBe(true);
    expect(revisiones.revisar).not.toHaveBeenCalled();
  }));
});

describe('MesaPage, revisar todos los polines', () => {
  const estacion = { id: 700, identificador: 'E1', estado: 'OPERATIVO' };
  const p1 = { id: 900, identificador: 'P1', estado: 'OPERATIVO' };
  const p2 = { id: 901, identificador: 'P2', estado: 'OPERATIVO' };

  it('registra todos los polines de la estación', fakeAsync(() => {
    const { pagina, revisiones } = preparar();

    void pagina.revisarTodos(estacion, [p1, p2]);
    tick();

    expect(revisiones.revisarPolines).toHaveBeenCalledWith(500, estacion, [p1, p2]);
  }));

  it('no registra nada si un polín está en observación', fakeAsync(() => {
    const { pagina, revisiones } = preparar();

    void pagina.revisarTodos(estacion, [p1, { ...p2, estado: 'OBSERVACION' }]);
    tick();

    expect(revisiones.revisarPolines).not.toHaveBeenCalled();
  }));

  it('registra solo los que faltan cuando alguno ya fue revisado hoy', fakeAsync(() => {
    const { pagina, servicio, revisiones } = preparar();
    servicio.registros.set([
      { clase: 'REVISION', tipo: 'POLIN', estacionId: 700, polinId: 900, fechaCreacion: new Date().toISOString() },
    ] as never);

    void pagina.revisarTodos(estacion, [p1, p2]);
    tick();

    expect(revisiones.revisarPolines).toHaveBeenCalledWith(500, estacion, [p2]);
  }));
});
