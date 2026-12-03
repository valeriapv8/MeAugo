import { describe, expect, it, vi } from 'vitest';
import { crearCasosDeSesion } from '../src/aplicacion/casos-uso/sesiones.js';
import { crearCasosDeArchivos } from '../src/aplicacion/casos-uso/archivos.js';
import type { RepositorioSesiones, SeguridadSesiones } from '../src/aplicacion/puertos/sesiones.js';
import type { RepositorioArchivos, MetadatosArchivo } from '../src/aplicacion/puertos/archivos.js';
import type { UsuarioSesion } from '../src/dominio/reglas.js';

const tecnico: UsuarioSesion = { id: 'tecnico', email: 'tecnico@pruebas.test', nombre: 'Técnico', rol: 'TECNICO', activo: true };
const admin: UsuarioSesion = { ...tecnico, id: 'administrativo', rol: 'ADMINISTRATIVO' };
const evidencia: MetadatosArchivo = { id: 'evidencia', destino: 'MUESTREO', mime: 'image/png', tamanio: 20 };

describe('sesiones en memoria', () => {
  function preparar(usuario = tecnico, expira = new Date('2099-01-01')) {
    const repositorio: RepositorioSesiones = {
      buscarUsuario: async () => ({ ...usuario, claveHash: 'hash' }),
      crear: vi.fn(async () => ({ id: 'sesion' })),
      buscar: async () => ({ id: 'sesion', usuarioId: usuario.id, usuario, expira }),
      eliminar: vi.fn(async () => {}),
    };
    const seguridad: SeguridadSesiones = {
      verificarClave: async clave => clave === 'valida',
      firmar: vi.fn(() => 'token'),
      verificar: token => token === 'token' ? { usuarioId: 'tecnico', sesionId: 'sesion' } : null,
      csrf: id => 'csrf-' + id,
    };
    return { repositorio, seguridad, casos: crearCasosDeSesion(repositorio, seguridad) };
  }

  it('valida la clave, firma una sesión y revoca su identificador', async () => {
    const { repositorio, seguridad, casos } = preparar();
    await expect(casos.iniciar(tecnico.email, 'incorrecta')).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS' });
    expect(repositorio.crear).not.toHaveBeenCalled();
    await expect(casos.iniciar(tecnico.email, 'valida')).resolves.toEqual({ usuario: tecnico, token: 'token', csrfToken: 'csrf-sesion' });
    expect(seguridad.firmar).toHaveBeenCalledWith(tecnico.id, 'sesion', casos.duracion);
    await expect(casos.leer('token')).resolves.toEqual({ id: 'sesion', usuario: tecnico });
    await casos.cerrar('sesion');
    expect(repositorio.eliminar).toHaveBeenCalledWith('sesion');
  });

  it('rechaza tokens que no corresponden a una sesión vigente y activa', async () => {
    const inactivo = preparar({ ...tecnico, activo: false });
    await expect(inactivo.casos.iniciar(tecnico.email, 'valida')).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS' });
    await expect(inactivo.casos.leer('token')).resolves.toBeNull();
    await expect(preparar(tecnico, new Date(0)).casos.leer('token')).resolves.toBeNull();
    await expect(preparar(admin).casos.leer('token')).resolves.toBeNull();
    await expect(preparar().casos.leer('alterado')).resolves.toBeNull();
  });
});

describe('multimedia con repositorio y almacenamiento en memoria', () => {
  function preparar(estado: 'PENDIENTE' | 'PUBLICADO', existe = true) {
    const repositorio: RepositorioArchivos = {
      registrar: vi.fn(async () => {}),
      buscar: async id => id !== evidencia.id ? null : {
        mime: evidencia.mime, tamanio: evidencia.tamanio, usuarioId: tecnico.id, galeria: null,
        muestreo: { estado, cuerpoActivo: true, tecnicoId: tecnico.id },
      },
      eliminarSiHuerfano: vi.fn(async () => true),
    };
    const verificar = vi.fn(async () => existe);
    return { repositorio, verificar, casos: crearCasosDeArchivos(repositorio, verificar, 24) };
  }

  it('valida rol y existencia de bytes antes de guardar metadatos', async () => {
    const { casos, repositorio, verificar } = preparar('PENDIENTE');
    await expect(casos.registrar(evidencia, admin)).rejects.toMatchObject({ codigo: 'PROHIBIDO' });
    expect(verificar).not.toHaveBeenCalled();
    await casos.registrar(evidencia, tecnico);
    expect(verificar).toHaveBeenCalledWith(evidencia.id, evidencia.tamanio);
    expect(repositorio.registrar).toHaveBeenCalledWith(evidencia, tecnico.id);
    await expect(preparar('PENDIENTE', false).casos.registrar(evidencia, tecnico)).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
  });

  it('reserva evidencia pendiente al dueño y revisor y muestra evidencia publicada', async () => {
    const pendiente = preparar('PENDIENTE').casos;
    const publicado = preparar('PUBLICADO').casos;
    const visitante = async () => undefined;
    await expect(pendiente.consultar(evidencia.id, visitante)).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
    await expect(pendiente.consultar(evidencia.id, async () => ({ ...tecnico, id: 'otro' }))).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
    await expect(pendiente.consultar(evidencia.id, async () => tecnico)).resolves.toHaveProperty('tamanio', 20);
    await expect(pendiente.consultar(evidencia.id, async () => admin)).resolves.toHaveProperty('mime', 'image/png');
    await expect(publicado.consultar(evidencia.id, visitante)).resolves.toHaveProperty('tamanio', 20);
    await expect(publicado.consultar('inexistente', visitante)).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
    await expect(publicado.eliminarSiHuerfano(evidencia.id)).resolves.toEqual({ eliminar: true });
  });
});
