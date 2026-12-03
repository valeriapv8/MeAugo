import { describe, expect, it, vi } from 'vitest';
import { crearCasosDeCampo } from '../src/aplicacion/casos-uso/campo.js';
import type { DatosMuestreo, OperacionesCampo } from '../src/aplicacion/puertos/campo.js';

function repositorioEnMemoria(cambios: Partial<OperacionesCampo<string, string>> = {}) {
  const ops: OperacionesCampo<string, string> = {
    contarMuestreosConBloqueo: vi.fn(async () => 0),
    asignacionesValidas: vi.fn(async () => true),
    guardarSalida: vi.fn(async () => 'salida'),
    eliminarSalida: vi.fn(async () => {}),
    tecnicoAsignado: vi.fn(async () => true),
    validarEvidencias: vi.fn(async () => {}),
    guardarMuestreo: vi.fn(async () => 'analisis'),
    estadoMuestreo: vi.fn(async () => 'PENDIENTE' as const),
    guardarRevision: vi.fn(async () => 'analisis'),
    ...cambios,
  };
  return { ops, casos: crearCasosDeCampo({ enTransaccion: ejecutar => ejecutar(ops) }) };
}

const datos: DatosMuestreo = {
  salidaId: 'salida', cuerpoId: 'cuerpo', fechaMuestreo: '2026-04-17',
  turbidez: 5, caudal: { ancho: 5, profundidad: 1.5, velocidad: 0.8 },
  observaciones: '', archivos: ['evidencia'],
};
const tecnico = { id: 'tecnico', rol: 'TECNICO', activo: true } as const;
const admin = { id: 'admin', rol: 'ADMINISTRATIVO', activo: true } as const;

describe('casos de campo con un repositorio en memoria', () => {
  it('guarda los cálculos del dominio y valida las evidencias del técnico', async () => {
    const { ops, casos } = repositorioEnMemoria();
    await expect(casos.registrarAnalisis(datos, tecnico)).resolves.toBe('analisis');
    expect(ops.tecnicoAsignado).toHaveBeenCalledWith('salida', 'cuerpo', 'tecnico');
    expect(ops.validarEvidencias).toHaveBeenCalledWith(['evidencia'], 'tecnico');
    expect(ops.guardarMuestreo).toHaveBeenCalledWith({
      ...datos, caudal: { ...datos.caudal, area: 7.5, caudal: 6 }, clasificacion: 'LIGERAMENTE_TURBIA',
    }, 'tecnico');
  });

  it('rechaza al técnico ajeno antes de verificar evidencias o guardar', async () => {
    const { ops, casos } = repositorioEnMemoria({ tecnicoAsignado: async () => false });
    await expect(casos.registrarAnalisis(datos, { ...tecnico, id: 'otro' })).rejects.toMatchObject({ codigo: 'NO_ENCONTRADO' });
    expect(ops.validarEvidencias).not.toHaveBeenCalled();
    expect(ops.guardarMuestreo).not.toHaveBeenCalled();
  });

  it('rechaza edición y eliminación cuando la salida tiene un muestreo', async () => {
    const { ops, casos } = repositorioEnMemoria({ contarMuestreosConBloqueo: async () => 1 });
    await expect(casos.guardarSalida({
      fechaInicio: '2026-04-16', fechaFinal: '2026-04-18', descripcion: 'Medición',
      tecnicos: ['tecnico'], cuerpos: ['cuerpo'],
    }, admin, 'salida')).rejects.toMatchObject({ codigo: 'CONFLICTO' });
    await expect(casos.eliminarSalida('salida', admin)).rejects.toMatchObject({ codigo: 'CONFLICTO' });
    expect(ops.guardarSalida).not.toHaveBeenCalled();
    expect(ops.eliminarSalida).not.toHaveBeenCalled();
  });

  it('rechaza una segunda publicación y una revisión en conflicto', async () => {
    const publicado = repositorioEnMemoria({ estadoMuestreo: async () => 'PUBLICADO' });
    await expect(publicado.casos.revisarAnalisis('analisis', { estado: 'PUBLICADO' }, admin))
      .rejects.toMatchObject({ codigo: 'CONFLICTO' });
    expect(publicado.ops.guardarRevision).not.toHaveBeenCalled();

    const concurrente = repositorioEnMemoria({ guardarRevision: async () => null });
    await expect(concurrente.casos.revisarAnalisis('analisis', { estado: 'OBSERVADO', comentario: 'Verificar' }, admin))
      .rejects.toMatchObject({ codigo: 'CONFLICTO' });
  });

  it('bloquea escritura fuera del rol y publica un análisis pendiente con autorización', async () => {
    const { ops, casos } = repositorioEnMemoria();
    await expect(casos.registrarAnalisis(datos, admin)).rejects.toMatchObject({ codigo: 'PROHIBIDO' });
    await expect(casos.revisarAnalisis('analisis', { estado: 'PUBLICADO' }, tecnico)).rejects.toMatchObject({ codigo: 'PROHIBIDO' });
    expect(ops.guardarRevision).not.toHaveBeenCalled();
    await expect(casos.revisarAnalisis('analisis', { estado: 'PUBLICADO' }, admin)).resolves.toBe('analisis');
    expect(ops.guardarRevision).toHaveBeenCalledWith('analisis', 'PENDIENTE', { estado: 'PUBLICADO' }, 'admin');
  });
});
