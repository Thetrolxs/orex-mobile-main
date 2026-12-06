import { CamaraQrService } from './camara-qr.service';

interface Codigo {
  rawValue?: string;
  displayValue?: string;
}
type Listener = (evento: { barcodes: Codigo[] }) => void;

const estado = {
  supported: true,
  permiso: 'granted' as string,
  listener: null as Listener | null,
  startOptions: null as unknown,
  removed: false,
  stopped: false,
};

jest.mock('@capacitor-mlkit/barcode-scanning', () => ({
  BarcodeFormat: { QrCode: 'QR_CODE' },
  LensFacing: { Back: 'BACK' },
  BarcodeScanner: {
    isSupported: jest.fn(async () => ({ supported: estado.supported })),
    checkPermissions: jest.fn(async () => ({ camera: estado.permiso })),
    requestPermissions: jest.fn(async () => ({ camera: estado.permiso })),
    openSettings: jest.fn(async () => undefined),
    addListener: jest.fn(async (_evento: string, fn: Listener) => {
      estado.listener = fn;
      return {
        remove: async () => {
          estado.removed = true;
          estado.listener = null;
        },
      };
    }),
    startScan: jest.fn(async (options: unknown) => {
      estado.startOptions = options;
    }),
    stopScan: jest.fn(async () => {
      estado.stopped = true;
    }),
  },
}));

describe('CamaraQrService', () => {
  let service: CamaraQrService;

  beforeEach(() => {
    estado.supported = true;
    estado.permiso = 'granted';
    estado.listener = null;
    estado.startOptions = null;
    estado.removed = false;
    estado.stopped = false;
    jest.clearAllMocks();
    service = new CamaraQrService();
  });

  it('informa si el escaneo está soportado', async () => {
    estado.supported = false;
    expect(await service.soportado()).toBe(false);
  });

  it('normaliza limited como concedido y denied como denegado', async () => {
    estado.permiso = 'limited';
    expect(await service.pedirPermiso()).toBe('granted');
    estado.permiso = 'denied';
    expect(await service.pedirPermiso()).toBe('denied');
    estado.permiso = 'prompt';
    expect(await service.permiso()).toBe('prompt');
  });

  it('escanea solo QR por la cámara trasera y entrega el valor leído', async () => {
    const leidas: string[] = [];
    await service.iniciar(texto => leidas.push(texto));

    expect(estado.startOptions).toEqual({ formats: ['QR_CODE'], lensFacing: 'BACK' });
    estado.listener?.({ barcodes: [{ rawValue: 'https://orex.cl/mesa-trabajo/12/view' }] });
    expect(leidas).toEqual(['https://orex.cl/mesa-trabajo/12/view']);
  });

  it('no abre una segunda sesión si ya hay una activa', async () => {
    const { BarcodeScanner } = jest.requireMock('@capacitor-mlkit/barcode-scanning');
    await service.iniciar(() => undefined);
    await service.iniciar(() => undefined);
    expect(BarcodeScanner.addListener).toHaveBeenCalledTimes(1);
  });

  it('al detener quita el listener y apaga la cámara', async () => {
    await service.iniciar(() => undefined);
    await service.detener();
    expect(estado.removed).toBe(true);
    expect(estado.stopped).toBe(true);
  });
});
