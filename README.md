# OREX Mobile

App móvil de terreno del sistema **OREX**, orientada a la inspección y el mantenimiento de polines de correas transportadoras en faenas mineras. Es la herramienta que usa el inspector en terreno y consume el backend OREX (JHipster) por REST con autenticación JWT.

Proyecto de título (Capstone) — Ingeniería en Computación e Informática, UCN. Empresa cliente: GESTA (Gesta Servicios a la Minería SpA).

## Stack

- **Ionic 8** + **Angular 18** (componentes standalone) + **Capacitor 8**, TypeScript.
- Autenticación JWT contra el backend OREX. El token se guarda mediante el adaptador `core/native/secure-storage`.
- Peticiones HTTP nativas con CapacitorHttp (sin CORS desde el WebView).
- Pruebas unitarias con **Jest**, e2e con **Cypress**.
- **Prettier** + **ESLint** (flat config) con hooks **husky** + **lint-staged**.

## Requisitos

- Node 22+ y npm 10+.
- Para compilar Android: Android Studio + JDK 21. Para iOS: macOS + Xcode (plataforma aún no incorporada).

## Puesta en marcha

```bash
npm install
npm start          # servidor de desarrollo en http://localhost:4200
```

## Ambientes

| Ambiente | Build Angular        | Flavor Android | App ID                              | Backend                                                    |
| -------- | -------------------- | -------------- | ----------------------------------- | ---------------------------------------------------------- |
| DEV      | `npm start`          | —              | —                                   | `/api` por `proxy.conf.json` hacia `http://localhost:8090` |
| TEST     | `npm run build:test` | `qa`           | `cl.orex.mobile.test` ("OREX Test") | `http://localhost:8090/api` (backend OREX local)           |
| PROD     | `npm run build:prod` | `prod`         | `cl.orex.mobile`                    | `https://orex.cl/api`                                      |

Los parámetros viven en `src/environments/` y se leen con el token `APP_CONFIG` de `core/config`. No contienen secretos.

**Probar TEST en el emulador o en la S65.** Con el backend OREX corriendo en el puerto 8090 del PC y el dispositivo conectado por USB:

```bash
npm run cap:sync:test
adb reverse tcp:8090 tcp:8090
```

Luego abrir Android Studio (`npm run cap:android`), elegir la variante `qaDebug` y ejecutar. El flavor `qa` es el único que permite HTTP sin cifrar, y solo hacia `localhost` y `10.0.2.2`.

## Scripts

| Script                                 | Descripción                                          |
| -------------------------------------- | ---------------------------------------------------- |
| `npm start`                            | Servidor de desarrollo (`ng serve`).                 |
| `npm run build` / `npm run build:prod` | Build de desarrollo / producción (salida en `www/`). |
| `npm test`                             | Pruebas unitarias con Jest.                          |
| `npm run lint`                         | ESLint sobre el proyecto.                            |
| `npm run prettier:write`               | Formatea el código con Prettier.                     |
| `npm run build:test`                   | Build TEST (backend local).                          |
| `npm run cap:sync:test`                | Build TEST y sincroniza Android.                     |
| `npm run cap:sync:prod`                | Build PROD y sincroniza Android.                     |
| `npm run cap:android`                  | Abre el proyecto Android en Android Studio.          |
| `npm run cypress:open`                 | Abre el runner de Cypress.                           |

## Estructura

```
src/app/
  core/          Servicios transversales (auth, config, native; luego api, db, repositories, sync)
  features/      Pantallas y flujos (login, home; luego scanner, mesa, records, sync-center, account)
  shared/        Componentes, directivas y pipes sin lógica de dominio
src/environments/  Parámetros por ambiente (DEV, TEST, PROD)
src/theme/         Tokens del tema visual
capacitor.config.ts  appId cl.orex.mobile, androidScheme https, CapacitorHttp activo

Las fronteras entre carpetas se validan con ESLint (`no-restricted-imports` en eslint.config.mjs).
Solo core/native y core/db pueden importar plugins de Capacitor.
```

## Alcance actual

Esta base entrega el esqueleto navegable con inicio de sesión. Las funcionalidades de terreno (captura con cámara, escaneo QR, trabajo offline con SQLite y cola de sincronización) se incorporan por sprint según la Carta Gantt del proyecto.
