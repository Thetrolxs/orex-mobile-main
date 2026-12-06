import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { claseBadgeEstado, etiquetaEstado } from '../estado';

/** Badge suave de estado. Usa las clases globales `.badge` para verse igual en todas las pantallas. */
@Component({
  selector: 'app-estado-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<span [class]="clase()">{{ etiqueta() }}</span>',
})
export class EstadoBadgeComponent {
  readonly estado = input<string | null>(null);
  /** Etiqueta corta de la guía visual (OK, OBS, Falla) en vez de la larga. */
  readonly corta = input(false);

  protected readonly clase = computed(() => claseBadgeEstado(this.estado()));
  protected readonly etiqueta = computed(() => etiquetaEstado(this.estado(), this.corta()));
}
