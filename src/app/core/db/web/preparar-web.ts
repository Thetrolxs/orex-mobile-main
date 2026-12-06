/**
 * Prepara SQLite en el navegador (solo DEV): registra el componente jeep-sqlite, que usa el wasm de sql.js en /assets.
 * Se usa el build de custom elements porque el cargador lazy de Stencil no resuelve su chunk bajo Vite.
 * En los builds TEST y PROD angular.json reemplaza este archivo por preparar-web.noop.ts.
 */
export async function prepararWeb(): Promise<void> {
  const { defineCustomElement } = await import('jeep-sqlite/dist/components/jeep-sqlite');
  defineCustomElement();
  if (!document.querySelector('jeep-sqlite')) {
    document.body.appendChild(document.createElement('jeep-sqlite'));
  }
  await customElements.whenDefined('jeep-sqlite');
}
