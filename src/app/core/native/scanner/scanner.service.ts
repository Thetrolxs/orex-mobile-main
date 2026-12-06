import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, filter, fromEvent, map, share, tap } from 'rxjs';

export interface ScannerOpciones {
  /** Pausa máxima entre teclas de una misma lectura. El lector tipea mucho más rápido que una persona. */
  readonly maxPausaMs: number;
  /** Largo mínimo para considerar el texto como lectura y no como teclas sueltas. */
  readonly largoMinimo: number;
}

export const SCANNER_OPCIONES = new InjectionToken<ScannerOpciones>('SCANNER_OPCIONES', {
  providedIn: 'root',
  factory: () => ({ maxPausaMs: 250, largoMinimo: 4 }),
});

/**
 * Adaptador del lector de códigos (ADR-12). La UnionTek S65 opera como teclado (keyboard wedge):
 * escribe el contenido como una ráfaga de teclas y termina con Enter.
 * Entrega a la app solo el texto leído, sin exponer el mecanismo.
 * Con el foco en un campo editable no intercepta nada: ese caso es ingreso manual.
 */
@Injectable({ providedIn: 'root' })
export class ScannerService {
  private readonly document = inject(DOCUMENT);
  private readonly opciones = inject(SCANNER_OPCIONES);

  /** Lecturas completas del lector. Compartido: un solo listener aunque haya varias suscripciones. */
  readonly lecturas$: Observable<string> = this.crearLecturas().pipe(share());

  private crearLecturas(): Observable<string> {
    let buffer = '';
    let ultimaTecla = 0;

    return fromEvent<KeyboardEvent>(this.document, 'keydown').pipe(
      // Diagnóstico: comprobar si Android entrega las teclas.
      tap(evento => {
        console.log('[SCANNER RAW]', {
          key: evento.key,
          target: (evento.target as HTMLElement | null)?.tagName,
        });
      }),

      // No capturar escritura manual en campos editables.
      filter(evento => !esCampoEditable(evento.target)),

      map(evento => {
        const pausa = evento.timeStamp - ultimaTecla;
        ultimaTecla = evento.timeStamp;

        if (pausa > this.opciones.maxPausaMs) {
          buffer = '';
        }

        if (evento.key === 'Enter') {
          const lectura = buffer;
          buffer = '';

          console.log('[SCANNER ENTER]', lectura);

          return lectura.length >= this.opciones.largoMinimo ? lectura : null;
        }

        if (evento.key.length === 1) {
          buffer += evento.key;
        }

        return null;
      }),

      filter((lectura): lectura is string => lectura !== null),
    );
  }
}

function esCampoEditable(objetivo: EventTarget | null): boolean {
  if (!(objetivo instanceof HTMLElement)) {
    return false;
  }
  return objetivo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'ION-INPUT', 'ION-TEXTAREA'].includes(objetivo.tagName);
}
