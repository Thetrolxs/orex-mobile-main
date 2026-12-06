import { ComponentFixture, TestBed } from '@angular/core/testing';

import { KpiFiltrosComponent } from './kpi-filtros.component';

function crear(): { fixture: ComponentFixture<KpiFiltrosComponent>; botones: HTMLButtonElement[] } {
  const fixture = TestBed.createComponent(KpiFiltrosComponent);
  fixture.componentRef.setInput('criticos', 12);
  fixture.componentRef.setInput('observacion', 27);
  fixture.componentRef.setInput('operativos', 18411);
  fixture.detectChanges();
  return { fixture, botones: Array.from(fixture.nativeElement.querySelectorAll('button')) };
}

describe('KpiFiltrosComponent', () => {
  it('muestra las tres cifras con separador de miles', () => {
    const { botones } = crear();
    expect(botones.map(b => b.querySelector('.kpi__valor')?.textContent)).toEqual(['12', '27', '18.411']);
    expect(botones.map(b => b.querySelector('.kpi__nombre')?.textContent)).toEqual(['Críticos', 'Observación', 'Operativos']);
  });

  it('parte sin filtro y marca el botón activo al tocarlo', () => {
    const { fixture, botones } = crear();
    expect(botones.map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);

    botones[0].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.filtro()).toBe('NO_OPERATIVO');
    expect(botones.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
  });

  it('cambia de filtro al tocar otra cifra y lo quita al tocar la activa', () => {
    const { fixture, botones } = crear();

    botones[0].click();
    botones[1].click();
    expect(fixture.componentInstance.filtro()).toBe('OBSERVACION');

    botones[1].click();
    expect(fixture.componentInstance.filtro()).toBeNull();
  });

  it('se anuncia como un grupo de filtros', () => {
    const { fixture } = crear();
    expect(fixture.nativeElement.getAttribute('role')).toBe('group');
    expect(fixture.nativeElement.getAttribute('aria-label')).toBe('Filtrar por estado');
  });
});
