/** Texto de la confirmación de cierre de sesión. Los registros pendientes no se pierden al salir, pero no se envían sin sesión. */
export function mensajeCierre(pendientes: number): string {
  if (pendientes <= 0) {
    return '¿Quieres salir de tu cuenta en este equipo?';
  }
  const cuantos = pendientes === 1 ? 'Hay 1 registro sin enviar' : `Hay ${pendientes} registros sin enviar`;
  return `${cuantos}. Quedan guardados en este equipo y se enviarán cuando se vuelva a iniciar sesión.`;
}
