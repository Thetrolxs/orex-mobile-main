import { DOCUMENT, DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  IonAccordion,
  IonAccordionGroup,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonNote,
  IonProgressBar,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ViewWillEnter,
  ViewWillLeave,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, checkmarkDoneOutline, checkmarkOutline, cloudDownloadOutline } from 'ionicons/icons';

import { barraClase, etiquetaClase } from '../../shared/registros/clases';
import { etiquetaEstado } from '../../shared/ui/estado';
import { EstadoBadgeComponent } from '../../shared/ui/estado-badge/estado-badge.component';
import { construirGrafico, marcaEstado } from './mesa.grafico';
import { MesaService } from './mesa.service';
import { ElementoRevisable, claveRevision, polinesPorRevisar, puedeRevisar, revisadosHoy, todosRevisados } from './mesa.vista';
import { RevisionService } from './revision.service';

@Component({
  selector: 'app-mesa',
  standalone: true,
  templateUrl: './mesa.page.html',
  styleUrls: ['./mesa.page.scss'],
  imports: [
    DatePipe,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSpinner,
    IonNote,
    IonProgressBar,
    IonButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonText,
    IonAccordionGroup,
    IonAccordion,
    EstadoBadgeComponent,
  ],
})
export class MesaPage implements OnInit, ViewWillEnter, ViewWillLeave {
  private readonly servicio = inject(MesaService);
  private readonly revisiones = inject(RevisionService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly cargando = this.servicio.cargando;
  readonly contexto = this.servicio.contexto;
  readonly estaciones = this.servicio.estaciones;
  readonly noEncontrada = this.servicio.noEncontrada;
  readonly registros = this.servicio.registros;
  readonly idInvalido = signal(false);
  /** Polines y estaciones ya revisados hoy en este equipo. Su botón queda marcado y no se repite el registro. */
  readonly revisados = computed(() => revisadosHoy(this.registros()));
  /** Evita registrar dos veces si se toca el botón de nuevo mientras se guarda. */
  private readonly guardando = new Set<string>();

  /**
   * Estación abierta en el acordeón. Parte con la que se escaneó, si se llegó por el QR de una estación
   * o de un polín, y sigue lo que el usuario abre o cierra, para resaltar su columna en el gráfico.
   */
  readonly estacionDestacada = signal<string | null>(null);

  /** Gráfico de la mesa: una columna por estación, con el estado de cada polín y lo registrado hoy. */
  readonly grafico = computed(() => construirGrafico(this.estaciones(), this.registros()));
  /** Parte de la mesa que ya tiene registro hoy, de 0 a 1, para la barra de avance. */
  readonly avance = computed(() => {
    const g = this.grafico();
    return g.polines > 0 ? g.conRegistroHoy / g.polines : 0;
  });

  /** Color de cada estado para el mapa de calor de la mesa. Usa los tokens del tema, iguales a la web. */
  private readonly colores: Record<string, string> = {
    OPERATIVO: 'var(--green)',
    OBSERVACION: 'var(--amber)',
    NO_OPERATIVO: 'var(--red)',
  };

  /**
   * Relleno de las celdas del gráfico y de la leyenda, que llevan un signo encima. Son los tonos de texto,
   * donde el signo blanco se lee. El ámbar se mantiene y su signo va en tinta.
   */
  private readonly coloresCelda: Record<string, string> = {
    OPERATIVO: 'var(--ok-fg)',
    OBSERVACION: 'var(--amber)',
    NO_OPERATIVO: 'var(--no-fg)',
  };

  private mesaId: number | null = null;
  /** La página puede seguir viva en la pila de navegación sin estar a la vista. */
  private visible = false;
  /** Evita recargar dos veces en la primera entrada (ngOnInit ya cargó). */
  private primeraEntrada = true;

  constructor() {
    addIcons({ cloudDownloadOutline, checkmarkOutline, checkmarkCircleOutline, checkmarkDoneOutline });
    // Con la mesa a la vista, un cambio local (p. ej. terminó la sincronización) repinta estados y registros.
    // La llamada se difiere fuera del effect para no escribir señales dentro de él (NG0600).
    let primeraLectura = true;
    effect(() => {
      this.servicio.revision();
      if (primeraLectura) {
        primeraLectura = false;
        return;
      }
      setTimeout(() => this.refrescarSiVisible());
    });
  }

  /** Color del polín según su estado; gris si no tiene estado conocido. */
  colorPolin(estado: string | null): string {
    return (estado && this.colores[estado]) || 'var(--faint)';
  }

  /** Relleno de una celda del gráfico según su estado; gris de texto si no tiene estado conocido. */
  colorCelda(estado: string | null): string {
    return (estado && this.coloresCelda[estado]) || 'var(--muted)';
  }

  /** Signo que acompaña al color de la franja de la estación. */
  marcaEstado(estado: string | null): string {
    return marcaEstado(estado);
  }

  /** Etiqueta legible de un estado o de la condición de un registro. */
  etiqueta(estado: string | null): string {
    return etiquetaEstado(estado);
  }

  /** Marca que acompaña al color en el mapa de la mesa, para no depender solo de él. */
  marca(estado: string | null): string {
    if (estado === 'NO_OPERATIVO') {
      return '!';
    }
    return estado === 'OBSERVACION' ? '·' : '';
  }

  /** Nombre de la clase de un registro: inspección, mantenimiento o revisión. */
  etiquetaClase(clase: string): string {
    return etiquetaClase(clase);
  }

  /** Clases de la tarjeta de un registro, con la barra del color de su clase. */
  claseRegistro(clase: string): string {
    return `reg-card ${barraClase(clase)}`;
  }

  /** La revisión rápida solo se ofrece si el polín o la estación está bien. */
  puedeRevisar(estado: string | null): boolean {
    return puedeRevisar(estado);
  }

  yaRevisado(tipo: 'POLIN' | 'ESTACION', id: number): boolean {
    return this.revisados().has(claveRevision(tipo, id));
  }

  /** Registra con un toque que el polín está bien, o la estación completa si no se indica polín. */
  async revisar(estacion: ElementoRevisable, polin: ElementoRevisable | null = null): Promise<void> {
    const clave = polin ? claveRevision('POLIN', polin.id) : claveRevision('ESTACION', estacion.id);
    if (this.mesaId === null || this.guardando.has(clave) || this.revisados().has(clave)) {
      return;
    }
    this.guardando.add(clave);
    try {
      await this.revisiones.revisar(this.mesaId, estacion, polin);
    } finally {
      this.guardando.delete(clave);
    }
  }

  /** Polines que registraría «revisar todos» en una estación. Vacío si alguno no cumple el requisito. */
  porRevisar(polines: readonly ElementoRevisable[]): ElementoRevisable[] {
    return polinesPorRevisar(polines, this.revisados());
  }

  todosRevisados(polines: readonly ElementoRevisable[]): boolean {
    return todosRevisados(polines, this.revisados());
  }

  /** Registra con un toque la revisión de todos los polines de la estación que aún no la tienen hoy. */
  async revisarTodos(estacion: ElementoRevisable, polines: readonly ElementoRevisable[]): Promise<void> {
    const clave = `TODOS:${estacion.id}`;
    const pendientes = this.porRevisar(polines);
    if (this.mesaId === null || this.guardando.has(clave) || pendientes.length === 0) {
      return;
    }
    this.guardando.add(clave);
    try {
      await this.revisiones.revisarPolines(this.mesaId, estacion, pendientes);
    } finally {
      this.guardando.delete(clave);
    }
  }

  /** Texto del estado de sincronización de un registro. */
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

  /** Badge del estado de sincronización: pendiente en ámbar, sincronizado en verde, rechazado en rojo. */
  claseSync(estado: string): string {
    if (estado === 'SYNCED') {
      return 'badge badge--ok';
    }
    return estado === 'FAILED_PERMANENT' ? 'badge badge--no' : 'badge badge--obs';
  }

  async ngOnInit(): Promise<void> {
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.idInvalido.set(true);
      return;
    }
    const estacion = Number(this.ruta.snapshot.queryParamMap.get('estacion'));
    if (Number.isInteger(estacion) && estacion > 0) {
      this.estacionDestacada.set(`est-${estacion}`);
    }
    this.mesaId = id;
    await this.servicio.cargar(id);
    this.centrarEstacionDestacada();
  }

