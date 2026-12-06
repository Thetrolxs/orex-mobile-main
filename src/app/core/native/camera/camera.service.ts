import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

/** Foto capturada, en base64 sin el prefijo data-url, lista para guardarse. */
export interface FotoCapturada {
  readonly base64: string;
  readonly formato: string;
}

/** Calidad y ancho máximo para dejar cada foto bajo el presupuesto por foto (D6, objetivo ~2 MB). */
const CALIDAD = 65;
const ANCHO_MAX = 1280;

/**
 * Adaptador de la cámara (ADR-04). Solo captura desde la cámara, nunca desde la galería,
 * para asegurar que la evidencia se tome en terreno (D11). Comprime al capturar.
 * Es el único punto de la app que conoce el plugin de cámara.
 */
@Injectable({ providedIn: 'root' })
export class CameraService {
  /** Captura una foto. Devuelve null si el usuario cancela o no concede el permiso. */
  async capturar(): Promise<FotoCapturada | null> {
    try {
      const foto = await Camera.getPhoto({
        source: CameraSource.Camera,
        resultType: CameraResultType.Base64,
        quality: CALIDAD,
        width: ANCHO_MAX,
        correctOrientation: true,
        allowEditing: false,
      });
      return foto.base64String ? { base64: foto.base64String, formato: foto.format ?? 'jpeg' } : null;
    } catch (error) {
      console.warn('Captura de foto cancelada o sin permiso', error);
      return null;
    }
  }
}
