import { TestBed } from '@angular/core/testing';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { ResumenFaena } from '../../core/repositories/catalogo/catalogo.model';
import { CatalogoRepository } from '../../core/repositories/catalogo/catalogo.repository';
import { ResumenService } from './resumen.service';

function resumen(noOperativo: number): ResumenFaena {
  return { faena: null, totales: { operativo: 10, observacion: 0, noOperativo, sinEstado: 0, total: 10 + noOperativo }, correas: [] };
}

function preparar() {
  const consulta = { resumenFaena: jest.fn().mockResolvedValue(resumen(0)) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogoConsultaRepository, useValue: consulta },
      { provide: CatalogoRepository, useValue: {} },
    ],
  });
  return { servicio: TestBed.inject(ResumenService), consulta };
}

describe('ResumenService.refrescar', () => {
  it('repinta el resumen sin pasar por el indicador de carga', async () => {
    const { servicio, consulta } = preparar();
    await servicio.cargar();
    const estadosDeCarga: boolean[] = [];
    consulta.resumenFaena.mockImplementationOnce(async () => {
      estadosDeCarga.push(servicio.cargando());
      return resumen(1);
    });

    await servicio.refrescar();

    expect(estadosDeCarga).toEqual([false]);
    expect(servicio.resumen()?.totales.noOperativo).toBe(1);
  });

  it('hace la carga normal si todavía no hay resumen', async () => {
    const { servicio, consulta } = preparar();

    await servicio.refrescar();

    expect(consulta.resumenFaena).toHaveBeenCalledTimes(1);
    expect(servicio.resumen()).not.toBeNull();
  });
});
