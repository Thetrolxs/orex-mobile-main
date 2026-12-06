import { TestBed } from '@angular/core/testing';

import { CameraService } from '../../core/native/camera/camera.service';
import { FotoStorageService } from '../../core/native/filesystem/foto-storage.service';
import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { UbicacionRegistro } from '../../core/repositories/catalogo/catalogo.model';
import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { RegistroRepository } from '../../core/repositories/registros/registro.repository';
import { SyncService } from '../../core/sync/sync.service';
import { DatosFormulario, RegistroService } from './registro.service';

const DATOS: DatosFormulario = {
  condicion: 'NO_OPERATIVO',
  criticidad: 'URGENTE',
  tipoFalla: null,
  tipoServicio: null,
  tipoMantenimiento: null,
  comentarios: null,
};

function preparar() {
  const registros = { guardar: jest.fn().mockResolvedValue(7) };
  const sync = { refrescarPendientes: jest.fn().mockResolvedValue(undefined), sincronizar: jest.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CameraService, useValue: {} },
      { provide: FotoStorageService, useValue: { guardar: jest.fn().mockResolvedValue('fotos/x.jpg') } },
      { provide: CatalogoConsultaRepository, useValue: {} },
      { provide: RegistroRepository, useValue: registros },
      { provide: SyncService, useValue: sync },
    ],
  });
  return { servicio: TestBed.inject(RegistroService), cambios: TestBed.inject(CambiosLocalesService), registros };
}

describe('RegistroService, aviso de cambios locales', () => {
  it('avisa al guardar un registro', async () => {
    const { servicio, cambios, registros } = preparar();
    servicio.ubicacion.set({ mesaId: 500 } as UbicacionRegistro);
    servicio.fotoGeneral.set('data:image/jpeg;base64,AAAA');
    servicio.fotoDetalle.set('data:image/jpeg;base64,BBBB');
    const antes = cambios.revision();

    await expect(servicio.guardar('INSPECCION', 'POLIN', DATOS)).resolves.toBe(7);

    expect(registros.guardar).toHaveBeenCalledTimes(1);
    expect(cambios.revision()).toBe(antes + 1);
  });

  it('no avisa si faltan las fotos y no se guarda nada', async () => {
    const { servicio, cambios, registros } = preparar();
    servicio.ubicacion.set({ mesaId: 500 } as UbicacionRegistro);
    const antes = cambios.revision();

    await expect(servicio.guardar('INSPECCION', 'POLIN', DATOS)).resolves.toBeNull();

    expect(registros.guardar).not.toHaveBeenCalled();
    expect(cambios.revision()).toBe(antes);
  });
});
