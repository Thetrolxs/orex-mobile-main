# AGENTS.md — OREX Mobile

> App móvil de terreno del sistema OREX (inspección y mantenimiento de polines de correas transportadoras). Repo: `C:\DISOFT\OREXMOBILE-APP\orex-mobile`.
> **Reglas transversales** (git estricto, bitácora, UTF-8 sin BOM, ejecución de planes) viven en el workspace `C:\DISOFT\CLAUDE.md`. Aquí solo lo específico del proyecto.

## Bitácora

Fuera del repo, en `../_local/bitacora.md` — leer al iniciar sesión, actualizar al cerrar cada ciclo. Mantener la sección ⚠️ PENDIENTES ABIERTOS al tope. Docs de trabajo no versionados en `../_local/docs/`.

## Stack

- **Ionic 8 + Angular 18 (standalone) + Capacitor 8**, TypeScript.
- Cliente del backend OREX (JHipster / Spring) por REST + JWT. El backend vive en `C:\DISOFT\OREX\orex`.
- Token en `core/native/secure-storage` sobre `capacitor-secure-storage-plugin` (Android Keystore; en el navegador de desarrollo cae a localStorage).
- HTTP nativo con CapacitorHttp. Ambientes DEV/TEST/PROD en `src/environments/` vía `APP_CONFIG` (`core/config`). Flavors Android `qa` y `prod`.
- Fronteras de arquitectura validadas por ESLint (`no-restricted-imports`). Solo `core/native` y `core/db` importan plugins de Capacitor.
- Pruebas unitarias con **Jest** (`jest-preset-angular`); e2e con **Cypress**.
- Formato **Prettier**, lint **ESLint** (flat config, angular-eslint). Hooks con **husky** + **lint-staged**.

## Gates antes de commit

Correr en este orden y que todos pasen:

1. `npm run prettier:write` (o `prettier:check`)
2. `npm run lint`
3. `npm test`
4. `npm run build:prod`

## Estructura

- `src/app/core/auth/` — servicio de autenticación JWT, guard e interceptor.
- `src/app/features/` — pantallas y flujos (login, home). `src/app/shared/` — UI reutilizable sin lógica de dominio.
- `src/environments/` — `environment.ts` (prod, `https://orex.cl/api`) y `environment.development.ts` (local, `http://localhost:8080/api`).
- `capacitor.config.ts` — appId `cl.orex.mobile`, `webDir` = `www`, `androidScheme: https`.

## Convenciones de código

- Componentes standalone. Sufijos de clase `Page` / `Component`. Selectores con prefijo `app` o `page`, kebab-case.
- Prettier con comillas simples, ancho 140, `arrowParens: avoid`.

## Paleta y accesibilidad (WCAG 2.2 AA)

La paleta vive en `src/theme/variables.css`, con sus reglas de uso en la cabecera. `src/theme/paleta.spec.ts` mide los contrastes y falla si un cambio los rompe. Toda pantalla nueva las respeta.

- Texto sobre fondo claro en `--ink` o `--muted`. `--faint` es solo para gráficos, nunca texto.
- `--orange` es relleno y el texto encima va en `--on-orange`. Naranja como texto, borde o ícono es `--orange-fg`.
- Estados como texto, borde o relleno con texto blanco usan `--ok-fg`, `--obs-fg` y `--no-fg`. `--green`, `--amber` y `--red` son rellenos sin texto blanco. Sobre `--amber` el texto va en tinta.
- El foco se dibuja con `--focus`. Un color nuevo se agrega como token y con su par en la prueba, no como valor suelto en un componente.
- El color nunca es la única señal: cada estado lleva texto o signo.
- Cada pantalla lleva `role="heading" aria-level="1"` en su `ion-title`, `aria-label="Volver"` en el botón volver y `title` en su ruta. Los errores que aparecen solos llevan `role="alert"`.

## Commits

`tipo(scope): descripción en español`, con cuerpo de detalle técnico. Sin coautor. Conventional commits (feat, fix, refactor, chore, docs, test). `git push` solo con instrucción explícita del usuario.

## Notas / pendientes de config

- **minSdk = 24** (mínimo de Capacitor 8; la bitácora original apuntaba a 23, no es posible con Cap 8).
- **iOS**: la plataforma aún no se agrega (requiere macOS + Xcode). Al hacerlo, configurar `NSCameraUsageDescription` y `PrivacyInfo.xcprivacy`.
- **Permiso CAMERA (Android)** entra con la feature de captura de fotografías.
- **Los flavors `qa` y `prod` comparten el contenido web** (`android/app/src/main/assets/public`). El ambiente lo define el último `npm run cap:sync:test` o `cap:sync:prod`, no el flavor elegido en Android Studio. Sincronizar siempre el ambiente correcto antes de compilar. `android/app/ambiente-web.gradle` lo verifica al inicio de cada variante y detiene el build si el ambiente del bundle no es el del flavor, `TEST` para `qa` y `PROD` para `prod`. El ambiente se lee del campo `ambiente` de `src/environments/environment*.ts`, así que ese campo debe decir la verdad en cada archivo.
- **sql.js fijado en 1.11.0 (no subir).** jeep-sqlite 2.8.0 (SQLite en el navegador de DEV) trae empaquetado el código JS de sql.js 1.11 y espera su wasm, que se copia desde `node_modules/sql.js`. Desde sql.js 1.13 el wasm pide 38 imports y el código de jeep entrega 34, así que `ng serve` falla con `LinkError: Import #34` y la app abre sin base local. Al actualizar el plugin o jeep-sqlite, revisar en su README qué versión de sql.js embebe. No afecta a TEST/PROD, que usan SQLCipher nativo.
- **SQL portable.** Jest y DEV usan SQLite 3.45 (sql.js) y Android usa SQLCipher 4.17 (SQLite 3.53). Escribir SQL del núcleo común: nada de funciones de `extension-functions` de sql.js (median, stdev, sqrt…), FTS5 ni funciones nuevas de 3.46+. El plugin en Android además pide `returnMode` para usar `RETURNING` (preferir `ultimoId`) y convierte DELETE en UPDATE si la tabla tiene columnas `sql_deleted` y `last_modified`, así que no usar esos nombres.
- **`ng serve -c test` o `-c production` no abren SQLite en el navegador**, porque esos builds reemplazan la preparación web por un noop. Para el navegador usar `npm start` (development).
- **Jest** corre con `ESBUILD_WORKER_THREADS=0` (jest.config.js). Con los worker threads de esbuild y la caché fría, las suites `@jest-environment node` fallan por un choque con zone.js.
