import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { CamaraQrService, PermisoCamara } from '../../core/native/camara-qr/camara-qr.service';
import { ScannerService } from '../../core/native/scanner/scanner.service';
import { CatalogoConsultaRepository } from '../../core/repositories/catalogo/catalogo-consulta.repository';
import { EntidadQr, parsearQr } from '../../shared/mesa/qr-mesa';

/** Mesa a la que lleva un QR, ya resuelta en el catálogo local. */
export interface DestinoMesa {
  readonly mesaId: number;
  /** Estación a destacar en el hub, cuando el QR era de estación o polín. */
  readonly estacionId: number | null;
}

/** Flujo de escaneo de la feature. La página no conoce el adaptador del lector, la cámara ni el catálogo. */
@Injectable({ providedIn: 'root' })
export class EscaneoService {
  private readonly scanner = inject(ScannerService);
  private readonly camara = inject(CamaraQrService);
  private readonly catalogo = inject(CatalogoConsultaRepository);

  /** Lecturas del lector de hardware (teclado). Respaldo del escaneo por cámara. */
  get lecturas$(): Observable<string> {
    return this.scanner.lecturas$;
  }

  /** Interpreta un texto leído como QR de OREX (mesa, estación o polín). Devuelve null si no corresponde. */
  interpretar(texto: string): EntidadQr | null {
    return parsearQr(texto);
  }

  /** Resuelve en el catálogo local la mesa a la que lleva el QR. Devuelve null si no está descargada. */
  async resolverDestino(entidad: EntidadQr): Promise<DestinoMesa | null> {
    if (entidad.tipo === 'mesa') {
      const existe = (await this.catalogo.buscarMesa(entidad.id)) !== null;
      return existe ? { mesaId: entidad.id, estacionId: null } : null;
    }
    const ubicacion =
      entidad.tipo === 'estacion' ? await this.catalogo.ubicacionDeEstacion(entidad.id) : await this.catalogo.ubicacionDePolin(entidad.id);
    return ubicacion ? { mesaId: ubicacion.mesaId, estacionId: ubicacion.estacionId } : null;
  }

  /** true si el dispositivo tiene cámara para escanear. */
  camaraSoportada(): Promise<boolean> {
    return this.camara.soportado();
  }

  /** Estado actual del permiso de cámara, sin pedirlo. */
  permisoCamara(): Promise<PermisoCamara> {
    return this.camara.permiso();
  }

  /** Pide el permiso de cámara y devuelve el estado resultante. */
  pedirPermisoCamara(): Promise<PermisoCamara> {
    return this.camara.pedirPermiso();
  }

  /** Abre los ajustes del sistema para conceder el permiso de cámara. */
  abrirAjustesCamara(): Promise<void> {
    return this.camara.abrirAjustes();
  }

  /** Inicia el escaneo por cámara. Llama a `onLectura` con el texto de cada QR leído. */
  iniciarCamara(onLectura: (texto: string) => void): Promise<void> {
    return this.camara.iniciar(onLectura);
  }

  /** Detiene el escaneo por cámara y libera el dispositivo. */
  detenerCamara(): Promise<void> {
    return this.camara.detener();
  }
}
