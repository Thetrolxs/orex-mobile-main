/** Qué se cuenta en los resúmenes: los polines o las estaciones. */
export type TipoElemento = 'POLIN' | 'ESTACION';

export const TIPOS_ELEMENTO: readonly TipoElemento[] = ['POLIN', 'ESTACION'];

/** Palabras de un tipo de elemento, con su género, para armar los textos de las pantallas. */
export interface VocabularioElemento {
  readonly uno: string;
  readonly varios: string;
  /** «crítico» o «crítica», según el género. */
  readonly critico: string;
  readonly criticos: string;
  readonly operativos: string;
}

const VOCABULARIO: Record<TipoElemento, VocabularioElemento> = {
  POLIN: { uno: 'polín', varios: 'polines', critico: 'crítico', criticos: 'críticos', operativos: 'operativos' },
  ESTACION: { uno: 'estación', varios: 'estaciones', critico: 'crítica', criticos: 'críticas', operativos: 'operativas' },
};

export function vocabulario(tipo: TipoElemento): VocabularioElemento {
  return VOCABULARIO[tipo];
}

/** Lee un tipo desde un texto externo, como un parámetro de la URL. Cualquier otro valor es POLIN. */
export function tipoElemento(valor: string | null | undefined): TipoElemento {
  return valor === 'ESTACION' ? 'ESTACION' : 'POLIN';
}
