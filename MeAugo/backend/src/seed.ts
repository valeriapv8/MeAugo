import bcrypt from 'bcrypt';
import { db } from './adaptadores/salida/persistencia/prisma.js';
import { clave, email } from './adaptadores/entrada/http/validaciones.js';
import { calcularCaudal, clasificarTurbidez } from './dominio/reglas.js';

async function sembrar() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Seed disponible únicamente en desarrollo.');
  const claveHash = await bcrypt.hash(clave.parse(process.env.DEMO_PASSWORD), 12);
  const correo = email.parse(process.env.DEMO_TECNICO_EMAIL ?? 'tecnico@meaugo.test');
  const admin = await db.usuario.findFirst({ where: { rol: 'ADMINISTRATIVO', activo: true }, select: { id: true } });
  if (!admin) throw new Error('Crea el administrador inicial antes de cargar la demostración.');
  const demo = (sufijo: number) => 'de010000-0000-4000-8000-' + String(sufijo).padStart(12, '0');
  await db.$transaction(async tx => {
    const tecnico = await tx.usuario.upsert({
      where: { email: correo }, update: {}, create: { email: correo, nombre: 'Técnico de demostración', claveHash, rol: 'TECNICO' },
    });
    if (tecnico.rol !== 'TECNICO' || !tecnico.activo) throw new Error('El correo de demostración requiere un técnico activo.');
    const departamento = await tx.departamento.upsert({ where: { nombre: 'La Paz' }, update: {}, create: { nombre: 'La Paz' } });
    const municipio = await tx.municipio.upsert({
      where: { departamentoId_nombre: { departamentoId: departamento.id, nombre: 'Copacabana' } }, update: {},
      create: { nombre: 'Copacabana', departamentoId: departamento.id },
    });
    const comunidad = await tx.comunidad.upsert({
      where: { municipioId_nombre: { municipioId: municipio.id, nombre: 'Comunidad de demostración' } }, update: {},
      create: { nombre: 'Comunidad de demostración', municipioId: municipio.id },
    });
    const cuerpo = await tx.cuerpoAgua.upsert({
      where: { id: demo(1) }, update: {}, create: {
        id: demo(1), nombre: 'Lago de demostración', tipo: 'LAGO', comunidadId: comunidad.id, latitud: -16.16, longitud: -69.09,
        descripcion: 'Registro académico con mediciones de demostración. Los valores no representan una evaluación ambiental del sitio.',
      },
    });
    const salida = await tx.salidaCampo.upsert({
      where: { id: demo(2) }, update: {}, create: {
        id: demo(2), descripcion: 'Salida de campo de demostración', fechaInicio: new Date('2026-04-14'), fechaFinal: new Date('2026-04-17'),
        administrativoId: admin.id, tecnicos: { create: { tecnicoId: tecnico.id } }, cuerpos: { create: { cuerpoId: cuerpo.id } },
      },
    });
    const asignado = await tx.salidaTecnico.findUnique({ where: { salidaId_tecnicoId: { salidaId: salida.id, tecnicoId: tecnico.id } } });
    if (!asignado) throw new Error('El técnico difiere del utilizado al crear la demostración.');
    for (const [i, ntu] of [0.8, 4, 11].entries()) {
      await tx.analisisMuestreo.upsert({
        where: { id: demo(3 + i) }, update: {}, create: {
          id: demo(3 + i), tecnicoId: tecnico.id, salidaId: salida.id, cuerpoId: cuerpo.id, fechaMuestreo: new Date('2026-04-' + (14 + i)),
          observaciones: 'Mediciones ilustrativas del flujo de trabajo académico.', estado: 'PUBLICADO', publicadoPorId: admin.id,
          publicadoEn: new Date('2026-04-18'), turbidez: { create: { ntu, clasificacion: clasificarTurbidez(ntu) } },
          caudal: { create: calcularCaudal(5, 1.5, 0.7 + i / 10) }, complementarios: { create: { ph: 7.2, oxigenoDisuelto: 7.3, temperatura: 16.1 } },
        },
      });
    }
    await tx.articulo.upsert({
      where: { id: demo(6) }, update: {}, create: {
        id: demo(6), titulo: 'Cómo leer una medición de turbidez', autorId: admin.id, cuerpoId: cuerpo.id,
        resumen: 'La turbidez describe la dispersión de luz causada por partículas en el agua.',
        contenido: 'La turbidez se reporta en NTU. Consulta el método y la fecha de muestreo al comparar mediciones. Determinar si el agua es apta para consumo requiere análisis adicionales y criterios sanitarios aplicables.',
        publicadoEn: new Date('2026-04-18'),
      },
    });
  });
  console.info('Datos de demostración guardados en la base de desarrollo.');
}

try { await sembrar(); }
catch { console.error('No se cargó la demostración. Revisa NODE_ENV, la cuenta inicial y la configuración del técnico demo.'); process.exitCode = 1; }
finally { await db.$disconnect(); }
