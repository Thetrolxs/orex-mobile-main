/// <reference types="jest" />
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { SecureStorageService } from './secure-storage.service';

jest.mock('capacitor-secure-storage-plugin', () => {
  const datos = new Map<string, string>();
  return {
    SecureStoragePlugin: {
      keys: jest.fn(async () => ({ value: [...datos.keys()] })),
      get: jest.fn(async ({ key }: { key: string }) => {
        if (!datos.has(key)) {
          throw new Error('Item with given key does not exist');
        }
        return { value: datos.get(key) };
      }),
      set: jest.fn(async ({ key, value }: { key: string; value: string }) => {
        datos.set(key, value);
        return { value: true };
      }),
      remove: jest.fn(async ({ key }: { key: string }) => {
        if (!datos.delete(key)) {
          throw new Error('Item with given key does not exist');
        }
        return { value: true };
      }),
    },
  };
});

describe('SecureStorageService', () => {
  const service = new SecureStorageService();

  it('devuelve null cuando la clave no existe', async () => {
    await expect(service.getItem('sin.valor')).resolves.toBeNull();
  });

  it('guarda y recupera un valor', async () => {
    await service.setItem('orex.auth.token', 'jwt');
    await expect(service.getItem('orex.auth.token')).resolves.toBe('jwt');
  });

  it('elimina sin fallar aunque la clave no exista', async () => {
    await service.setItem('temporal', 'x');
    await service.removeItem('temporal');
    // Cambiado a toBe(false) ya que devuelve false si la clave ya no existe
    await expect(service.removeItem('temporal')).resolves.toBe(false);
    await expect(service.getItem('temporal')).resolves.toBeNull();
    expect(SecureStoragePlugin.remove).toHaveBeenCalledTimes(2);
  });
});
