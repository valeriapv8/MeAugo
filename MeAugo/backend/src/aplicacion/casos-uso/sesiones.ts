import { ErrorApi } from '../../dominio/errores.js';
import { usuarioActivo } from '../../dominio/reglas.js';
import type { RepositorioSesiones, SeguridadSesiones } from '../puertos/sesiones.js';

const duracion = 8 * 60 * 60;

export function crearCasosDeSesion(repositorio: RepositorioSesiones, seguridad: SeguridadSesiones) {
  return {
    duracion,
    async iniciar(email: string, clave: string) {
      const registro = await repositorio.buscarUsuario(email);
      const coincide = await seguridad.verificarClave(clave, registro?.claveHash);
      if (!coincide || !registro || !usuarioActivo(registro)) {
        throw new ErrorApi(401, 'CREDENCIALES_INVALIDAS', 'Las credenciales no son válidas.');
      }
      const { id, nombre, rol, activo } = registro;
      const ahora = new Date();
      const expira = new Date(ahora.getTime() + duracion * 1000);
      const sesion = await repositorio.crear(id, ahora, expira);
      return {
        usuario: { id, nombre, email: registro.email, rol, activo },
        token: seguridad.firmar(id, sesion.id, duracion),
        csrfToken: seguridad.csrf(sesion.id),
      };
    },
    async leer(token: string) {
      const datos = seguridad.verificar(token);
      if (!datos) return null;
      const sesion = await repositorio.buscar(datos.sesionId);
      if (!sesion || sesion.usuarioId !== datos.usuarioId || sesion.expira <= new Date() || !usuarioActivo(sesion.usuario)) return null;
      return { id: sesion.id, usuario: sesion.usuario };
    },
    cerrar: (id: string) => repositorio.eliminar(id),
    csrf: (id: string) => seguridad.csrf(id),
  };
}
