import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ViewWillEnter,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, chevronForwardOutline, cloudDownloadOutline, searchOutline } from 'ionicons/icons';

import { tipoElemento, vocabulario } from '../../shared/ui/elemento';
import { EstadoFiltro, miles } from '../../shared/ui/estado';
import { KpiFiltrosComponent } from '../../shared/ui/kpi-filtros/kpi-filtros.component';
import { ExplorarService } from './explorar.service';

const FILTROS: readonly EstadoFiltro[] = ['NO_OPERATIVO', 'OBSERVACION', 'OPERATIVO'];

@Component({
  selector: 'app-explorar',
  standalone: true,
  templateUrl: './explorar.page.html',
  styleUrls: ['./explorar.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSpinner,
    IonButton,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    KpiFiltrosComponent,
  ],
})
export class ExplorarPage implements OnInit, ViewWillEnter {
  readonly servicio = inject(ExplorarService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  readonly idManual = signal<string>('');
  protected readonly miles = miles;

  /** Primera línea de la barra: la correa abierta, o el nombre de la pantalla. */
  readonly titulo = computed(() => {
    const correa = this.servicio.correaSel();
    return correa ? correa.tagId || `Correa ${correa.id}` : 'Explorar';
  });

  /** Segunda línea de la barra: dónde se está dentro de la faena. */
  readonly subtitulo = computed(() => {
    const partes = [this.servicio.faena()?.nombre || 'Faena'];
    const area = this.servicio.areaSel();
    if (area) {
      partes.push(area.nombre || `Área ${area.id}`);
    }
    if (this.servicio.correaSel()) {
      const mesas = this.servicio.mesas().length;
      partes.push(`${miles(mesas)} ${mesas === 1 ? 'mesa' : 'mesas'}`);
    }
    return partes.join(' · ');
  });

  /** Palabras del tipo que se está contando, polines o estaciones. */
  readonly palabras = computed(() => vocabulario(this.servicio.tipo()));

  readonly tituloMesas = computed(() => {
    switch (this.servicio.filtro()) {
      case 'NO_OPERATIVO':
        return 'Mesas con críticos';
      case 'OBSERVACION':
        return 'Mesas con observación';
      case 'OPERATIVO':
        return 'Mesas sin hallazgos';
      default:
        return 'Mesas';
    }
  });

  readonly vacioMesas = computed(() => {
    switch (this.servicio.filtro()) {
      case 'NO_OPERATIVO':
        return `Esta correa no tiene ${this.palabras().varios} ${this.palabras().criticos}.`;
      case 'OBSERVACION':
        return `Esta correa no tiene ${this.palabras().varios} en observación.`;
      case 'OPERATIVO':
        return 'Todas las mesas de esta correa tienen algún hallazgo.';
      default:
        return 'La correa no tiene mesas en el catálogo.';
    }
  });

  /** Evita recontar dos veces en la primera entrada (ngOnInit ya cargó). */
  private primeraEntrada = true;

  constructor() {
    addIcons({ arrowBackOutline, chevronForwardOutline, cloudDownloadOutline, searchOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.servicio.cargar();
    // Llegada desde el Inicio: /explorar?correa=ID&estado=NO_OPERATIVO&tipo=ESTACION abre esa correa ya filtrada.
    const parametros = this.ruta.snapshot.queryParamMap;
    const correaId = Number(parametros.get('correa'));
    if (Number.isInteger(correaId) && correaId > 0 && !this.servicio.sinCatalogo()) {
      const estado = parametros.get('estado') as EstadoFiltro | null;
      const tipo = tipoElemento(parametros.get('tipo'));
      await this.servicio.abrirCorreaPorId(correaId, estado && FILTROS.includes(estado) ? estado : null, tipo);
    }
  }

  /** Al volver desde una mesa, sus conteos pueden haber cambiado por un registro nuevo. */
  ionViewWillEnter(): void {
    if (this.primeraEntrada) {
      this.primeraEntrada = false;
      return;
    }
    void this.servicio.refrescarMesas();
  }

  /** Clase de la barra de estado de una mesa, según lo peor que tenga. */
  barraMesa(mesa: { noOperativo: number; observacion: number; operativo: number }): string {
    if (mesa.noOperativo > 0) {
      return 'reg-card estado--no';
    }
    if (mesa.observacion > 0) {
      return 'reg-card estado--obs';
    }
    return mesa.operativo > 0 ? 'reg-card estado--ok' : 'reg-card';
  }

  cambiarTipo(valor: unknown): void {
    void this.servicio.cambiarTipo(tipoElemento(typeof valor === 'string' ? valor : null));
  }

  abrirMesa(mesaId: number): void {
    void this.router.navigateByUrl(`/mesa/${mesaId}`);
  }

  irPorId(): void {
    const id = Number(this.idManual());
    if (Number.isInteger(id) && id > 0) {
      void this.router.navigateByUrl(`/mesa/${id}`);
    }
  }

  prepararTerreno(): void {
    void this.router.navigateByUrl('/preparar-terreno');
  }
}
