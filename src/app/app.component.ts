import { Component, OnInit, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';

import { SyncCoordinador } from './core/sync/sync-coordinador.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  template: '<ion-app><ion-router-outlet></ion-router-outlet></ion-app>',
})
export class AppComponent implements OnInit {
  private readonly coordinador = inject(SyncCoordinador);

  ngOnInit(): void {
    this.coordinador.iniciar();
  }
}
