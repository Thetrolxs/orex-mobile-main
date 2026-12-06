import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { SecureStorageService } from '../native/secure-storage/secure-storage.service';
import { APP_CONFIG } from '../config/app-config';

const TOKEN_KEY = 'orex.auth.token';

export interface LoginCredentials {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface Account {
  login: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  authorities: string[];
}

/**
 * Autenticación contra el backend OREX (JHipster) por JWT.
 * El token se guarda mediante el adaptador de almacenamiento seguro.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly secureStorage = inject(SecureStorageService);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /** Cuenta del usuario autenticado */
  readonly account = signal<Account | null>(null);

  /**
   * Realiza el login contra /api/authenticate y guarda el JWT en almacenamiento seguro.
   */
  async login(credentials: LoginCredentials): Promise<void> {
    const response = await firstValueFrom(
      this.http.post<{ id_token: string }>(`${this.apiUrl}/authenticate`, {
        username: credentials.username,
        password: credentials.password,
        rememberMe: credentials.rememberMe ?? false,
      }),
    );

    if (!response?.id_token) {
      throw new Error('La respuesta de autenticación no incluye id_token.');
    }
    await this.setToken(response.id_token);
  }

  /**
   * Cierra la sesión local eliminando el token seguro.
   */
  async logout(): Promise<void> {
    this.account.set(null);
    await this.secureStorage.removeItem(TOKEN_KEY);
  }

  async getToken(): Promise<string | null> {
    return await this.secureStorage.getItem(TOKEN_KEY);
  }

  async isAuthenticated(): Promise<boolean> {
    return (await this.getToken()) !== null;
  }

  /** Recupera la información mínima de la cuenta del usuario desde /api/account */
  async fetchAccount(): Promise<Account> {
    const account = await firstValueFrom(this.http.get<Account>(`${this.apiUrl}/account`));
    this.account.set(account);
    return account;
  }

  private async setToken(token: string): Promise<void> {
    await this.secureStorage.setItem(TOKEN_KEY, token);
  }
}
