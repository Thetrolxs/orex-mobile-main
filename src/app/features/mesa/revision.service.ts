import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular/standalone';

import { CambiosLocalesService } from '../../core/repositories/registros/cambios-locales.service';
import { RegistroRepository } from '../../core/repositories/registros/registro.repository';
import { SyncService } from '../../core/sync/sync.service';
import { ElementoRevisable } from './mesa.vista';

/** Tiempo que el aviso con Deshacer queda en pantalla. */
const AVISO_MS = 5000;
/** Tiempo que la revisión espera antes de poder enviarse. Es algo mayor que el aviso, para que Deshacer siempre alcance. */
const VENTANA_DESHACER_MS = 6000;

/**
 * Revisión rápida de un polín o una estación: un toque deja el registro, sin formulario ni fotos.
 * Se guarda al instante y muestra un aviso con Deshacer. Mientras dura esa ventana no se envía.
 */
@Injectable({ providedIn: 'root' })
export class RevisionService {
  private readonly registros = inject(RegistroRepository);
  private readonly sync = inject(SyncService);
  private readonly cambios = inject(CambiosLocalesService);
  private readonly toasts = inject(ToastController);

  private avisoActual: HTMLIonToastElement | null = null;

  /** Registra la revisión de un polín, o de la estación completa si no se indica polín. */
  async revisar(mesaId: number, estacion: ElementoRevisable, polin: ElementoRevisable | null): Promise<void> {
    const registroId = await this.registros.guardarRevision(
      {
        tipo: polin ? 'POLIN' : 'ESTACION',
        mesaId,
        estacionId: estacion.id,
        polinId: polin?.id ?? null,
        estacionIdentificador: estacion.identificador,
        polinIdentificador: polin?.identificador ?? null,
        fechaCreacion: new Date().toISOString(),
      },
      VENTANA_DESHACER_MS,
    );
    this.cambios.notificar();
    void this.sync.refrescarPendientes();
    // Pasada la ventana para deshacer, intenta enviarla. Si no hay red queda pendiente.
    setTimeout(() => void this.sync.sincronizar(), VENTANA_DESHACER_MS + 300);

    const nombre = polin ? polin.identificador || `Polín ${polin.id}` : estacion.identificador || `Estación ${estacion.id}`;
    await this.avisar(`${nombre} revisado`, [registroId]);
  }

  /** Registra de una vez la revisión de varios polines de una estación. Se guardan todos o ninguno. */
  async revisarPolines(mesaId: number, estacion: ElementoRevisable, polines: readonly ElementoRevisable[]): Promise<void> {
    if (polines.length === 0) {
      return;
    }
    const fechaCreacion = new Date().toISOString();
    const registroIds = await this.registros.guardarRevisiones(
      polines.map(polin => ({
        tipo: 'POLIN' as const,
        mesaId,
        estacionId: estacion.id,
        polinId: polin.id,
        estacionIdentificador: estacion.identificador,
        polinIdentificador: polin.identificador,
        fechaCreacion,
      })),
      VENTANA_DESHACER_MS,
    );
    this.cambios.notificar();
    void this.sync.refrescarPendientes();
    setTimeout(() => void this.sync.sincronizar(), VENTANA_DESHACER_MS + 300);

    const donde = estacion.identificador || `la estación ${estacion.id}`;
    const cuantos = polines.length === 1 ? '1 polín revisado' : `${polines.length} polines revisados`;
    await this.avisar(`${cuantos} en ${donde}`, registroIds);
  }

  private async avisar(mensaje: string, registroIds: readonly number[]): Promise<void> {
    // Un solo aviso a la vez: al revisar varios seguidos, el nuevo reemplaza al anterior.
    void this.avisoActual?.dismiss();
    const aviso = await this.toasts.create({
      message: mensaje,
      duration: AVISO_MS,
      position: 'bottom',
      icon: 'checkmark-circle-outline',
      buttons: [{ text: 'Deshacer', handler: () => void this.deshacer(registroIds) }],
    });
    this.avisoActual = aviso;
    await aviso.present();
  }

  private async deshacer(registroIds: readonly number[]): Promise<void> {
    const deshechas = await this.registros.deshacerRevisiones(registroIds);
    this.cambios.notificar();
    void this.sync.refrescarPendientes();
    if (deshechas < registroIds.length) {
      const aviso = await this.toasts.create({
        message:
          registroIds.length === 1
            ? 'La revisión ya se envió y no se puede deshacer.'
            : 'Algunas revisiones ya se enviaron y no se pueden deshacer.',
        duration: 3000,
        position: 'bottom',
      });
      await aviso.present();
    }
  }
}
