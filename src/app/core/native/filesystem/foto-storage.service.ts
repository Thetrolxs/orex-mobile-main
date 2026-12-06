import { Injectable } from '@angular/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

/** Subcarpeta privada donde viven las fotos de evidencia. */
const CARPETA = 'fotos';

/**
 * Adaptador de almacenamiento de fotos en el sistema de archivos privado de la app (ADR-04).
 * Guarda base64 y devuelve una ruta relativa que se persiste en el registro.
 * Es el único punto de la app que conoce el plugin de filesystem.
 */
@Injectable({ providedIn: 'root' })
export class FotoStorageService {
  /** Guarda una foto base64 y devuelve su ruta relativa dentro del directorio de datos. */
  async guardar(base64: string, nombre: string): Promise<string> {
    const ruta = `${CARPETA}/${nombre}`;
    await Filesystem.writeFile({ path: ruta, data: base64, directory: Directory.Data, recursive: true });
    return ruta;
  }

  /** Lee una foto guardada como base64, para previsualizar o para la sincronización. */
  async leer(ruta: string): Promise<string> {
    const { data } = await Filesystem.readFile({ path: ruta, directory: Directory.Data });
    return typeof data === 'string' ? data : '';
  }

  /** Elimina una foto. No falla si ya no existe. */
  async eliminar(ruta: string): Promise<void> {
    try {
      await Filesystem.deleteFile({ path: ruta, directory: Directory.Data });
    } catch {
      // La foto ya no está, no hay nada que borrar.
    }
  }
}
