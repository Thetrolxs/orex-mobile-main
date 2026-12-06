import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonButton } from '@ionic/angular/standalone';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.html',
  styleUrls: ['./welcome.scss'],
  standalone: true,
  imports: [IonContent, IonButton],
})
export class WelcomePage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  async ngOnInit() {
    // Si ya existe una sesión guardada en el almacenamiento seguro, entra directamente
    const authenticated = await this.authService.isAuthenticated();
    if (authenticated) {
      this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    }
  }

  async navegar() {
    const isAuth = await this.authService.isAuthenticated();

    if (isAuth) {
      this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    } else {
      this.router.navigateByUrl('/login');
    }
  }
}
