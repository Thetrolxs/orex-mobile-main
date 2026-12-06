import { Camera } from '@capacitor/camera';

import { CameraService } from './camera.service';

jest.mock('@capacitor/camera', () => ({
  Camera: { getPhoto: jest.fn() },
  CameraResultType: { Base64: 'base64' },
  CameraSource: { Camera: 'CAMERA' },
}));

const camara = Camera as unknown as { getPhoto: jest.Mock };

describe('CameraService', () => {
  const service = new CameraService();

  beforeEach(() => jest.clearAllMocks());

  it('devuelve la foto capturada en base64', async () => {
    camara.getPhoto.mockResolvedValue({ base64String: 'AAA', format: 'jpeg' });
    await expect(service.capturar()).resolves.toEqual({ base64: 'AAA', formato: 'jpeg' });
  });

  it('devuelve null si el usuario cancela', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    camara.getPhoto.mockRejectedValue(new Error('User cancelled photos app'));
    await expect(service.capturar()).resolves.toBeNull();
    warn.mockRestore();
  });

  it('captura desde la cámara con compresión acotada', async () => {
    camara.getPhoto.mockResolvedValue({ base64String: 'x', format: 'jpeg' });
    await service.capturar();
    const opciones = camara.getPhoto.mock.calls[0][0];
    expect(opciones.source).toBe('CAMERA');
    expect(opciones.quality).toBeLessThanOrEqual(80);
    expect(opciones.width).toBeLessThanOrEqual(1600);
  });
});
