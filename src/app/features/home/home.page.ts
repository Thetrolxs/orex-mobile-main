import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ViewWillEnter,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronForwardOutline, mapOutline, refreshOutline } from 'ionicons/icons';

import { ConexionChipComponent } from '../../shared/ui/conexion-chip/conexion-chip.component';
import { tipoElemento, vocabulario } from '../../shared/ui/elemento';
import { EstadoFiltro, miles } from '../../shared/ui/estado';
import { KpiFiltrosComponent } from '../../shared/ui/kpi-filtros/kpi-filtros.component';
import { ConexionService } from './conexion.service';
import { datoDuro, filasCorrea, mensajeVacio, tituloLista } from './inicio.vista';
import { ResumenService } from './resumen.service';
import { SincronizacionService } from './sincronizacion.service';

/** Inicio: puntos críticos de la faena por correa. Las tres cifras de arriba filtran la lista. */
@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonNote,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    ConexionChipComponent,
    KpiFiltrosComponent,
  ],
})
export class HomePage implements OnInit, ViewWillEnter {
  private readonly conexion = inject(ConexionService);
  private readonly sincronizacion = inject(SincronizacionService);
  private readonly resumenServicio = inject(ResumenService);
  private readonly router = inject(Router);

  readonly enLinea = this.conexion.enLinea;
  readonly pendientes = this.sincronizacion.pendientes;
  readonly sincronizando = this.sincronizacion.sincronizando;
  readonly pausadoPorSesion = this.sincronizacion.pausadoPorSesion;
  readonly resumen = this.resumenServicio.resumen;
  readonly cargando = this.resumenServicio.cargando;
  readonly actualizando = this.resumenServicio.actualizando;
  readonly errorActualizar = this.resumenServicio.error;
  /** Qué muestran las cifras y la lista: polines o estaciones. */
  readonly tipo = this.resumenServicio.tipo;

  /** Estado por el que se filtra la lista de correas, o null para verlas todas. */
  readonly filtro = signal<EstadoFiltro | null>(null);

  readonly hayCatalogo = computed(() => (this.resumen()?.correas.length ?? 0) > 0);
  readonly filas = computed(() => {
    const resumen = this.resumen();
    return resumen ? filasCorrea(resumen, this.filtro(), this.tipo()) : [];
  });
  readonly dato = computed(() => {
    const resumen = this.resumen();
    return resumen ? datoDuro(resumen, this.filtro(), this.tipo()) : [];
  });
  readonly titulo = computed(() => tituloLista(this.filtro()));
  readonly vacio = computed(() => mensajeVacio(this.filtro(), this.tipo()));
  /** Segunda línea de la barra: faena y total de polines o de estaciones descargados. */
  readonly subtitulo = computed(() => {
    const resumen = this.resumen();
    if (!resumen || resumen.correas.length === 0) {
      return '';
    }
    const polines = `${miles(resumen.totales.total)} ${vocabulario(this.tipo()).varios}`;
    return resumen.faena?.nombre ? `${resumen.faena.nombre} · ${polines}` : polines;
  });

  /** Evita recargar dos veces en la primera entrada (ngOnInit ya cargó). */
  private primeraEntrada = true;

  constructor() {
    addIcons({ chevronForwardOutline, mapOutline, refreshOutline });
    // Dentro de las tabs, Ionic no avisa a esta página cuando se vuelve desde una pantalla exterior
    // (mesa, registro, preparar terreno), así que el resumen se repinta al cambiar los datos locales.
    // La llamada se difiere fuera del effect para no escribir señales dentro de él (NG0600).
    let primeraLectura = true;
    effect(() => {
      this.resumenServicio.revision();
      if (primeraLectura) {
        primeraLectura = false;
        return;
      }
      setTimeout(() => void this.resumenServicio.refrescar());
    });
  }

  async ngOnInit(): Promise<void> {
    void this.sincronizacion.refrescar();
    await this.resumenServicio.cargar();
  }

  /** Al volver a la pestaña repinta el resumen y el contador de pendientes, sin indicador de carga. */
  ionViewWillEnter(): void {
    if (this.primeraEntrada) {
      this.primeraEntrada = false;
      return;
    }
    void this.sincronizacion.refrescar();
    void this.resumenServicio.refrescar();
  }

  /** Cambia entre ver polines y ver estaciones. El filtro de estado se conserva. */
  cambiarTipo(valor: unknown): void {
    void this.resumenServicio.cambiarTipo(tipoElemento(typeof valor === 'string' ? valor : null));
  }

  /** Abre la correa en Explorar, con el mismo tipo y el mismo filtro de estado que están puestos aquí. */
  abrirCorrea(correaId: number): void {
    const estado = this.filtro();
    const queryParams: Record<string, string | number> = { correa: correaId };
    if (estado) {
      queryParams['estado'] = estado;
    }
    if (this.tipo() === 'ESTACION') {
      queryParams['tipo'] = 'ESTACION';
    }
    void this.router.navigate(['/explorar'], { queryParams });
  }

  actualizar(): void {
    void this.resumenServicio.actualizar();
  }

  /** Gesto de tirar hacia abajo: actualiza los estados y cierra el indicador al terminar. */
  async actualizarAlTirar(evento: Event): Promise<void> {
    try {
      await this.resumenServicio.actualizar();
    } finally {
      await (evento.target as HTMLIonRefresherElement | null)?.complete();
    }
  }
}
