import { describe, expect, it } from 'vitest';
import { calcularCaudal, clasificarTurbidez, puedeModificarSalida, puedeRevisarAnalisis, validarFechas, rolPermitido, usuarioActivo } from '../src/dominio/reglas.js';
import { registrarAnalisis, revision, salida } from '../src/adaptadores/entrada/http/validaciones.js';

describe('turbidez en NTU', () => {
  it.each([
    [0, 'MUY_CLARA'], [.999999, 'MUY_CLARA'], [1, 'CLARA'], [4.999999, 'CLARA'],
    [5, 'LIGERAMENTE_TURBIA'], [9.999999, 'LIGERAMENTE_TURBIA'], [10, 'TURBIA'],
    [49.999999, 'TURBIA'], [50, 'TURBIA'], [50.000001, 'MUY_TURBIA'],
  ])('clasifica %s como %s', (ntu, esperado) => expect(clasificarTurbidez(ntu)).toBe(esperado));
  it.each([-1, -Infinity, Infinity, NaN])('rechaza %s', valor => expect(() => clasificarTurbidez(valor)).toThrow());
});

describe('caudal', () => {
  it('calcula área 7,5 m² y caudal 6 m³/s', () => {
    expect(calcularCaudal(5, 1.5, .8)).toEqual({ ancho: 5, profundidad: 1.5, velocidad: .8, area: 7.5, caudal: 6 });
  });
  it('admite velocidad cero', () => expect(calcularCaudal(3, 2, 0).caudal).toBe(0));
  it.each([[0, 1, 1], [1, -1, 1], [1, 1, -.2], [1, Infinity, 0], [Number.MAX_VALUE, 2, 2], [1, 1, NaN]])(
    'rechaza (%s, %s, %s)', (ancho, prof, vel) => expect(() => calcularCaudal(ancho, prof, vel)).toThrow(),
  );
});

describe('fechas, permisos y transiciones', () => {
  it('solo permite fechas ordenadas y fechas ISO válidas', () => {
    expect(validarFechas('2026-03-01', '2026-03-01')).toBe(true);
    expect(validarFechas('2026-03-01', '2026-03-02')).toBe(true);
    expect(validarFechas('2026-03-02', '2026-03-01')).toBe(false);
    expect(validarFechas('2026-02-30', '2026-03-02')).toBe(false);
    expect(validarFechas('fecha', '2026-03-02')).toBe(false);
    expect(salida.shape.fechaFinal.safeParse('2026-02-30').success).toBe(false);
  });
  it('autoriza según rol y estado activo', () => {
    expect(rolPermitido('ADMINISTRATIVO', ['ADMINISTRATIVO'])).toBe(true);
    expect(rolPermitido('TECNICO', ['ADMINISTRATIVO'])).toBe(false);
    expect(usuarioActivo({ activo: true })).toBe(true);
    expect(usuarioActivo({ activo: false })).toBe(false);
  });
  it('protege las salidas que ya tienen muestreos', () => {
    expect(puedeModificarSalida(0)).toBe(true);
    expect(puedeModificarSalida(1)).toBe(false);
  });
  it('exige comentario en observaciones y protege la publicación', () => {
    expect(revision.safeParse({ estado: 'OBSERVADO', comentario: ' ' }).success).toBe(false);
    expect(revision.safeParse({ estado: 'PUBLICADO' }).success).toBe(true);
    expect(puedeRevisarAnalisis('PENDIENTE')).toBe(true);
    expect(puedeRevisarAnalisis('OBSERVADO')).toBe(true);
    expect(puedeRevisarAnalisis('PUBLICADO')).toBe(false);
  });
  it('exige medidas originales sin confiar en área ni caudal del cliente', () => {
    expect(registrarAnalisis.shape.caudal.safeParse({ ancho: 5, profundidad: 1.5, velocidad: .8 }).success).toBe(true);
    expect(registrarAnalisis.shape.caudal.safeParse({ ancho: 5, profundidad: 1.5, velocidad: .8, caudal: 700 }).success).toBe(false);
    expect(registrarAnalisis.shape.complementarios.safeParse({ ph: 14.1 }).success).toBe(false);
  });
});
