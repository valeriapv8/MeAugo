import { noEncontrado, prohibido } from '../../dominio/errores.js';
import type { UsuarioSesion } from '../../dominio/reglas.js';
import type { DestinoArchivo, MetadatosArchivo, RepositorioArchivos, VerificarArchivo } from '../puertos/archivos.js';

function autorizarCarga(destino: DestinoArchivo, usuario: UsuarioSesion) {
  if ((destino === 'GALERIA') !== (usuario.rol === 'ADMINISTRATIVO')) throw prohibido();
}

export function crearCasosDeArchivos(repositorio: RepositorioArchivos, verificar: VerificarArchivo, graciaHoras: number) {
  return {
    autorizarCarga,
    async registrar(datos: MetadatosArchivo, usuario: UsuarioSesion) {
      autorizarCarga(datos.destino, usuario);
      if (!await verificar(datos.id, datos.tamanio)) throw noEncontrado();
      await repositorio.registrar(datos, usuario.id);
    },
    async consultar(id: string, usuarioActual: () => Promise<UsuarioSesion | undefined>) {
      const archivo = await repositorio.buscar(id);
      if (!archivo) throw noEncontrado();
      const { galeria, muestreo } = archivo;
      if (!galeria?.activa && !(muestreo?.estado === 'PUBLICADO' && muestreo.cuerpoActivo)) {
        const usuario = await usuarioActual();
        if (!usuario || !((usuario.rol === 'ADMINISTRATIVO' && (galeria || muestreo))
          || usuario.id === (muestreo?.tecnicoId ?? archivo.usuarioId))) throw noEncontrado();
      }
      return { mime: archivo.mime, tamanio: archivo.tamanio };
    },
    async eliminarSiHuerfano(id: string) {
      return { eliminar: await repositorio.eliminarSiHuerfano(id, new Date(Date.now() - graciaHoras * 3600_000)) };
    },
  };
}
