import { TestBed } from '@angular/core/testing';
import { Subscription } from 'rxjs';

import { SCANNER_OPCIONES, ScannerService } from './scanner.service';

describe('ScannerService', () => {
  let service: ScannerService;
  let lecturas: string[];
  let reloj: number;
  let suscripcion: Subscription;

  /** Despacha teclas con el intervalo indicado entre cada una. */
  function tipear(texto: string, intervaloMs: number, destino: EventTarget = document): void {
    for (const tecla of [...texto, 'Enter']) {
      reloj += intervaloMs;
      const evento = new KeyboardEvent('keydown', { key: tecla, bubbles: true });
      Object.defineProperty(evento, 'timeStamp', { value: reloj });
      destino.dispatchEvent(evento);
    }
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SCANNER_OPCIONES, useValue: { maxPausaMs: 80, largoMinimo: 4 } }],
    });
    service = TestBed.inject(ScannerService);
    lecturas = [];
    reloj = 1000;
    suscripcion = service.lecturas$.subscribe(lectura => lecturas.push(lectura));
  });

  afterEach(() => suscripcion.unsubscribe());

  it('entrega el texto de una ráfaga rápida terminada en Enter', () => {
    tipear('https://orex.cl/mesa-trabajo/3966/view', 5);

    expect(lecturas).toEqual(['https://orex.cl/mesa-trabajo/3966/view']);
  });

  it('ignora el tipeo lento de una persona', () => {
    tipear('3966', 250);

    expect(lecturas).toEqual([]);
  });

  it('ignora lecturas más cortas que el mínimo', () => {
    tipear('ab', 5);

    expect(lecturas).toEqual([]);
  });

  it('descarta lo tipeado antes de una pausa larga', () => {
    tipear('xy', 5);
    reloj += 1000;
    tipear('ABCD1234', 5);

    expect(lecturas).toEqual(['ABCD1234']);
  });

  it('no intercepta cuando el foco está en un campo editable', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);

    tipear('https://orex.cl/mesa-trabajo/1/view', 5, input);

    expect(lecturas).toEqual([]);
    input.remove();
  });

  it('entrega lecturas consecutivas por separado', () => {
    tipear('MESA-0001', 5);
    reloj += 500;
    tipear('MESA-0002', 5);

    expect(lecturas).toEqual(['MESA-0001', 'MESA-0002']);
  });
});
