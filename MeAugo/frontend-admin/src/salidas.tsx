import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, MapPin } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { consulta, fecha, tipos, type Cuerpo, type Localidad, type Salida, type Usuario } from './datos';
import { useSesion } from './sesion';
import { Acciones, Confirmar, Encabezado, ErrorCampo, Lista, Mensaje, Modal, Nuevo, Selector, Tabla, useGuardar, useListado, useOpciones } from './ui';

const salidaEsquema = z.object({
  fechaInicio: z.iso.date('Selecciona la fecha inicial.'),
  fechaFinal: z.iso.date('Selecciona la fecha final.'),
  descripcion: z.string().trim().min(1, 'Ingresa la descripción.').max(4000),
  tecnicos: z.array(z.uuid()).min(1, 'Selecciona al menos un técnico.').max(100),
  cuerpos: z.array(z.uuid()).min(1, 'Selecciona al menos un cuerpo de agua.').max(100),
}).refine(datos => datos.fechaFinal >= datos.fechaInicio, { path: ['fechaFinal'], message: 'La fecha final debe ser igual o posterior a la inicial.' });
type FormSalida = z.output<typeof salidaEsquema>;

function Asignaciones({ titulo, opciones, seleccion, actualizar, error }: {
  titulo: string; opciones: Localidad[]; seleccion: string[]; actualizar: (items: string[]) => void; error?: string;
}) {
  const [busqueda, buscar] = useState('');
  const visibles = opciones.filter(item => item.nombre.toLocaleLowerCase('es').includes(busqueda.toLocaleLowerCase('es')));
  return <fieldset><legend>{titulo}</legend>
    <label className="busqueda-asignacion">Buscar en {titulo.toLocaleLowerCase('es')}<input type="search" value={busqueda} onChange={e => buscar(e.target.value)} /></label>
    <div className="asignaciones">
      {visibles.map(item => <label className="check" key={item.id}><input type="checkbox" checked={seleccion.includes(item.id)}
        onChange={e => actualizar(e.target.checked ? [...seleccion, item.id] : seleccion.filter(id => id !== item.id))} />{item.nombre}</label>)}
      {!visibles.length && <p className="nota">No hay opciones disponibles para esta búsqueda.</p>}
    </div>
    <p className="nota">{seleccion.length} seleccionados</p><ErrorCampo mensaje={error} />
  </fieldset>;
}

