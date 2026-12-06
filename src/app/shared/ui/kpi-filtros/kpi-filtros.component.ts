import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { EstadoFiltro, miles } from '../estado';

/**
 * Las tres cifras de estado como botones de filtro. Tocar una la activa, tocar la activa la quita.
 * El filtro vive en la página, que lo enlaza con `[(filtro)]`.
 */
@Component({
  selector: 'app-kpi-filtros',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './kpi-filtros.component.html',
  styleUrl: './kpi-filtros.component.scss',
  host: { role: 'group', 'aria-label': 'Filtrar por estado' },
})
export class KpiFiltrosComponent {
  readonly criticos = input.required<number>();
  readonly observacion = input.required<number>();
  readonly operativos = input.required<number>();
  readonly filtro = model<EstadoFiltro | null>(null);

  protected readonly miles = miles;

  protected alternar(estado: EstadoFiltro): void {
    this.filtro.update(actual => (actual === estado ? null : estado));
  }
}
