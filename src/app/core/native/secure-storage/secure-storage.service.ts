import { Injectable } from '@angular/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

@Injectable({ providedIn: 'root' })
export class SecureStorageService {
  /**
   * Guarda un valor en el Keystore nativo.
   */
  async setItem(key: string, value: string): Promise<void> {
    try {
      await SecureStoragePlugin.set({ key, value });
    } catch (error) {
      console.error(`[SecureStorageService] Error crítico al guardar la clave "${key}":`, error);
      throw error;
    }
  }

  /**
   * Obtiene un valor. Si la clave no existe, el plugin lanza una excepción,
   * por lo que en el catch devolvemos null para indicar que no existe token (sin romper la app).
   */
  async getItem(key: string): Promise<string | null> {
    try {
      const { value } = await SecureStoragePlugin.get({ key });
      return value;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      return null;
    }
  }

  /**
   * Elimina una clave. Retorna un boolean para informarle al llamador si se eliminó correctamente.
   */
  async removeItem(key: string): Promise<boolean> {
    try {
      await SecureStoragePlugin.remove({ key });
      return true;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      return false;
    }
  }

  /**
   * Limpia todo el almacenamiento seguro.
   */
  async clear(): Promise<boolean> {
    try {
      await SecureStoragePlugin.clear();
      return true;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
      return false;
    }
  }
}
