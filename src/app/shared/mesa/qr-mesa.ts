/** Tipo de entidad codificada en un QR de OREX. */
export type TipoEntidadQr = 'mesa' | 'estacion' | 'polin';

/** Resultado de interpretar un QR de mesa, estación o polín. */
export interface EntidadQr {
  readonly tipo: TipoEntidadQr;
  readonly id: number;
}

/** Rutas de los QR de OREX. El sufijo /view es opcional y se tolera una barra final. */
const RUTAS: readonly { readonly tipo: TipoEntidadQr; readonly patron: RegExp }[] = [
  { tipo: 'mesa', patron: /^\/mesa-trabajo\/(\d+)(?:\/view)?\/?$/ },
  { tipo: 'estacion', patron: /^\/estacion\/(\d+)(?:\/view)?\/?$/ },
  { tipo: 'polin', patron: /^\/polin\/(\d+)(?:\/view)?\/?$/ },
];

/**
 * Interpreta el contenido de un QR de OREX con forma `https://orex.cl/{segmento}/{id}/view`,
 * para mesa (`mesa-trabajo`), estación (`estacion`) o polín (`polin`). Tolera el host y el esquema,
 * porque el mismo QR se lee en producción y en los ambientes de prueba. Ignora query y fragmento.
 * Devuelve null si el texto no es un QR reconocido o el id no es un entero positivo.
 */
export function parsearQr(texto: string): EntidadQr | null {
  const limpio = texto?.trim();
  if (!limpio) {
    return null;
  }

  let ruta: string;
  try {
    ruta = new URL(limpio).pathname;
  } catch {
    return null;
  }

  for (const { tipo, patron } of RUTAS) {
    const coincidencia = patron.exec(ruta);
    if (coincidencia) {
      const id = Number(coincidencia[1]);
      return Number.isInteger(id) && id > 0 ? { tipo, id } : null;
    }
  }
  return null;
}
