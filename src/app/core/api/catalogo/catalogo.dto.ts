/**
 * DTO del catálogo jerárquico, escritos a mano a partir de los controladores de web.rest del backend OREX.
 * La especificación OpenAPI del backend no declara rutas, así que no sirve como fuente (D2-02).
 * Los enumerados se tipan como string para no romper si el backend agrega valores.
 * Cada nivel trae la referencia a su padre (solo el id) tal como la devuelven los mappers del backend,
 * así el repositorio puede enlazar la jerarquía descargada nivel por nivel.
 */

export interface RefId {
  id: number;
}

export interface ClienteMandanteDto {
  id: number;
  razonSocial?: string;
}

export interface FaenaDto {
  id: number;
  nombre?: string;
  clienteMandante?: ClienteMandanteDto;
}

export interface AreaDto {
  id: number;
  nombre?: string;
}

export interface AreaFaenaRef {
  id: number;
  area?: RefId;
  faena?: RefId;
}

export interface CorreaDto {
  id: number;
  tagId?: string;
  descripcion?: string;
  areaFaena?: AreaFaenaRef;
}

export interface MesaDto {
  id: number;
  identificador?: string;
  descripcion?: string;
  tipo?: string;
  correaTransportadora?: RefId;
}

export interface EstacionDto {
  id: number;
  identificador?: string;
  descripcion?: string;
  tipoEstacion?: string;
  cantidadPolines?: number;
  estado?: string;
  mesaTrabajo?: RefId;
}

export interface PolinDto {
  id: number;
  identificador?: string;
  descripcion?: string;
  posicionPolin?: string;
  tipoPolin?: string;
  estado?: string;
  codigoSap?: string;
  estacion?: RefId;
}
