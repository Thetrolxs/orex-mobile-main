import { TestBed } from '@angular/core/testing';

import { EstadoBadgeComponent } from './estado-badge.component';

function crear(estado: string | null, corta = false): HTMLElement {
  const fixture = TestBed.createComponent(EstadoBadgeComponent);
  fixture.componentRef.setInput('estado', estado);
  fixture.componentRef.setInput('corta', corta);
  fixture.detectChanges();
  return fixture.nativeElement.querySelector('span');
}

describe('EstadoBadgeComponent', () => {
  it('muestra el estado crítico con su clase y etiqueta', () => {
    const span = crear('NO_OPERATIVO');
    expect(span.className).toBe('badge badge--no');
    expect(span.textContent).toBe('Crítico');
  });

  it('usa la etiqueta corta cuando se pide', () => {
    expect(crear('OPERATIVO', true).textContent).toBe('OK');
  });

  it('cae al badge neutro sin estado', () => {
    const span = crear(null);
    expect(span.className).toBe('badge');
    expect(span.textContent).toBe('Sin estado');
  });
});
