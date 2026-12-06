import { Filesystem } from '@capacitor/filesystem';

import { FotoStorageService } from './foto-storage.service';

jest.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: jest.fn(), readFile: jest.fn(), deleteFile: jest.fn() },
  Directory: { Data: 'DATA' },
}));

const fs = Filesystem as unknown as { writeFile: jest.Mock; readFile: jest.Mock; deleteFile: jest.Mock };

describe('FotoStorageService', () => {
  const service = new FotoStorageService();

  beforeEach(() => jest.clearAllMocks());

  it('guarda bajo fotos/ y devuelve la ruta relativa', async () => {
    fs.writeFile.mockResolvedValue({ uri: 'file://foto' });
    const ruta = await service.guardar('AAA', 'insp-1-general.jpeg');
    expect(ruta).toBe('fotos/insp-1-general.jpeg');
    expect(fs.writeFile).toHaveBeenCalledWith(expect.objectContaining({ path: 'fotos/insp-1-general.jpeg', data: 'AAA', recursive: true }));
  });

  it('lee una foto como base64', async () => {
    fs.readFile.mockResolvedValue({ data: 'BBB' });
    await expect(service.leer('fotos/x.jpeg')).resolves.toBe('BBB');
  });

  it('eliminar no falla si la foto no existe', async () => {
    fs.deleteFile.mockRejectedValue(new Error('File does not exist'));
    await expect(service.eliminar('fotos/x.jpeg')).resolves.toBeUndefined();
  });
});
