import { conflicto, invalido, noEncontrado, prohibido } from '../../dominio/errores.js';
import { calcularCaudal, clasificarTurbidez, puedeModificarSalida, puedeRevisarAnalisis, validarFechas, type Rol, type UsuarioSesion } from '../../dominio/reglas.js';
import type { DatosMuestreo, DatosSalida, OperacionesCampo, RepositorioCampo, RevisionMuestreo } from '../puertos/campo.js';

type ActorCampo = Pick<UsuarioSesion, 'id' | 'rol' | 'activo'>;

function exigirRol(actor: ActorCampo, rol: Rol) {
  if (!actor.activo || actor.rol !== rol) throw prohibido();
}

async function exigirSalidaEditable(tx: Pick<OperacionesCampo<unknown, unknown>, 'contarMuestreosConBloqueo'>, id: string) {
  const cantidad = await tx.contarMuestreosConBloqueo(id);
  if (!puedeModificarSalida(cantidad)) throw conflicto('La salida tiene muestreos registrados.');
}

export function crearCasosDeCampo<Salida, Analisis>(repositorio: RepositorioCampo<Salida, Analisis>) {
  return {
    async guardarSalida(datos: DatosSalida, actor: ActorCampo, id?: string) {
      exigirRol(actor, 'ADMINISTRATIVO');
      if (!validarFechas(datos.fechaInicio, datos.fechaFinal)) {
        throw invalido('La fecha final debe ser igual o posterior a la fecha inicial.');
      }
      return repositorio.enTransaccion(async tx => {
        if (id) await exigirSalidaEditable(tx, id);
        if (!await tx.asignacionesValidas(datos.tecnicos, datos.cuerpos)) {
          throw invalido('Selecciona técnicos y cuerpos de agua activos.');
        }
        return tx.guardarSalida(datos, actor.id, id);
      });
    },
    async eliminarSalida(id: string, actor: ActorCampo) {
      exigirRol(actor, 'ADMINISTRATIVO');
      await repositorio.enTransaccion(async tx => {
        await exigirSalidaEditable(tx, id);
        await tx.eliminarSalida(id, actor.id);
      });
    },
    async registrarAnalisis(datos: DatosMuestreo, actor: ActorCampo) {
      exigirRol(actor, 'TECNICO');
      const tecnicoId = actor.id;
      const { ancho, profundidad, velocidad } = datos.caudal;
      const caudal = calcularCaudal(ancho, profundidad, velocidad);
      const clasificacion = clasificarTurbidez(datos.turbidez);
      return repositorio.enTransaccion(async tx => {
        if (!await tx.tecnicoAsignado(datos.salidaId, datos.cuerpoId, tecnicoId)) throw noEncontrado();
        await tx.validarEvidencias(datos.archivos, tecnicoId);
        return tx.guardarMuestreo({ ...datos, caudal, clasificacion }, tecnicoId);
      });
    },
    async revisarAnalisis(id: string, revision: RevisionMuestreo, actor: ActorCampo) {
      exigirRol(actor, 'ADMINISTRATIVO');
      return repositorio.enTransaccion(async tx => {
        const anterior = await tx.estadoMuestreo(id);
        if (!anterior) throw noEncontrado();
        if (!puedeRevisarAnalisis(anterior)) throw conflicto('El análisis ya fue publicado.');
        const analisis = await tx.guardarRevision(id, anterior, revision, actor.id);
        if (!analisis) throw conflicto('El estado cambió durante la revisión. Actualiza y vuelve a intentar.');
        return analisis;
      });
    },
  };
}
