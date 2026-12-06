import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { APP_CONFIG, AppConfig } from '../config/app-config';
import { SecureStorageService } from '../native/secure-storage/secure-storage.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const config: AppConfig = {
    ambiente: 'TEST',
    apiUrl: 'http://api',
    enviarClientOperationId: false,
    escrituraRemotaHabilitada: false,
  };
  let datos: Map<string, string>;
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    datos = new Map();
    const storage: Partial<SecureStorageService> = {
      getItem: async key => datos.get(key) ?? null,
      setItem: async (key, value) => void datos.set(key, value),
      removeItem: async key => datos.delete(key),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: config },
        { provide: SecureStorageService, useValue: storage },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('guarda el token en el almacenamiento seguro al iniciar sesión', async () => {
    const login = service.login({ username: 'inspector', password: 'clave', rememberMe: true });

    const req = http.expectOne('http://api/authenticate');
    expect(req.request.body).toEqual({ username: 'inspector', password: 'clave', rememberMe: true });
    req.flush({ id_token: 'jwt' });
    await login;

    await expect(service.getToken()).resolves.toBe('jwt');
    await expect(service.isAuthenticated()).resolves.toBe(true);
  });

  it('borra el token al cerrar sesión', async () => {
    datos.set('orex.auth.token', 'jwt');

    await service.logout();

    await expect(service.isAuthenticated()).resolves.toBe(false);
  });

  it('un 401 al cargar la cuenta no cierra la sesión local', async () => {
    datos.set('orex.auth.token', 'jwt-vencido');

    const cuenta = service.fetchAccount();
    // El token se lee de forma asíncrona antes de emitir la petición
    await Promise.resolve();
    http.expectOne('http://api/account').flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(cuenta).rejects.toBeTruthy();
    await expect(service.getToken()).resolves.toBe('jwt-vencido');
  });
});
