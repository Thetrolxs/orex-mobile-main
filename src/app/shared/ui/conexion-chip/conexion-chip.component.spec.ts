import { TestBed } from '@angular/core/testing';

import { ConexionChipComponent } from './conexion-chip.component';

function crear(enLinea: boolean): HTMLElement {
  const fixture = TestBed.createComponent(ConexionChipComponent);
  fixture.componentRef.setInput('enLinea', enLinea);
  fixture.detectChanges();
  return fixture.nativeElement.querySelector('.chip');
}

describe('ConexionChipComponent', () => {
  it('indica que hay conexión', () => {
    const chip = crear(true);
    expect(chip.textContent).toBe('En línea');
    expect(chip.classList.contains('chip--off')).toBe(false);
  });

  it('indica que no hay conexión y lo anuncia como estado', () => {
    const chip = crear(false);
    expect(chip.textContent).toBe('Sin conexión');
    expect(chip.classList.contains('chip--off')).toBe(true);
    expect(chip.getAttribute('role')).toBe('status');
  });
});
