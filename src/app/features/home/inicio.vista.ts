import { CorreaResumen, ResumenFaena } from '../../core/repositories/catalogo/catalogo.model';
import { TipoElemento, vocabulario } from '../../shared/ui/elemento';
import { EstadoFiltro, miles } from '../../shared/ui/estado';

/** Badge de una fila: clase global del badge y su texto. */
export interface BadgeFila {
  readonly clase: string;
  readonly texto: string;
}

/** Una correa lista para pintar en la lista del Inicio. */
export interface FilaCorrea {
  readonly id: number;
  readonly titulo: string;
  readonly subtitulo: string;
  /** Clase `estado--*` de la tarjeta, según el peor estado presente en la correa. */
  readonly barra: string;
  readonly badges: readonly BadgeFila[];
}

/** Texto del dato duro bajo las cifras, en partes para destacar los números. */
export interface ParteDato {
  readonly texto: string;
  readonly fuerte: boolean;
}

function plural(cantidad: number, uno: string, varios: string): string {
  return `${miles(cantidad)} ${cantidad === 1 ? uno : varios}`;
}

/** Porcentaje con un decimal y coma. 10275 de 10296 → "99,8%". */
export function porcentaje(parte: number, total: number): string {
  if (total <= 0) {
    return '0%';
  }
  return `${((parte / total) * 100).toFixed(1).replace('.', ',')}%`;
}

function barra(correa: CorreaResumen): string {
  if (correa.totales.noOperativo > 0) {
    return 'estado--no';
  }
  if (correa.totales.observacion > 0) {
    return 'estado--obs';
  }
  return correa.totales.operativo > 0 ? 'estado--ok' : '';
}

