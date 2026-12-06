import { signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ConexionService } from './conexion.service';
import { HomePage } from './home.page';
import { ResumenService } from './resumen.service';
import { SincronizacionService } from './sincronizacion.service';

// La página se instancia sin renderizar: solo se prueba cuándo pide datos. Los componentes de Ionic
// no se cargan, porque Jest no resuelve sus módulos de Stencil.
jest.mock('@ionic/angular/standalone', () => ({}));
jest.mock('ionicons', () => ({ addIcons: jest.fn() }));
// Los componentes compartidos tampoco se compilan aquí; tienen sus propios specs.
jest.mock('../../shared/ui/conexion-chip/conexion-chip.component', () => ({ ConexionChipComponent: class {} }));
jest.mock('../../shared/ui/kpi-filtros/kpi-filtros.component', () => ({ KpiFiltrosComponent: class {} }));

function preparar() {
  const revision = signal(0);
  const resumen = {
    resumen: signal(null),
    cargando: signal(false),
    actualizando: signal(false),
    error: signal(null),
    tipo: signal<'POLIN' | 'ESTACION'>('POLIN'),
    revision,
    cargar: jest.fn().mockResolvedValue(undefined),
    refrescar: jest.fn().mockResolvedValue(undefined),
    actualizar: jest.fn().mockResolvedValue(undefined),
    cambiarTipo: jest.fn().mockResolvedValue(undefined),
  };
  const sincronizacion = {
    pendientes: signal(0),
    sincronizando: signal(false),
    pausadoPorSesion: signal(false),
    refrescar: jest.fn().mockResolvedValue(undefined),
    sincronizar: jest.fn().mockResolvedValue(undefined),
  };
  const router = { navigate: jest.fn().mockResolvedValue(true) };
  TestBed.configureTestingModule({
    providers: [
      { provide: ResumenService, useValue: resumen },
      { provide: SincronizacionService, useValue: sincronizacion },
      { provide: ConexionService, useValue: { enLinea: signal(true) } },
      { provide: Router, useValue: router },
    ],
  });
  const pagina = TestBed.runInInjectionContext(() => new HomePage());
  void pagina.ngOnInit();
  tick();
  TestBed.flushEffects();
  return { pagina, resumen, sincronizacion, revision, router };
}

describe('HomePage, refresco del resumen', () => {
  it('carga una vez al crearse y no refresca sin cambios', fakeAsync(() => {
    const { resumen } = preparar();

    expect(resumen.cargar).toHaveBeenCalledTimes(1);
    expect(resumen.refrescar).not.toHaveBeenCalled();
  }));

  it('refresca cuando cambian los datos locales, aunque Ionic no avise la vuelta a la pestaña', fakeAsync(() => {
    const { resumen, revision } = preparar();

    revision.set(1);
    TestBed.flushEffects();
    tick();

    expect(resumen.refrescar).toHaveBeenCalledTimes(1);
    expect(resumen.cargar).toHaveBeenCalledTimes(1);
  }));

  it('abre la correa en Explorar llevando el filtro activo', fakeAsync(() => {
    const { pagina, router } = preparar();

    pagina.abrirCorrea(100);
    expect(router.navigate).toHaveBeenLastCalledWith(['/explorar'], { queryParams: { correa: 100 } });

    pagina.filtro.set('NO_OPERATIVO');
    pagina.abrirCorrea(100);
    expect(router.navigate).toHaveBeenLastCalledWith(['/explorar'], { queryParams: { correa: 100, estado: 'NO_OPERATIVO' } });
  }));

  it('con el selector en estaciones, abre la correa llevando también el tipo', fakeAsync(() => {
    const { pagina, resumen, router } = preparar();
    resumen.tipo.set('ESTACION');

    pagina.abrirCorrea(100);

    expect(router.navigate).toHaveBeenLastCalledWith(['/explorar'], { queryParams: { correa: 100, tipo: 'ESTACION' } });
  }));

  it('el selector pide el cambio de tipo al servicio y trata cualquier otro valor como polines', fakeAsync(() => {
    const { pagina, resumen } = preparar();

    pagina.cambiarTipo('ESTACION');
    expect(resumen.cambiarTipo).toHaveBeenLastCalledWith('ESTACION');

    pagina.cambiarTipo(undefined);
    expect(resumen.cambiarTipo).toHaveBeenLastCalledWith('POLIN');
  }));

  it('al cambiar de pestaña refresca el resumen y los pendientes, salvo en la primera entrada', fakeAsync(() => {
    const { pagina, resumen, sincronizacion } = preparar();
    sincronizacion.refrescar.mockClear();

    pagina.ionViewWillEnter();
    expect(resumen.refrescar).not.toHaveBeenCalled();

    pagina.ionViewWillEnter();
    expect(resumen.refrescar).toHaveBeenCalledTimes(1);
    expect(sincronizacion.refrescar).toHaveBeenCalledTimes(1);
  }));
});
