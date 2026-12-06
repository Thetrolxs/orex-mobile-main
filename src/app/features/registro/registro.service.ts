import { Injectable, inject, signal } from '@angular/core';

import { CameraService } from '../../core/native/camera/camera.service';
import { FotoStorageService } from '../../core/native/filesystem/foto-storage.service';
import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { UbicacionRegistro } from '../../core/repositories/catalogo/catalogo.model';
import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { ClaseRegistro, NuevoRegistro } from '../../core/repositories/registros/registro.model';
import { RegistroRepository } from '../../core/repositories/registros/registro.repository';
import { SyncService } from '../../core/sync/sync.service';

export type TipoRegistro = 'POLIN' | 'ESTACION';

/** Campos del formulario, sin las fotos ni la ubicación (que maneja el servicio). */
export interface DatosFormulario {
  readonly condicion: string;
  readonly criticidad: string | null;
  readonly tipoFalla: string | null;
  readonly tipoServicio: string | null;
  readonly tipoMantenimiento: string | null;
  readonly comentarios: string | null;
}

/**
 * Captura y guardado de un registro de terreno. Resuelve la ubicación en el catálogo local,
 * toma las dos fotos con la cámara y, al guardar, las persiste en el filesystem y crea la fila.
 */
@Injectable({ providedIn: 'root' })
export class RegistroService {
  private readonly camera = inject(CameraService);
  private readonly fotos = inject(FotoStorageService);
  private readonly catalogo = inject(CatalogoConsultaRepository);
  private readonly registros = inject(RegistroRepository);
  private readonly sync = inject(SyncService);
  private readonly cambios = inject(CambiosLocalesService);

  readonly ubicacion = signal<UbicacionRegistro | null>(null);
  readonly ubicacionInvalida = signal(false);
  readonly fotoGeneral = signal<string | null>(null);
  readonly fotoDetalle = signal<string | null>(null);
  readonly guardando = signal(false);

  reiniciar(): void {
    this.ubicacion.set(null);
    this.ubicacionInvalida.set(false);
    this.fotoGeneral.set(null);
    this.fotoDetalle.set(null);
    this.guardando.set(false);
  }

  async cargarUbicacion(tipo: TipoRegistro, id: number): Promise<void> {
    const ubicacion = tipo === 'POLIN' ? await this.catalogo.ubicacionDePolin(id) : await this.catalogo.ubicacionDeEstacion(id);
    if (!ubicacion) {
      this.ubicacionInvalida.set(true);
      return;
    }
    this.ubicacion.set(ubicacion);
  }

  async capturar(cual: 'general' | 'detalle'): Promise<void> {
    const foto = await this.camera.capturar();
    if (!foto) {
      return;
    }
    const dataUrl = `data:image/${foto.formato};base64,${foto.base64}`;
    (cual === 'general' ? this.fotoGeneral : this.fotoDetalle).set(dataUrl);
  }

  /** Guarda el registro. Devuelve el id local, o null si faltan datos. */
  async guardar(clase: ClaseRegistro, tipo: TipoRegistro, datos: DatosFormulario): Promise<number | null> {
    const ubicacion = this.ubicacion();
    const general = this.fotoGeneral();
    const detalle = this.fotoDetalle();
    if (!ubicacion || !general || !detalle) {
      return null;
    }

    this.guardando.set(true);
    try {
      const sello = Date.now();
      const fotoGeneral = await this.fotos.guardar(soloBase64(general), `reg-${sello}-general.jpg`);
      const fotoDetalle = await this.fotos.guardar(soloBase64(detalle), `reg-${sello}-detalle.jpg`);
      const nuevo: NuevoRegistro = {
        clase,
        tipo,
        mesaId: ubicacion.mesaId,
        estacionId: ubicacion.estacionId,
        polinId: ubicacion.polinId,
        estacionIdentificador: ubicacion.estacionIdentificador,
        polinIdentificador: ubicacion.polinIdentificador,
        condicion: datos.condicion,
        criticidad: datos.criticidad,
        tipoFalla: datos.tipoFalla,
        tipoServicio: datos.tipoServicio,
        tipoMantenimiento: datos.tipoMantenimiento,
        comentarios: datos.comentarios,
        fotoGeneral,
        fotoDetalle,
        fechaCreacion: new Date().toISOString(),
      };
      const id = await this.registros.guardar(nuevo);
      // El estado efectivo del polín o la estación cambió: las pantallas abiertas deben repintar.
      this.cambios.notificar();
      // Intento oportunista de sincronizar al guardar; si no hay red, queda PENDING.
      void this.sync.refrescarPendientes();
      void this.sync.sincronizar();
      return id;
    } finally {
      this.guardando.set(false);
    }
  }
}

/** Quita el prefijo data-url para guardar solo el base64 binario. */
function soloBase64(dataUrl: string): string {
  const coma = dataUrl.indexOf(',');
  return coma >= 0 ? dataUrl.slice(coma + 1) : dataUrl;
}
