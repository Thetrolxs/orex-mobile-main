import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  private onlineSignal = signal<boolean>(true);
  public readonly isOnline = this.onlineSignal.asReadonly();

  constructor() {
    void this.initNetworkListener();
  }

  private async initNetworkListener(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this.onlineSignal.set(status.connected);

      await Network.addListener('networkStatusChange', estado => this.onlineSignal.set(estado.connected));
    } catch (error) {
      console.error('Error initializing network status listener', error);
    }
  }

  public async checkConnection(): Promise<boolean> {
    const status = await Network.getStatus();
    this.onlineSignal.set(status.connected);
    return status.connected;
  }
}
