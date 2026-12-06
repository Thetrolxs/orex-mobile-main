import { TestBed } from '@angular/core/testing';

import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { EstacionConPolines, MesaContexto } from '../../core/repositories/catalogo/catalogo.model';
import { RegistroLocal } from '../../core/repositories/registros/registro.model';
import { RegistroRepository } from '../../core/repositories/registros/registro.repository';
import { MesaService } from './mesa.service';

function estacion(estado: string): EstacionConPolines {
  return { estacion: { id: 700, estado }, polines: [{ id: 900, estado }] } as unknown as EstacionConPolines;
}

function preparar() {
  const consulta = {
    mesaContexto: jest.fn().mockResolvedValue({ mesa: { id: 500 } } as MesaContexto),
    estacionesConPolines: jest.fn().mockResolvedValue([estacion('OPERATIVO')]),
  };
  const registros = { porMesa: jest.fn().mockResolvedValue([] as RegistroLocal[]) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogoConsultaRepository, useValue: consulta },
      { provide: RegistroRepository, useValue: registros },
    ],
  });
  return { servicio: TestBed.inject(MesaService), consulta, registros };
}

describe('MesaService.refrescar', () => {
  it('repinta estados y registros de la mesa abierta sin vaciar la vista ni mostrar la carga', async () => {
    const { servicio, consulta, registros } = preparar();
    await servicio.cargar(500);
    const contexto = servicio.contexto();

    registros.porMesa.mockResolvedValue([{ id: 1, estadoSync: 'PENDING' } as RegistroLocal]);
    const estadosDeCarga: boolean[] = [];
    const vacios: boolean[] = [];
    consulta.estacionesConPolines.mockImplementationOnce(async () => {
      estadosDeCarga.push(servicio.cargando());
      vacios.push(servicio.estaciones().length === 0);
      return [estacion('NO_OPERATIVO')];
    });

    await servicio.refrescar(500);

    expect(estadosDeCarga).toEqual([false]);
    expect(vacios).toEqual([false]);
    expect(servicio.estaciones()[0].estacion.estado).toBe('NO_OPERATIVO');
    expect(servicio.registros()).toHaveLength(1);
    expect(servicio.contexto()).toBe(contexto);
    expect(consulta.mesaContexto).toHaveBeenCalledTimes(1);
  });

  it('hace la carga completa si la mesa pedida no es la que está en las señales', async () => {
    const { servicio, consulta } = preparar();
    await servicio.cargar(500);

    await servicio.refrescar(501);

    expect(consulta.mesaContexto).toHaveBeenLastCalledWith(501);
    expect(consulta.mesaContexto).toHaveBeenCalledTimes(2);
  });

  it('reintenta la carga completa si la mesa no se había encontrado', async () => {
    const { servicio, consulta } = preparar();
    consulta.mesaContexto.mockResolvedValueOnce(null);
    await servicio.cargar(500);
    expect(servicio.noEncontrada()).toBe(true);

    await servicio.refrescar(500);

    expect(servicio.noEncontrada()).toBe(false);
    expect(servicio.estaciones()).toHaveLength(1);
  });

  it('junta los avisos que llegan durante una recarga en una sola lectura adicional', async () => {
    const { servicio, consulta } = preparar();
    await servicio.cargar(500);
    consulta.estacionesConPolines.mockClear();

    await Promise.all([servicio.refrescar(500), servicio.refrescar(500), servicio.refrescar(500)]);

    expect(consulta.estacionesConPolines).toHaveBeenCalledTimes(2);
  });
});
