import bcrypt from 'bcrypt';
import { db } from './adaptadores/salida/persistencia/prisma.js';
import { clave, email, nombre } from './adaptadores/entrada/http/validaciones.js';

async function crearPrimerAdministrador() {
  const perfil = {
    email: email.parse(process.env.ADMIN_EMAIL),
    nombre: nombre.parse(process.env.ADMIN_NOMBRE ?? 'Administración MeAugo'),
    claveHash: await bcrypt.hash(clave.parse(process.env.ADMIN_PASSWORD), 12),
  };
  const creado = await db.$transaction(async tx => {
    const existentes = await tx.usuario.count({ where: { rol: 'ADMINISTRATIVO' } });
    if (existentes) return false;
    const usuario = await tx.usuario.create({ data: { ...perfil, rol: 'ADMINISTRATIVO' } });
    await tx.auditoria.create({ data: { actorId: usuario.id, accion: 'CREAR_INICIAL', entidad: 'USUARIO', entidadId: usuario.id } });
    return true;
  }, { isolationLevel: 'Serializable' });
  console.info(creado ? 'Administrador inicial creado.' : 'Ya existe un administrador.');
}

try {
  await crearPrimerAdministrador();
} catch {
  console.error('No se pudo crear el administrador inicial. Comprueba las variables y la base de datos.');
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
