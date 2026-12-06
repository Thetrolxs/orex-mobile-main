import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonProgressBar,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, chevronDownOutline, chevronForwardOutline, cloudDownloadOutline, warningOutline } from 'ionicons/icons';

import { MesaOpcion, PrepararTerrenoService } from './preparar-terreno.service';

type EstadoCorrea = 'all' | 'some' | 'none';

@Component({
  selector: 'app-preparar-terreno',
  standalone: true,
  templateUrl: './preparar-terreno.page.html',
  styleUrls: ['./preparar-terreno.page.scss'],
  imports: [
    DatePipe,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonFooter,
    IonList,
    IonItem,
    IonLabel,
    IonCheckbox,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonButton,
    IonIcon,
    IonProgressBar,
    IonSpinner,
    IonNote,
  ],
})
export class PrepararTerrenoPage implements OnInit {
  private readonly servicio = inject(PrepararTerrenoService);

  readonly faenas = this.servicio.faenas;
  readonly estado = this.servicio.estado;
  readonly cargando = this.servicio.cargando;
  readonly descargando = this.servicio.descargando;
  readonly progreso = this.servicio.progreso;
  readonly resultado = this.servicio.resultado;
  readonly error = this.servicio.error;
  readonly mesasPorCorrea = this.servicio.mesasPorCorrea;
  readonly cargandoMesas = this.servicio.cargandoMesas;

  readonly faenaSeleccionada = signal<number | null>(null);
  readonly seleccion = signal<ReadonlySet<number>>(new Set());
  readonly filtro = signal('');
  readonly expandidas = signal<ReadonlySet<number>>(new Set());

  readonly todasLasMesas = computed(() => this.mesasPorCorrea().flatMap(c => c.mesas.map(m => m.id)));
  readonly totalMesas = computed(() => this.todasLasMesas().length);
  readonly contarSeleccionadas = computed(() => this.seleccion().size);
  /** Hay una faena elegida con mesas ya cargadas: se muestra la barra fija de descarga. */
  readonly puedeElegirMesas = computed(
    () => !this.cargando() && this.faenaSeleccionada() !== null && !this.cargandoMesas() && this.mesasPorCorrea().length > 0,
  );

  constructor() {
    addIcons({ cloudDownloadOutline, checkmarkCircleOutline, warningOutline, chevronDownOutline, chevronForwardOutline });
  }

  ngOnInit(): void {
    void this.servicio.cargar();
  }

  onFaenaChange(faenaId: number): void {
    this.faenaSeleccionada.set(faenaId);
    this.seleccion.set(new Set());
    this.filtro.set('');
    this.expandidas.set(new Set());
    void this.servicio.cargarMesas(faenaId);
  }

  estaSeleccionada(id: number): boolean {
    return this.seleccion().has(id);
  }

  toggleMesa(id: number): void {
    const siguiente = new Set(this.seleccion());
    if (siguiente.has(id)) {
      siguiente.delete(id);
    } else {
      siguiente.add(id);
    }
    this.seleccion.set(siguiente);
  }

  estadoCorrea(correaId: number): EstadoCorrea {
    const ids = this.idsDeCorrea(correaId);
    if (ids.length === 0) {
      return 'none';
    }
    const sel = this.seleccion();
    const marcadas = ids.filter(id => sel.has(id)).length;
    return marcadas === 0 ? 'none' : marcadas === ids.length ? 'all' : 'some';
  }

  toggleCorrea(correaId: number): void {
    const ids = this.idsDeCorrea(correaId);
    const siguiente = new Set(this.seleccion());
    if (this.estadoCorrea(correaId) === 'all') {
      ids.forEach(id => siguiente.delete(id));
    } else {
      ids.forEach(id => siguiente.add(id));
    }
    this.seleccion.set(siguiente);
  }

  estaTodas(): boolean {
    const total = this.totalMesas();
    return total > 0 && this.seleccion().size === total;
  }

  toggleTodas(): void {
    this.seleccion.set(this.estaTodas() ? new Set() : new Set(this.todasLasMesas()));
  }

  estaExpandida(correaId: number): boolean {
    return this.expandidas().has(correaId);
  }

  toggleExpandida(correaId: number): void {
    const siguiente = new Set(this.expandidas());
    if (siguiente.has(correaId)) {
      siguiente.delete(correaId);
    } else {
      siguiente.add(correaId);
    }
    this.expandidas.set(siguiente);
  }

  /** Mesas de una correa que calzan con el buscador (por identificador). */
  mesasVisibles(mesas: readonly MesaOpcion[]): MesaOpcion[] {
    const texto = this.filtro().trim().toUpperCase();
    if (!texto) {
      return [...mesas];
    }
    return mesas.filter(m => (m.identificador ?? '').toUpperCase().includes(texto));
  }

  descargar(): void {
    const faenaId = this.faenaSeleccionada();
    if (faenaId == null || this.descargando() || this.seleccion().size === 0) {
      return;
    }
    const ids = [...this.seleccion()];
    void this.servicio.descargar(faenaId, ids, ids.length === this.totalMesas());
  }

  private idsDeCorrea(correaId: number): number[] {
    const grupo = this.mesasPorCorrea().find(c => c.correa.id === correaId);
    return grupo ? grupo.mesas.map(m => m.id) : [];
  }
}