function EditarSalida({ salida, cerrar }: { salida?: Salida; cerrar: () => void }) {
  const tecnicos = useOpciones<Usuario>('/usuarios', { rol: 'TECNICO', activo: 'true' });
  const cuerpos = useOpciones<Cuerpo>('/cuerpos-agua', { estado: 'ACTIVO' });
  const form = useForm({ resolver: zodResolver(salidaEsquema), defaultValues: {
    fechaInicio: salida?.fechaInicio.slice(0, 10) ?? '', fechaFinal: salida?.fechaFinal.slice(0, 10) ?? '',
    descripcion: salida?.descripcion ?? '', tecnicos: salida?.tecnicos.map(item => item.tecnico.id) ?? [], cuerpos: salida?.cuerpos.map(item => item.cuerpo.id) ?? [],
  } });
  const [asignados, sitios] = useWatch({ control: form.control, name: ['tecnicos', 'cuerpos'] });
  const guardar = useGuardar<FormSalida>(salida ? '/salidas/' + salida.id : '/salidas', salida ? 'PATCH' : 'POST', cerrar);
  const errores = form.formState.errors;
  const opcionesTecnicos = [...new Map([...(tecnicos.data ?? []), ...(salida?.tecnicos.map(item => item.tecnico) ?? [])].map(item => [item.id, item])).values()];
  const opcionesCuerpos = [...new Map([...(cuerpos.data ?? []), ...(salida?.cuerpos.map(item => item.cuerpo) ?? [])].map(item => [item.id, item])).values()];
  return <Modal titulo={salida ? 'Editar salida de campo' : 'Programar salida de campo'} cerrar={cerrar} amplio bloqueado={guardar.isPending}>
    <form className="formulario" noValidate onSubmit={form.handleSubmit(datos => guardar.mutate(datos))}>
      <div className="rejilla-form">
        <label>Fecha inicial<input type="date" {...form.register('fechaInicio')} /><ErrorCampo mensaje={errores.fechaInicio?.message} /></label>
        <label>Fecha final<input type="date" {...form.register('fechaFinal')} /><ErrorCampo mensaje={errores.fechaFinal?.message} /></label>
      </div>
      <label>Descripción<textarea rows={3} {...form.register('descripcion')} /><ErrorCampo mensaje={errores.descripcion?.message} /></label>
      {tecnicos.isPending || cuerpos.isPending ? <Mensaje>Cargando opciones…</Mensaje> : null}
      {tecnicos.isError || cuerpos.isError ? <Mensaje error>No se pudieron cargar las opciones de asignación.</Mensaje> : null}
      <div className="rejilla-form">
        <Asignaciones titulo="Técnicos" opciones={opcionesTecnicos} seleccion={asignados} actualizar={items => form.setValue('tecnicos', items, { shouldValidate: true })} error={errores.tecnicos?.message} />
        <Asignaciones titulo="Cuerpos de agua" opciones={opcionesCuerpos} seleccion={sitios} actualizar={items => form.setValue('cuerpos', items, { shouldValidate: true })} error={errores.cuerpos?.message} />
      </div>
      {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={guardar.isPending} texto={salida ? 'Guardar' : 'Programar'} />
    </form>
  </Modal>;
}

function EliminarSalida({ salida, cerrar }: { salida: Salida; cerrar: () => void }) {
  const eliminar = useGuardar<void>('/salidas/' + salida.id, 'DELETE', cerrar);
  return <Confirmar titulo="Eliminar salida de campo" texto="Se eliminará la programación y sus asignaciones." accion="Eliminar salida"
    cerrar={cerrar} pendiente={eliminar.isPending} ejecutar={() => eliminar.mutate()} error={eliminar.error?.message} />;
}

export function TarjetaSalida({ salida, paraMuestreo = false }: { salida: Salida; paraMuestreo?: boolean }) {
  const enlace = '/salidas/' + salida.id;
  return <article className="panel tarjeta-salida"><CalendarDays size={22} aria-hidden="true" /><h3>{fecha(salida.fechaInicio)} – {fecha(salida.fechaFinal)}</h3>
    <p>{salida.descripcion}</p><span>{paraMuestreo
      ? salida.cuerpos.map(({ cuerpo }) => cuerpo.nombre).join(', ')
      : salida.cuerpos.length + ' cuerpos de agua'}</span>
    <Link className="texto-boton" to={paraMuestreo ? enlace + '/muestreo' : enlace}>
      {paraMuestreo ? 'Elegir salida' : 'Ver salida'}</Link></article>;
}

export function Salidas() {
  const admin = useSesion().usuario.rol === 'ADMINISTRATIVO';
  const [departamentoId, setDepartamento] = useState('');
  const [cuerpoId, setCuerpo] = useState('');
  const [tecnicoId, setTecnico] = useState('');
  const departamentos = useOpciones('/departamentos', {}, admin);
  const cuerpos = useOpciones<Cuerpo>('/cuerpos-agua', { departamentoId }, admin);
  const tecnicos = useOpciones<Usuario>('/usuarios', { rol: 'TECNICO' }, admin);
  const listado = useListado<Salida>('/salidas', admin ? { departamentoId, cuerpoId, tecnicoId } : {});
  const [editor, editar] = useState<Salida | 'nuevo' | null>(null);
  const [confirmar, setConfirmar] = useState<Salida | null>(null);
  const reiniciar = () => listado.cambiar(1);
  return <><Encabezado titulo={admin ? 'Salidas de campo' : 'Mis salidas asignadas'}
    texto={admin ? 'Programa visitas y asigna al equipo técnico.' : 'Consulta los sitios y fechas de tus actividades.'}
    accion={admin ? <Nuevo onClick={() => editar('nuevo')}>Programar salida</Nuevo> : undefined} />
    {admin && <div className="filtros panel">
      <Selector etiqueta="Departamento" valor={departamentoId} actualizar={v => { setDepartamento(v); setCuerpo(''); reiniciar(); }} opciones={departamentos.data} />
      <Selector etiqueta="Cuerpo de agua" valor={cuerpoId} actualizar={v => { setCuerpo(v); reiniciar(); }} opciones={cuerpos.data} />
      <Selector etiqueta="Técnico" valor={tecnicoId} actualizar={v => { setTecnico(v); reiniciar(); }} opciones={tecnicos.data} />
    </div>}
    {[departamentos.error, cuerpos.error, tecnicos.error].find(Boolean) && <Mensaje error>No se pudieron cargar los filtros de salidas.</Mensaje>}
    <Lista listado={listado} vacio={admin ? 'No se encontraron salidas con esos filtros.' : 'Aún no tienes salidas asignadas.'}>{filas => admin
      ? <Tabla filas={filas} columnas={[
        { nombre: 'Salida', celda: s => <Link className="texto-boton" to={'/salidas/' + s.id}>{s.descripcion}</Link> },
        { nombre: 'Fechas', celda: s => fecha(s.fechaInicio) + ' – ' + fecha(s.fechaFinal) },
        { nombre: 'Técnicos', celda: s => s.tecnicos.map(item => item.tecnico.nombre).join(', ') },
        { nombre: 'Cuerpos de agua', celda: s => s.cuerpos.map(item => item.cuerpo.nombre).join(', ') },
        { nombre: 'Acciones', celda: s => s._count.analisis
          ? <span className="nota">Con muestreos</span>
          : <div className="acciones-tabla"><button className="texto-boton" onClick={() => editar(s)}>Editar</button>
            <button className="texto-boton peligro-texto" onClick={() => setConfirmar(s)}>Eliminar</button></div> },
      ]} />
      : <div className="tarjetas">{filas.map(salida => <TarjetaSalida key={salida.id} salida={salida} />)}</div>}
    </Lista>
    {editor && <EditarSalida salida={editor === 'nuevo' ? undefined : editor} cerrar={() => editar(null)} />}
    {confirmar && <EliminarSalida salida={confirmar} cerrar={() => setConfirmar(null)} />}
  </>;
}

export function SalidaDetalle() {
  const { id = '' } = useParams();
  const admin = useSesion().usuario.rol === 'ADMINISTRATIVO';
  const salida = useQuery({ queryKey: ['salida', id], queryFn: ({ signal }) => consulta<Salida>('/salidas/' + id, {}, signal) });
  return <><Link className="texto-boton volver" to="/salidas">Volver a salidas</Link>
    <Encabezado titulo="Detalle de salida" />
    {salida.isPending && <Mensaje>Cargando salida…</Mensaje>}
    {salida.isError && <Mensaje error>{salida.error.message}</Mensaje>}
    {salida.data && <>
      <section className="panel detalle"><h2>{fecha(salida.data.fechaInicio)} – {fecha(salida.data.fechaFinal)}</h2><p className="prelineas">{salida.data.descripcion}</p>
        <dl className="mediciones"><div><dt>Responsable del registro</dt><dd>{salida.data.administrativo.nombre}</dd></div>
          {admin && <div><dt>Técnicos asignados</dt><dd>{salida.data.tecnicos.map(item => item.tecnico.nombre).join(', ')}</dd></div>}</dl>
      </section>
      <section className="detalle"><h2>Cuerpos de agua asignados</h2>
        <div className="tarjetas">{salida.data.cuerpos.map(({ cuerpo }) => <article className="panel tarjeta-salida" key={cuerpo.id}>
          <MapPin size={22} aria-hidden="true" /><h3>{cuerpo.nombre}</h3><p>{tipos[cuerpo.tipo]} · {cuerpo.latitud}, {cuerpo.longitud}</p>
          {!admin && <Link className="boton" to={'/salidas/' + id + '/muestreo?cuerpo=' + cuerpo.id}>Registrar muestreo</Link>}
        </article>)}</div>
      </section>
      <Link className="texto-boton" to={'/analisis?salida=' + id}>Ver análisis de esta salida</Link>
    </>}
  </>;
}
