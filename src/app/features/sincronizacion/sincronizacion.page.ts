import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ViewWillEnter,
  ViewWillLeave,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { syncOutline } from 'ionicons/icons';

import { ConexionChipComponent } from '../../shared/ui/conexion-chip/conexion-chip.component';
import { barraClase, etiquetaClase } from '../../shared/registros/clases';
import { etiquetaEstado } from '../../shared/ui/estado';
import { CentroSyncService } from './centro-sync.service';

/** Centro de sincronización: qué falta enviar, qué se envió y qué rechazó el servidor. */
@Component({
  selector: 'app-sincronizacion',
  standalone: true,
  templateUrl: './sincronizacion.page.html',
  styleUrl: './sincronizacion.page.scss',
  imports: [
    DatePipe,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonFooter,
    IonButton,
    IonIcon,
    IonNote,
    IonSpinner,
    ConexionChipComponent,
  ],
})
export class SincronizacionPage implements OnInit, ViewWillEnter, ViewWillLeave {
  readonly servicio = inject(CentroSyncService);

  readonly subtitulo = computed(() => {
    const pendientes = this.servicio.pendientes();
    if (pendientes === 0) {
      return 'Todo enviado';
    }
    return `${pendientes} ${pendientes === 1 ? 'registro pendiente' : 'registros pendientes'}`;
  });

  private visible = false;
  /** Evita recargar dos veces en la primera entrada (ngOnInit ya cargó). */
  private primeraEntrada = true;

  constructor() {
    addIcons({ syncOutline });
    // Con la pantalla a la vista, el fin de una corrida repinta la lista.
    // La llamada se difiere fuera del effect para no escribir señales dentro de él (NG0600).
    let primeraLectura = true;
    effect(() => {
      this.servicio.revision();
      if (primeraLectura) {
        primeraLectura = false;
        return;
      }
      setTimeout(() => {
        if (this.visible) {
          void this.servicio.refrescar();
        }
      });
    });
  }

  ngOnInit(): void {
    void this.servicio.cargar();
  }

  ionViewWillEnter(): void {
    this.visible = true;
    if (this.primeraEntrada) {
      this.primeraEntrada = false;
      return;
    }
    void this.servicio.refrescar();
  }

  ionViewWillLeave(): void {
    this.visible = false;
  }

  sincronizar(): void {
    void this.servicio.sincronizar();
  }

  /** Nombre de la clase de un registro: inspección, mantenimiento o revisión. */
  etiquetaClase(clase: string): string {
    return etiquetaClase(clase);
  }

  /** Clases de la tarjeta de un registro, con la barra del color de su clase. */
  claseRegistro(clase: string): string {
    return `reg-card ${barraClase(clase)}`;
  }

  /** Condición del registro con las palabras de los badges de estado. */
  condicion(valor: string): string {
    return etiquetaEstado(valor);
  }

  etiquetaSync(estado: string): string {
    switch (estado) {
      case 'PENDING':
        return 'Pendiente';
      case 'IN_FLIGHT':
        return 'Enviando';
      case 'SYNCED':
        return 'Sincronizado';
      case 'FAILED_PERMANENT':
        return 'Rechazado';
      default:
        return estado;
    }
  }

  claseSync(estado: string): string {
    if (estado === 'SYNCED') {
      return 'badge badge--ok';
    }
    return estado === 'FAILED_PERMANENT' ? 'badge badge--no' : 'badge badge--obs';
  }
}
