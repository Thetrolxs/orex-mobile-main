import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, closeOutline, cloudDownloadOutline } from 'ionicons/icons';

import { EntidadQr } from '../../shared/mesa/qr-mesa';
import { EscaneoService } from './escaneo.service';

const MAX_LECTURAS = 5;

/** Una lectura del lector y, si corresponde, la entidad de OREX que identifica. */
interface Lectura {
  readonly texto: string;
  readonly etiqueta: string | null;
}

/** Estado del escaneo por cámara en la pantalla. */
type EstadoCamara = 'inactiva' | 'escaneando' | 'sin-permiso' | 'no-soportada' | 'error';

@Component({
  selector: 'app-scanner',
  standalone: true,
  templateUrl: './scanner.page.html',
  styleUrls: ['./scanner.page.scss'],
  imports: [IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonNote, IonButton, IonIcon],
})
export class ScannerPage implements OnDestroy {
  private readonly escaneo = inject(EscaneoService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  /** Últimas lecturas recibidas, la más reciente primero. */
  readonly lecturas = signal<Lectura[]>([]);
  /** Última entidad escaneada que no está en el catálogo local. */
  readonly fueraDeCatalogo = signal<EntidadQr | null>(null);
  /** Estado del escaneo por cámara. */
  readonly estadoCamara = signal<EstadoCamara>('inactiva');

  /** Evita procesar más de una lectura en una misma sesión de cámara. */
  private procesandoCamara = false;

  constructor() {
    addIcons({ cameraOutline, closeOutline, cloudDownloadOutline });
    this.escaneo.lecturas$.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(texto => void this.procesar(texto));
  }

  ngOnDestroy(): void {
    void this.apagarCamara();
  }

  /** Ciclo de vida de Ionic: al salir de la vista, asegura apagar la cámara. */
  ionViewWillLeave(): void {
    void this.apagarCamara();
  }

  /** Abre la cámara y empieza a buscar un QR de OREX. */
  async escanearCamara(): Promise<void> {
    if (this.estadoCamara() === 'escaneando') {
      return;
    }
    if (!(await this.escaneo.camaraSoportada())) {
      this.estadoCamara.set('no-soportada');
      return;
    }
    let permiso = await this.escaneo.permisoCamara();
    if (permiso === 'prompt') {
      permiso = await this.escaneo.pedirPermisoCamara();
    }
    if (permiso !== 'granted') {
      this.estadoCamara.set('sin-permiso');
      return;
    }
    this.procesandoCamara = false;
    this.fueraDeCatalogo.set(null);
    this.estadoCamara.set('escaneando');
    this.document.body.classList.add('barcode-scanner-active');
    try {
      await this.escaneo.iniciarCamara(texto => void this.onLecturaCamara(texto));
    } catch {
      await this.apagarCamara();
      this.estadoCamara.set('error');
    }
  }

  /** Cancela el escaneo por cámara en curso. */
  cancelarCamara(): void {
    void this.apagarCamara();
  }

  abrirAjustesCamara(): void {
    void this.escaneo.abrirAjustesCamara();
  }

  prepararTerreno(): void {
    void this.router.navigateByUrl('/preparar-terreno');
  }

  /** Etiqueta legible de una entidad, para los avisos de la plantilla. */
  etiqueta(entidad: EntidadQr): string {
    return etiquetaEntidad(entidad) ?? '';
  }

  private async onLecturaCamara(texto: string): Promise<void> {
    if (this.procesandoCamara) {
      return;
    }
    this.procesandoCamara = true;
    await this.apagarCamara();
    await this.procesar(texto);
  }

  /** Detiene la cámara y restablece la UI. Seguro de llamar varias veces. */
  private async apagarCamara(): Promise<void> {
    this.document.body.classList.remove('barcode-scanner-active');
    if (this.estadoCamara() === 'escaneando') {
      this.estadoCamara.set('inactiva');
    }
    try {
      await this.escaneo.detenerCamara();
    } catch {
      // Sin sesión activa: nada que detener.
    }
  }

  private async procesar(texto: string): Promise<void> {
    const entidad = this.escaneo.interpretar(texto);
    this.lecturas.update(previas => [{ texto, etiqueta: etiquetaEntidad(entidad) }, ...previas].slice(0, MAX_LECTURAS));
    if (!entidad) {
      return;
    }
    const destino = await this.escaneo.resolverDestino(entidad);
    if (!destino) {
      this.fueraDeCatalogo.set(entidad);
      return;
    }
    this.fueraDeCatalogo.set(null);
    await this.router.navigate(['/mesa', destino.mesaId], destino.estacionId ? { queryParams: { estacion: destino.estacionId } } : {});
  }
}

/** Etiqueta legible de la entidad escaneada, o null si el QR no es de OREX. */
function etiquetaEntidad(entidad: EntidadQr | null): string | null {
  if (!entidad) {
    return null;
  }
  const nombre = entidad.tipo === 'mesa' ? 'Mesa' : entidad.tipo === 'estacion' ? 'Estación' : 'Polín';
  return `${nombre} ${entidad.id}`;
}
