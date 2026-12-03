import type { VerificarArchivo } from '../../../aplicacion/puertos/archivos.js';
import { ErrorApi } from '../../../dominio/errores.js';

export function crearVerificadorArchivos(url: string, secreto: string): VerificarArchivo {
  return async (id, tamanio) => {
    try {
      const respuesta = await fetch(new URL('/internal/almacenamiento/' + encodeURIComponent(id), url), {
        method: 'HEAD', headers: { 'x-meaugo-interno': secreto }, signal: AbortSignal.timeout(3000),
      });
      if (respuesta.status === 404) return false;
      if (respuesta.ok) return respuesta.headers.get('x-meaugo-tamanio') === String(tamanio);
    } catch {
      // Los errores de transporte y respuestas no utilizables tienen el mismo contrato.
    }
    throw new ErrorApi(503, 'NO_DISPONIBLE', 'El almacenamiento multimedia no está disponible.');
  };
}
