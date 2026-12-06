import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonFab, IonFabButton, IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { homeOutline, personOutline, scanOutline } from 'ionicons/icons';

/**
 * Contenedor de la navegación principal: pestañas Inicio y Cuenta, y botón central de escaneo.
 * El resto de las pantallas se abre fuera de las pestañas, a pantalla completa y con botón atrás.
 */
@Component({
  selector: 'app-tabs',
  standalone: true,
  templateUrl: './tabs.page.html',
  styleUrl: './tabs.page.scss',
  imports: [RouterLink, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonFab, IonFabButton],
})
export class TabsPage {
  constructor() {
    addIcons({ homeOutline, personOutline, scanOutline });
  }
}
