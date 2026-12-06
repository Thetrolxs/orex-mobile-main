import { TestBed } from '@angular/core/testing';

import { CambiosLocalesService } from './cambios-locales.service';

describe('CambiosLocalesService', () => {
  it('sube la revisión en cada aviso', () => {
    const servicio = TestBed.inject(CambiosLocalesService);
    const inicial = servicio.revision();

    servicio.notificar();
    servicio.notificar();

    expect(servicio.revision()).toBe(inicial + 2);
  });
});
