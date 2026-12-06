import { TestBed } from '@angular/core/testing';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { CorreaLocal, MesaConConteos } from '../../core/repositories/catalogo/catalogo.model';
import { ExplorarService } from './explorar.service';

const CORREA: CorreaLocal = { id: 100, tagId: 'CT-2C', descripcion: null, areaId: 10 };

function mesa(id: number, noOperativo: number, observacion: number): MesaConConteos {
  return {
    id,
    identificador: String(id),
    descripcion: null,
    tipo: null,
    correaId: 100,
    polines: 6,
    noOperativo,
    observacion,
    operativo: 6 - noOperativo - observacion,
  };
}

const MESAS = [mesa(1, 0, 0), mesa(2, 1, 2), mesa(3, 3, 0), mesa(4, 0, 1)];

function preparar() {
  const consulta = {
    faena: jest.fn().mockResolvedValue({ id: 1, nombre: 'Minera X' }),
    areas: jest.fn().mockResolvedValue([{ id: 10, nombre: 'Chancado' }]),
    correasPorArea: jest.fn().mockResolvedValue([CORREA]),
    correa: jest.fn().mockResolvedValue(CORREA),
    mesasConConteos: jest.fn().mockResolvedValue(MESAS),
  };
  TestBed.configureTestingModule({ providers: [{ provide: CatalogoConsultaRepository, useValue: consulta }] });
  return { servicio: TestBed.inject(ExplorarService), consulta };
}

describe('ExplorarService', () => {
  it('abre una correa por id con su área seleccionada y el filtro pedido', async () => {
    const { servicio } = preparar();
    await servicio.cargar();

    await expect(servicio.abrirCorreaPorId(100, 'NO_OPERATIVO')).resolves.toBe(true);

    expect(servicio.areaSel()?.id).toBe(10);
    expect(servicio.correaSel()?.id).toBe(100);
    expect(servicio.filtro()).toBe('NO_OPERATIVO');
    expect(servicio.mesas()).toHaveLength(4);
  });

  it('devuelve false y no cambia nada si la correa no existe', async () => {
    const { servicio, consulta } = preparar();
    await servicio.cargar();
    consulta.correa.mockResolvedValue(null);

    await expect(servicio.abrirCorreaPorId(999)).resolves.toBe(false);

    expect(servicio.correaSel()).toBeNull();
  });

  it('suma los totales de la correa abierta', async () => {
    const { servicio } = preparar();
    await servicio.cargar();
    await servicio.abrirCorreaPorId(100);

    expect(servicio.totales()).toEqual({ polines: 24, noOperativo: 4, observacion: 3, operativo: 17 });
  });

  it('filtra y ordena las mesas según el estado', async () => {
    const { servicio } = preparar();
    await servicio.cargar();
    await servicio.abrirCorreaPorId(100);
    const ids = () => servicio.mesasVisibles().map(m => m.id);

    expect(ids()).toEqual([1, 2, 3, 4]);

    servicio.filtro.set('NO_OPERATIVO');
    expect(ids()).toEqual([3, 2]);

    servicio.filtro.set('OBSERVACION');
    expect(ids()).toEqual([2, 4]);

    servicio.filtro.set('OPERATIVO');
    expect(ids()).toEqual([1]);
  });

  it('refresca los conteos sin perder la correa ni el filtro', async () => {
    const { servicio, consulta } = preparar();
    await servicio.cargar();
    await servicio.abrirCorreaPorId(100, 'NO_OPERATIVO');
    consulta.mesasConConteos.mockResolvedValue([mesa(1, 2, 0)]);

    await servicio.refrescarMesas();

    expect(servicio.correaSel()?.id).toBe(100);
    expect(servicio.filtro()).toBe('NO_OPERATIVO');
    expect(servicio.mesasVisibles().map(m => m.id)).toEqual([1]);
  });

  it('quita el filtro al volver a las correas', async () => {
    const { servicio } = preparar();
    await servicio.cargar();
    await servicio.abrirCorreaPorId(100, 'OBSERVACION');

    servicio.volverACorreas();

    expect(servicio.filtro()).toBeNull();
    expect(servicio.mesas()).toEqual([]);
  });
});