  /**
   * Al volver a la mesa (p. ej. tras guardar una inspección) se repintan sus estados. Ionic reutiliza
   * la página que quedó en la pila, así que ngOnInit no vuelve a correr.
   */
  ionViewWillEnter(): void {
    this.visible = true;
    if (this.primeraEntrada) {
      this.primeraEntrada = false;
      return;
    }
    this.refrescarSiVisible();
  }

  ionViewWillLeave(): void {
    this.visible = false;
  }

  private refrescarSiVisible(): void {
    if (this.visible && this.mesaId !== null) {
      void this.servicio.refrescar(this.mesaId);
    }
  }

  /** Lleva a la vista la estación destacada, una vez que el acordeón ya se renderizó. */
  private centrarEstacionDestacada(bloque: ScrollLogicalPosition = 'center'): void {
    const destacada = this.estacionDestacada();
    if (!destacada) {
      return;
    }
    setTimeout(() => this.document.getElementById(destacada)?.scrollIntoView({ behavior: 'smooth', block: bloque }), 350);
  }

  /** Toque en una columna del gráfico: abre esa estación y lleva la pantalla hasta su cabecera. */
  abrirEstacion(clave: string): void {
    this.estacionDestacada.set(clave);
    this.centrarEstacionDestacada('start');
  }

  /** El acordeón avisa qué estación quedó abierta, o ninguna si se cerró. */
  onAcordeon(evento: Event): void {
    // El evento sube desde cualquier componente de Ionic de adentro; solo interesa el del grupo.
    if (evento.target !== evento.currentTarget) {
      return;
    }
    const valor = (evento as CustomEvent<{ value: unknown }>).detail?.value;
    this.estacionDestacada.set(typeof valor === 'string' && valor ? valor : null);
  }

  /** Texto para lectores de pantalla de una columna del gráfico. */
  rotuloColumna(columna: { nombre: string; estado: string | null; conRegistroHoy: number; celdas: readonly unknown[] }): string {
    const polines = columna.celdas.filter(celda => celda !== null).length;
    return `Abrir ${columna.nombre}, estación ${this.etiqueta(columna.estado).toLowerCase()}, ${columna.conRegistroHoy} de ${polines} polines con registro hoy`;
  }

  prepararTerreno(): void {
    void this.router.navigateByUrl('/preparar-terreno');
  }
}
