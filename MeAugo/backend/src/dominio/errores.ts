export class ErrorApi extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string) {
    super(mensaje);
  }
}

export const noEncontrado = () => new ErrorApi(404, 'NO_ENCONTRADO', 'El recurso no está disponible.');
export const prohibido = () => new ErrorApi(403, 'PROHIBIDO', 'No tienes permiso para esta operación.');
export const conflicto = (mensaje: string) => new ErrorApi(409, 'CONFLICTO', mensaje);
export const invalido = (mensaje: string) => new ErrorApi(400, 'ENTRADA_INVALIDA', mensaje);
export const sinSesion = () => new ErrorApi(401, 'SIN_SESION', 'Se requiere una sesión activa.');