function porTag(a: CorreaResumen, b: CorreaResumen): number {
  return (a.correa.tagId ?? '').localeCompare(b.correa.tagId ?? '', undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Correas a mostrar según el filtro. Sin filtro van todas, primero las que tienen más críticos.
 * Con críticos u observación quedan solo las que tienen elementos en ese estado. Con operativos van
 * todas, primero la de menor porcentaje operativo. El tipo indica si el resumen cuenta polines o estaciones.
 */
export function filasCorrea(resumen: ResumenFaena, filtro: EstadoFiltro | null, tipo: TipoElemento = 'POLIN'): FilaCorrea[] {
  const v = vocabulario(tipo);
  let correas = [...resumen.correas];
  if (filtro === 'NO_OPERATIVO') {
    correas = correas.filter(c => c.totales.noOperativo > 0);
  } else if (filtro === 'OBSERVACION') {
    correas = correas.filter(c => c.totales.observacion > 0);
  }

  correas.sort((a, b) => {
    if (filtro === 'OBSERVACION') {
      return b.totales.observacion - a.totales.observacion || porTag(a, b);
    }
    if (filtro === 'OPERATIVO') {
      const pa = a.totales.polines ? a.totales.operativo / a.totales.polines : 0;
      const pb = b.totales.polines ? b.totales.operativo / b.totales.polines : 0;
      return pa - pb || porTag(a, b);
    }
    return b.totales.noOperativo - a.totales.noOperativo || b.totales.observacion - a.totales.observacion || porTag(a, b);
  });

  return correas.map(correa => {
    const t = correa.totales;
    const base = { id: correa.correa.id, titulo: correa.correa.tagId || 'Correa', barra: barra(correa) };
    if (filtro === 'NO_OPERATIVO') {
      return {
        ...base,
        subtitulo: `En ${plural(t.mesasConCriticos, 'mesa', 'mesas')}`,
        badges: [{ clase: 'badge badge--no', texto: `${miles(t.noOperativo)} crít.` }],
      };
    }
    if (filtro === 'OBSERVACION') {
      return {
        ...base,
        subtitulo: `En ${plural(t.mesasConObservacion, 'mesa', 'mesas')}`,
        badges: [{ clase: 'badge badge--obs', texto: `${miles(t.observacion)} obs.` }],
      };
    }
    if (filtro === 'OPERATIVO') {
      return {
        ...base,
        subtitulo: `${miles(t.operativo)} de ${plural(t.polines, v.uno, v.varios)}`,
        badges: [{ clase: 'badge badge--ok', texto: porcentaje(t.operativo, t.polines) }],
      };
    }
    return {
      ...base,
      subtitulo: plural(correa.mesas.length, 'mesa', 'mesas'),
      badges: [
        { clase: t.noOperativo > 0 ? 'badge badge--no' : 'badge', texto: `${miles(t.noOperativo)} crít.` },
        { clase: t.observacion > 0 ? 'badge badge--obs' : 'badge', texto: `${miles(t.observacion)} obs.` },
      ],
    };
  });
}

/** Título de la lista de correas según el filtro. */
export function tituloLista(filtro: EstadoFiltro | null): string {
  switch (filtro) {
    case 'NO_OPERATIVO':
      return 'Correas con críticos';
    case 'OBSERVACION':
      return 'Correas con observación';
    case 'OPERATIVO':
      return 'Operativo por correa';
    default:
      return 'Por correa';
  }
}

/** Mensaje cuando el filtro no deja ninguna correa. */
export function mensajeVacio(filtro: EstadoFiltro | null, tipo: TipoElemento = 'POLIN'): string {
  const v = vocabulario(tipo);
  if (filtro === 'NO_OPERATIVO') {
    return `Ninguna correa tiene ${v.varios} ${v.criticos}.`;
  }
  if (filtro === 'OBSERVACION') {
    return `Ninguna correa tiene ${v.varios} en observación.`;
  }
  return 'No hay correas para mostrar.';
}

/** Dato duro de la faena según el filtro. Sin filtro habla de los críticos, que son el foco del Inicio. */
export function datoDuro(resumen: ResumenFaena, filtro: EstadoFiltro | null, tipo: TipoElemento = 'POLIN'): ParteDato[] {
  const v = vocabulario(tipo);
  const fuerte = (texto: string): ParteDato => ({ texto, fuerte: true });
  const normal = (texto: string): ParteDato => ({ texto, fuerte: false });
  const t = resumen.totales;

  if (filtro === 'OPERATIVO') {
    return [
      fuerte(miles(t.operativo)),
      normal(' de '),
      fuerte(miles(t.total)),
      normal(` ${v.varios} ${v.operativos}, `),
      fuerte(porcentaje(t.operativo, t.total)),
    ];
  }
  if (filtro === 'OBSERVACION') {
    const mesas = resumen.correas.reduce((suma, c) => suma + c.totales.mesasConObservacion, 0);
    const correas = resumen.correas.filter(c => c.totales.observacion > 0).length;
    return [
      fuerte(miles(t.observacion)),
      normal(t.observacion === 1 ? ` ${v.uno} en observación en ` : ` ${v.varios} en observación en `),
      fuerte(miles(mesas)),
      normal(mesas === 1 ? ' mesa de ' : ' mesas de '),
      fuerte(miles(correas)),
      normal(correas === 1 ? ' correa' : ' correas'),
    ];
  }
  const mesas = resumen.correas.reduce((suma, c) => suma + c.totales.mesasConCriticos, 0);
  const correas = resumen.correas.filter(c => c.totales.noOperativo > 0).length;
  if (t.noOperativo === 0) {
    return [normal(`Sin ${v.varios} ${v.criticos} en la faena`)];
  }
  return [
    fuerte(miles(t.noOperativo)),
    normal(t.noOperativo === 1 ? ` ${v.uno} ${v.critico} en ` : ` ${v.varios} ${v.criticos} en `),
    fuerte(miles(mesas)),
    normal(mesas === 1 ? ' mesa de ' : ' mesas de '),
    fuerte(miles(correas)),
    normal(correas === 1 ? ' correa' : ' correas'),
  ];
}
