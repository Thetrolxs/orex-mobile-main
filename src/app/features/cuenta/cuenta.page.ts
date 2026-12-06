import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AlertController, IonButton, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, ViewWillEnter } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronForwardOutline, cloudDownloadOutline, listOutline, logOutOutline, personOutline, syncOutline } from 'ionicons/icons';

import { CuentaService } from './cuenta.service';
import { mensajeCierre } from './cuenta.vista';

/** Pestaña Cuenta: quién inició sesión, accesos de terreno y cierre de sesión. */
@Component({
  selector: 'app-cuenta',
  standalone: true,
  templateUrl: './cuenta.page.html',
  styleUrl: './cuenta.page.scss',
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon],
})
export class CuentaPage implements OnInit, ViewWillEnter {
  readonly servicio = inject(CuentaService);
  private readonly router = inject(Router);
  private readonly alertas = inject(AlertController);

  constructor() {
    addIcons({ chevronForwardOutline, cloudDownloadOutline, listOutline, logOutOutline, personOutline, syncOutline });
  }

  ngOnInit(): void {
    void this.servicio.cargarCuenta();
  }

  /** Al entrar a la pestaña deja al día el contador de pendientes. */
  ionViewWillEnter(): void {
    void this.servicio.refrescarPendientes();
  }

  /** Pide confirmación antes de salir, y avisa si quedan registros sin enviar. */
  async cerrarSesion(): Promise<void> {
    const alerta = await this.alertas.create({
      header: 'Cerrar sesión',
      message: mensajeCierre(this.servicio.pendientes()),
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Cerrar sesión', role: 'destructive' },
      ],
    });
    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    if (role !== 'destructive') {
      return;
    }
    await this.servicio.cerrarSesion();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
