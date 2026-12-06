import { Injectable } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { BarcodeFormat, BarcodeScanner, LensFacing } from '@capacitor-mlkit/barcode-scanning';

/** Estado del permiso de cámara, normalizado a tres casos. */
export type PermisoCamara = 'granted' | 'denied' | 'prompt';

/**
 * Adaptador del escáner de códigos por cámara (ML Kit). Usa `startScan`, que corre con el
 * modelo embebido en la app, offline y sin Google Play Services. La cámara se dibuja por detrás
 * de la WebView, así que la página debe ocultar su contenido mientras escanea y llamar a `detener`.
 */
@Injectable({ providedIn: 'root' })
export class CamaraQrService {
  private handle: PluginListenerHandle | null = null;

  /** true si el dispositivo tiene una cámara utilizable para escanear. */
  async soportado(): Promise<boolean> {
    const { supported } = await BarcodeScanner.isSupported();
    return supported;
  }

  /** Estado actual del permiso de cámara, sin solicitarlo. */
  async permiso(): Promise<PermisoCamara> {
    const { camera } = await BarcodeScanner.checkPermissions();
    return normalizarPermiso(camera);
  }

  /** Solicita el permiso de cámara y devuelve el estado resultante. */
  async pedirPermiso(): Promise<PermisoCamara> {
    const { camera } = await BarcodeScanner.requestPermissions();
    return normalizarPermiso(camera);
  }

  /** Abre los ajustes del sistema para conceder el permiso a mano. */
  abrirAjustes(): Promise<void> {
    return BarcodeScanner.openSettings();
  }

  /**
   * Inicia el escaneo continuo de QR y llama a `onLectura` con el texto de cada código leído.
   * Idempotente: si ya hay una sesión activa, no abre otra.
   */
  async iniciar(onLectura: (texto: string) => void): Promise<void> {
    if (this.handle) {
      return;
    }
    this.handle = await BarcodeScanner.addListener('barcodesScanned', evento => {
      for (const codigo of evento.barcodes) {
        const texto = codigo.rawValue || codigo.displayValue;
        if (texto) {
          onLectura(texto);
        }
      }
    });
    await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode], lensFacing: LensFacing.Back });
  }

  /** Detiene el escaneo, quita el listener y libera la cámara. Seguro de llamar sin sesión activa. */
  async detener(): Promise<void> {
    if (this.handle) {
      await this.handle.remove();
      this.handle = null;
    }
    await BarcodeScanner.stopScan();
  }
}

function normalizarPermiso(estado: string): PermisoCamara {
  if (estado === 'granted' || estado === 'limited') {
    return 'granted';
  }
  if (estado === 'denied') {
    return 'denied';
  }
  return 'prompt';
}
