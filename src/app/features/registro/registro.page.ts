import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonNote,
  IonRouterOutlet,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, checkmarkOutline } from 'ionicons/icons';

import {
  CONDICIONES,
  CRITICIDADES,
  TIPOS_MANTENIMIENTO,
  TIPOS_SERVICIO,
  etiquetaEnum,
  fallasPara,
} from '../../shared/registros/enumeraciones';
import { etiquetaEstado } from '../../shared/ui/estado';
import { RegistroService, TipoRegistro } from './registro.service';

@Component({
  selector: 'app-registro',
  standalone: true,
  templateUrl: './registro.page.html',
  styleUrls: ['./registro.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSpinner,
    IonNote,
    IonButton,
    IonIcon,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonFooter,
    IonSegment,
    IonSegmentButton,
    IonLabel,
  ],
})
export class RegistroPage implements OnInit {
  readonly servicio = inject(RegistroService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly nav = inject(NavController);
  private readonly outlet = inject(IonRouterOutlet, { optional: true });
  private readonly toast = inject(ToastController);

  readonly clase: 'INSPECCION' | 'MANTENIMIENTO' =
    this.ruta.snapshot.paramMap.get('clase') === 'mantenimiento' ? 'MANTENIMIENTO' : 'INSPECCION';
  readonly tipo: TipoRegistro = this.ruta.snapshot.paramMap.get('tipo') === 'estacion' ? 'ESTACION' : 'POLIN';

  /**
   * De mejor a peor, para leer el segmentado de izquierda a derecha. «Sin estado» no se ofrece:
   * quien inspecciona o mantiene siempre deja una condición real.
   */
  readonly condiciones = ['OPERATIVO', 'OBSERVACION', 'NO_OPERATIVO'].filter(c => (CONDICIONES as readonly string[]).includes(c));
  readonly criticidades = CRITICIDADES;
  readonly tiposServicio = TIPOS_SERVICIO;
  readonly tiposMantenimiento = TIPOS_MANTENIMIENTO;
  readonly fallas = fallasPara(this.tipo);
  readonly etiqueta = etiquetaEnum;

  readonly condicion = signal('');
  readonly criticidad = signal('');
  readonly tipoFalla = signal('');
  readonly tipoServicio = signal('');
  readonly tipoMantenimiento = signal('');
  readonly comentarios = signal('');

  readonly esInspeccion = this.clase === 'INSPECCION';
  readonly pideTipoMantenimiento = this.clase === 'MANTENIMIENTO' && this.tipo === 'ESTACION';

  readonly puedeGuardar = computed(
    () =>
      !!this.condicion() &&
      !!this.servicio.fotoGeneral() &&
      !!this.servicio.fotoDetalle() &&
      (!this.esInspeccion || !!this.criticidad()) &&
      (!this.pideTipoMantenimiento || !!this.tipoMantenimiento()),
  );

  constructor() {
    addIcons({ cameraOutline, checkmarkOutline });
  }

  /** Etiqueta de la condición, con las mismas palabras que los badges de estado del resto de la app. */
  etiquetaCondicion(condicion: string): string {
    return etiquetaEstado(condicion);
  }

  /** Clase que da el color del segmento activo según la condición. */
  claseCondicion(condicion: string): string {
    switch (condicion) {
      case 'OPERATIVO':
        return 'seg--ok';
      case 'OBSERVACION':
        return 'seg--obs';
      case 'NO_OPERATIVO':
        return 'seg--no';
      default:
        return '';
    }
  }

  /** Valor de un ion-segment como texto. */
  texto(valor: unknown): string {
    return valor == null ? '' : String(valor);
  }

  ngOnInit(): void {
    this.servicio.reiniciar();
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    if (Number.isInteger(id) && id > 0) {
      void this.servicio.cargarUbicacion(this.tipo, id);
    } else {
      this.servicio.ubicacionInvalida.set(true);
    }
  }

  async guardar(): Promise<void> {
    if (!this.puedeGuardar() || this.servicio.guardando()) {
      return;
    }
    const id = await this.servicio.guardar(this.clase, this.tipo, {
      condicion: this.condicion(),
      criticidad: this.esInspeccion ? this.criticidad() : null,
      tipoFalla: this.tipoFalla() || null,
      tipoServicio: this.tipoServicio() || null,
      tipoMantenimiento: this.pideTipoMantenimiento ? this.tipoMantenimiento() : null,
      comentarios: this.comentarios() || null,
    });

    if (id == null) {
      await this.mostrar('No se pudo guardar el registro.');
      return;
    }
    await this.mostrar('Registro guardado. Queda pendiente de sincronizar.');
    await this.volver();
  }

  /**
   * Vuelve a la pantalla desde donde se abrió el formulario. Se saca esta página de la pila de Ionic
   * en vez de navegar a la mesa por su URL, así la mesa es la misma instancia y conserva el
   * desplazamiento y la estación abierta, también cuando se llegó a ella escaneando un QR.
   */
  private async volver(): Promise<void> {
    if (this.outlet?.canGoBack()) {
      await this.nav.pop();
      return;
    }
    // Sin página anterior en la pila, por ejemplo tras recargar el navegador en el formulario.
    const mesaId = this.servicio.ubicacion()?.mesaId;
    await this.nav.navigateBack(mesaId ? `/mesa/${mesaId}` : '/tabs/inicio');
  }

  private async mostrar(mensaje: string): Promise<void> {
    const toast = await this.toast.create({ message: mensaje, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
