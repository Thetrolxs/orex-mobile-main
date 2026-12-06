import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Chip de conexión para la barra superior. El estado se entrega desde la página. */
@Component({
  selector: 'app-conexion-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './conexion-chip.component.scss',
  template: '<span class="chip" [class.chip--off]="!enLinea()" role="status">{{ enLinea() ? "En línea" : "Sin conexión" }}</span>',
})
export class ConexionChipComponent {
  readonly enLinea = input.required<boolean>();
}
