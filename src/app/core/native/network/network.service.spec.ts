/// <reference types="jest" />
import { Network } from '@capacitor/network';
import { NetworkService } from './network.service';

jest.mock('@capacitor/network', () => ({
  Network: {
    getStatus: jest.fn(),
    addListener: jest.fn(),
  },
}));

interface MockNetwork {
  getStatus: jest.Mock;
  addListener: jest.Mock;
}
const net = Network as unknown as MockNetwork;

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('NetworkService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    net.getStatus.mockResolvedValue({ connected: true });
    net.addListener.mockResolvedValue({ remove: jest.fn() });
  });

  it('checkConnection() refleja y guarda el estado informado por el plugin', async () => {
    const service = new NetworkService();
    net.getStatus.mockResolvedValueOnce({ connected: false });

    // Llamamos a checkConnection() que es el método real de tu NetworkService
    await expect(service.checkConnection()).resolves.toBe(false);
    expect(service.isOnline()).toBe(false);
  });

  it('actualiza la señal cuando el plugin emite un cambio de red', async () => {
    const service = new NetworkService();
    await flush();
    const handler = net.addListener.mock.calls[0]?.[1] as (estado: { connected: boolean }) => void;
    expect(handler).toBeDefined();

    handler({ connected: false });
    expect(service.isOnline()).toBe(false);

    handler({ connected: true });
    expect(service.isOnline()).toBe(true);
  });

  it('no rompe el arranque si el plugin falla', async () => {
    const consola = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    net.getStatus.mockRejectedValueOnce(new Error('sin plugin'));
    const service = new NetworkService();
    await flush();
    expect(service.isOnline()).toBe(true);
    consola.mockRestore();
  });
});
