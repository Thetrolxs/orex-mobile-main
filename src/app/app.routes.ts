import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'welcome', pathMatch: 'full' },
  {
    path: 'welcome',
    title: 'Bienvenida · OREX Mobile',
    loadComponent: () => import('./features/welcome/welcome').then(m => m.WelcomePage),
  },
  {
    path: 'login',
    title: 'Iniciar sesión · OREX Mobile',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then(m => m.LoginPage),
  },
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadComponent: () => import('./features/tabs/tabs.page').then(m => m.TabsPage),
    children: [
      { path: 'inicio', title: 'Inicio · OREX Mobile', loadComponent: () => import('./features/home/home.page').then(m => m.HomePage) },
      {
        path: 'cuenta',
        title: 'Cuenta · OREX Mobile',
        loadComponent: () => import('./features/cuenta/cuenta.page').then(m => m.CuentaPage),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
  // Ruta anterior de Inicio. Se conserva para los enlaces ya guardados.
  { path: 'home', redirectTo: 'tabs/inicio', pathMatch: 'full' },
  {
    path: 'scanner',
    title: 'Escanear · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/scanner/scanner.page').then(m => m.ScannerPage),
  },
  {
    path: 'preparar-terreno',
    title: 'Preparar terreno · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/preparar-terreno/preparar-terreno.page').then(m => m.PrepararTerrenoPage),
  },
  {
    path: 'sincronizacion',
    title: 'Sincronización · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/sincronizacion/sincronizacion.page').then(m => m.SincronizacionPage),
  },
  {
    path: 'explorar',
    title: 'Explorar · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/explorar/explorar.page').then(m => m.ExplorarPage),
  },
  {
    path: 'mesa/:id',
    title: 'Mesa · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/mesa/mesa.page').then(m => m.MesaPage),
  },
  {
    path: 'registro/:clase/:tipo/:id',
    title: 'Registro · OREX Mobile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/registro/registro.page').then(m => m.RegistroPage),
  },
  { path: '**', redirectTo: 'login' },
];
