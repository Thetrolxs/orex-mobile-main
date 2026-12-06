import { Injectable } from '@angular/core';
import { App } from '@capacitor/app';
import { Observable } from 'rxjs';

/**
 * Adaptador del ciclo de vida de la app. Emite cuando vuelve a primer plano, para disparar
 * la sincronización (ADR-09). Es el único punto de la app que conoce el plugin de ciclo de vida.
 */
@Injectable({ providedIn: 'root' })
export class LifecycleService {
  /** Emite cada vez que la app se reanuda en primer plano. */
  readonly reanudado$ = new Observable<void>(subscriber => {
    const handle = App.addListener('resume', () => subscriber.next());
    return () => void handle.then(listener => listener.remove());
  });
}
