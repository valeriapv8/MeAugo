import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { roles, tipos, type Archivo, type Comunidad, type Cuerpo, type Localidad, type Municipio, type Usuario } from './datos';
import { FiltrosUbicacion, useFiltroUbicacion } from './localidades';
import {
  Acciones, ArchivosCampo, Confirmar, Encabezado, ErrorCampo, Estado, Lista, Mensaje, Modal, Nuevo,
  Selector, Tabla, useGuardar, useListado, useOpciones,
} from './ui';

const EditorMapa = lazy(() => import('./mapa'));
const nombre = z.string().trim().min(2, 'Ingresa al menos dos caracteres.').max(120);
const clave = z.string().min(12, 'Usa al menos 12 caracteres.')
  .refine(valor => new TextEncoder().encode(valor).length <= 72, 'Usa hasta 72 bytes.');
const usuarioEsquema = z.object({
  nombre, email: z.email('Ingresa un correo válido.').max(254),
  rol: z.enum(['ADMINISTRATIVO', 'TECNICO']), clave: z.union([z.literal(''), clave]),
});

function EditarUsuario({ usuario, cerrar }: { usuario?: Usuario; cerrar: () => void }) {
  const form = useForm<z.input<typeof usuarioEsquema>, unknown, z.output<typeof usuarioEsquema>>({
    resolver: zodResolver(usuarioEsquema),
    defaultValues: { nombre: usuario?.nombre ?? '', email: usuario?.email ?? '', clave: '', rol: usuario?.rol ?? 'TECNICO' },
  });
  const accion = useGuardar<Partial<z.output<typeof usuarioEsquema>>>(usuario ? '/usuarios/' + usuario.id : '/usuarios', usuario ? 'PATCH' : 'POST', cerrar);
  const errores = form.formState.errors;
  return <Modal titulo={usuario ? 'Editar usuario' : 'Nuevo usuario'} cerrar={cerrar} bloqueado={accion.isPending}>
    <form className="formulario" noValidate onSubmit={form.handleSubmit(datos => {
      if (!usuario && !datos.clave) { form.setError('clave', { message: 'Ingresa una contraseña.' }); return; }
      accion.mutate({ ...datos, clave: datos.clave || undefined });
    })}>
      <label>Nombre<input autoComplete="name" {...form.register('nombre')} /><ErrorCampo mensaje={errores.nombre?.message} /></label>
      <label>Correo electrónico<input type="email" autoComplete="email" {...form.register('email')} /><ErrorCampo mensaje={errores.email?.message} /></label>
      <label>Rol<select {...form.register('rol')}>{Object.entries(roles).map(([valor, texto]) => <option value={valor} key={valor}>{texto}</option>)}</select></label>
      <label>{usuario ? 'Nueva contraseña (opcional)' : 'Contraseña'}<input type="password" autoComplete="new-password" {...form.register('clave')} />
        <ErrorCampo mensaje={errores.clave?.message} /></label>
      {accion.isError && <Mensaje error>{accion.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={accion.isPending} />
    </form>
  </Modal>;
}

function CambiarEstadoUsuario({ usuario, cerrar }: { usuario: Usuario; cerrar: () => void }) {
  const guardar = useGuardar<{ activo: boolean }>('/usuarios/' + usuario.id, 'PATCH', cerrar);
  return <Confirmar titulo={usuario.activo ? 'Dar de baja al usuario' : 'Reactivar usuario'}
    texto={usuario.activo ? usuario.nombre + ' perderá el acceso. Su historial de muestreos y asignaciones se conservará.' : usuario.nombre + ' recuperará el acceso con su rol actual.'}
    accion={usuario.activo ? 'Dar de baja' : 'Reactivar'} cerrar={cerrar} ejecutar={() => guardar.mutate({ activo: !usuario.activo })}
    pendiente={guardar.isPending} error={guardar.error?.message} />;
}

export function Usuarios() {
  const [buscar, setBuscar] = useState('');
  const [rol, setRol] = useState('');
  const [activo, setActivo] = useState('');
  const [editor, editar] = useState<Usuario | 'nuevo' | null>(null);
  const [confirmar, setConfirmar] = useState<Usuario | null>(null);
  const listado = useListado<Usuario>('/usuarios', { buscar, rol, activo });
  return <><Encabezado titulo="Usuarios" texto="Gestiona el acceso del equipo administrativo y técnico." accion={<Nuevo onClick={() => editar('nuevo')}>Nuevo usuario</Nuevo>} />
    <div className="filtros panel">
      <label>Buscar<input type="search" placeholder="Nombre o correo" maxLength={120} value={buscar} onChange={e => { setBuscar(e.target.value); listado.cambiar(1); }} /></label>
      <Selector etiqueta="Rol" valor={rol} actualizar={v => { setRol(v); listado.cambiar(1); }}
        opciones={Object.entries(roles).map(([id, nombre]) => ({ id, nombre }))} />
      <Selector etiqueta="Estado" valor={activo} actualizar={v => { setActivo(v); listado.cambiar(1); }}
        opciones={[{ id: 'true', nombre: 'Activo' }, { id: 'false', nombre: 'Inactivo' }]} />
    </div>
    <Lista listado={listado}>{filas => <Tabla filas={filas} columnas={[
      { nombre: 'Nombre', celda: u => <strong>{u.nombre}</strong> }, { nombre: 'Correo', celda: u => u.email },
      { nombre: 'Rol', celda: u => roles[u.rol] }, { nombre: 'Estado', celda: u => <Estado tipo={u.activo ? 'activo' : 'inactivo'}>{u.activo ? 'Activo' : 'Inactivo'}</Estado> },
      { nombre: 'Acciones', celda: u => <div className="acciones-tabla"><button className="texto-boton" onClick={() => editar(u)}>Editar</button>
        <button className="texto-boton" onClick={() => setConfirmar(u)}>{u.activo ? 'Dar de baja' : 'Reactivar'}</button></div> },
    ]} />}</Lista>
    {editor && <EditarUsuario usuario={editor === 'nuevo' ? undefined : editor} cerrar={() => editar(null)} />}
    {confirmar && <CambiarEstadoUsuario usuario={confirmar} cerrar={() => setConfirmar(null)} />}
  </>;
}

const niveles = {
  departamentos: { singular: 'departamento', titulo: 'Departamentos', superior: null },
  municipios: { singular: 'municipio', titulo: 'Municipios', superior: 'departamentoId' },
  comunidades: { singular: 'comunidad', titulo: 'Comunidades', superior: 'municipioId' },
} as const;
type Nivel = keyof typeof niveles;
type FilaLocalidad = Localidad & Partial<Municipio> & Partial<Comunidad>;
const localidadEsquema = z.object({ nombre, superior: z.string() });

function EditarLocalidad({ tipo, registro, cerrar }: { tipo: Nivel; registro?: FilaLocalidad; cerrar: () => void }) {
  const nivel = niveles[tipo];
  const claveSuperior = nivel.superior;
  const [departamento, setDepartamento] = useState(registro?.municipio?.departamento.id ?? '');
  const departamentos = useOpciones('/departamentos', {}, !!claveSuperior);
  const municipios = useOpciones('/municipios', { departamentoId: departamento }, tipo === 'comunidades' && !!departamento);
  const form = useForm({ resolver: zodResolver(localidadEsquema),
    defaultValues: { nombre: registro?.nombre ?? '', superior: claveSuperior ? registro?.[claveSuperior] ?? '' : '' },
  });
  const guardar = useGuardar<Record<string, string>>('/' + tipo + (registro ? '/' + registro.id : ''), registro ? 'PATCH' : 'POST', cerrar);
  return <Modal titulo={(registro ? 'Editar ' : 'Registrar ') + nivel.singular} cerrar={cerrar} bloqueado={guardar.isPending}>
    <form className="formulario" onSubmit={form.handleSubmit(datos => {
      if (claveSuperior && !datos.superior) { form.setError('superior', { message: 'Selecciona una localidad.' }); return; }
      guardar.mutate(claveSuperior ? { nombre: datos.nombre, [claveSuperior]: datos.superior } : { nombre: datos.nombre });
    })}>
      <label>Nombre<input {...form.register('nombre')} /><ErrorCampo mensaje={form.formState.errors.nombre?.message} /></label>
      {tipo === 'comunidades' && <Selector etiqueta="Departamento" valor={departamento}
        actualizar={v => { setDepartamento(v); form.setValue('superior', ''); }} opciones={departamentos.data}
        deshabilitado={!departamentos.data} todos="Selecciona un departamento" />}
      {claveSuperior && <label>{tipo === 'municipios' ? 'Departamento' : 'Municipio'}
        <Controller name="superior" control={form.control} render={({ field }) => (
          <select {...field} disabled={tipo === 'municipios' ? !departamentos.data : !municipios.data}>
            <option value="">Selecciona una localidad</option>
            {(tipo === 'municipios' ? departamentos.data : municipios.data)?.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select>
        )} />
        <ErrorCampo mensaje={form.formState.errors.superior?.message} />
      </label>}
      {departamentos.isError && <Mensaje error>{departamentos.error.message}</Mensaje>}
      {municipios.isError && <Mensaje error>{municipios.error.message}</Mensaje>}
      {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={guardar.isPending} />
    </form>
  </Modal>;
}

export function Localidades({ tipo }: { tipo: Nivel }) {
  const [buscar, setBuscar] = useState('');
  const [editor, editar] = useState<FilaLocalidad | 'nuevo' | null>(null);
  const ubicacion = useFiltroUbicacion();
  const listado = useListado<FilaLocalidad>('/' + tipo, { buscar, departamentoId: ubicacion.departamentoId, municipioId: ubicacion.municipioId });
  const { titulo, singular } = niveles[tipo];
  return <><Encabezado titulo={titulo} accion={<Nuevo onClick={() => editar('nuevo')}>Registrar {singular}</Nuevo>} />
    <div className="filtros panel">
      <label>Buscar<input type="search" placeholder="Nombre" maxLength={120} value={buscar} onChange={e => { setBuscar(e.target.value); listado.cambiar(1); }} /></label>
      {tipo !== 'departamentos' && <FiltrosUbicacion ubicacion={ubicacion} cambiar={() => listado.cambiar(1)} nivel={tipo === 'municipios' ? 'departamento' : 'municipio'} />}
    </div>
    <Lista listado={listado}>{filas => <Tabla filas={filas} columnas={[
      { nombre: 'Nombre', celda: l => <strong>{l.nombre}</strong> },
      ...(tipo !== 'departamentos' ? [{ nombre: 'Departamento', celda: (l: FilaLocalidad) => l.departamento?.nombre ?? l.municipio?.departamento.nombre }] : []),
      ...(tipo === 'comunidades' ? [{ nombre: 'Municipio', celda: (l: FilaLocalidad) => l.municipio?.nombre }] : []),
      { nombre: 'Acciones', celda: l => <button className="texto-boton" onClick={() => editar(l)}>Editar</button> },
    ]} />}</Lista>
    {editor && <EditarLocalidad tipo={tipo} registro={editor === 'nuevo' ? undefined : editor} cerrar={() => editar(null)} />}
  </>;
}

const cuerpoEsquema = z.object({
  nombre, tipo: z.enum(['RIO', 'ARROYO', 'LAGO', 'HUMEDAL']), descripcion: z.string().trim().min(1, 'Ingresa una descripción.').max(4000),
  comunidadId: z.uuid('Selecciona una comunidad.'), latitud: z.number().min(-90).max(90),
  longitud: z.number().min(-180).max(180), estado: z.enum(['ACTIVO', 'INACTIVO']),
});
type FormCuerpo = z.output<typeof cuerpoEsquema>;

function EditarCuerpo({ cuerpo, cerrar }: { cuerpo?: Cuerpo; cerrar: () => void }) {
  const [departamento, setDepartamento] = useState(cuerpo?.comunidad.municipio.departamento.id ?? '');
  const [municipio, setMunicipio] = useState(cuerpo?.comunidad.municipio.id ?? '');
  const departamentos = useOpciones('/departamentos');
  const municipios = useOpciones('/municipios', { departamentoId: departamento }, !!departamento);
  const comunidades = useOpciones('/comunidades', { municipioId: municipio }, !!municipio);
  const [archivos, setArchivos] = useState<Archivo[]>(cuerpo?.archivos.map(item => item.archivo) ?? []);
  const [cargando, setCargando] = useState(false);
  const guardar = useGuardar<FormCuerpo & { archivos: string[] }>('/cuerpos-agua' + (cuerpo ? '/' + cuerpo.id : ''), cuerpo ? 'PATCH' : 'POST', cerrar);
  const form = useForm<FormCuerpo>({ resolver: zodResolver(cuerpoEsquema), defaultValues: {
    nombre: cuerpo?.nombre ?? '', tipo: cuerpo?.tipo ?? 'RIO', descripcion: cuerpo?.descripcion ?? '',
    comunidadId: cuerpo?.comunidadId ?? '', latitud: cuerpo?.latitud, longitud: cuerpo?.longitud, estado: cuerpo?.estado ?? 'ACTIVO',
  } });
  const [latitud, longitud] = useWatch({ control: form.control, name: ['latitud', 'longitud'] });
  const errores = form.formState.errors;
  const pendiente = guardar.isPending || cargando;
  return <Modal titulo={cuerpo ? 'Editar cuerpo de agua' : 'Registrar cuerpo de agua'} cerrar={cerrar} amplio bloqueado={pendiente}>
    <form className="formulario" onSubmit={form.handleSubmit(datos => guardar.mutate({ ...datos, archivos: archivos.map(a => a.id) }))}>
      <div className="rejilla-form">
        <label>Nombre<input {...form.register('nombre')} /><ErrorCampo mensaje={errores.nombre?.message} /></label>
        <label>Tipo<select {...form.register('tipo')}>{Object.entries(tipos).map(([id, texto]) => <option value={id} key={id}>{texto}</option>)}</select></label>
      </div>
      <label>Descripción<textarea rows={3} {...form.register('descripcion')} /><ErrorCampo mensaje={errores.descripcion?.message} /></label>
      <div className="rejilla-form tres">
        <Selector etiqueta="Departamento" valor={departamento} actualizar={v => { setDepartamento(v); setMunicipio(''); form.setValue('comunidadId', ''); }}
          opciones={departamentos.data} deshabilitado={!departamentos.data} todos="Selecciona un departamento" />
        <Selector etiqueta="Municipio" valor={municipio} actualizar={v => { setMunicipio(v); form.setValue('comunidadId', ''); }}
          opciones={municipios.data} deshabilitado={!municipios.data} todos="Selecciona un municipio" />
        <label>Comunidad<Controller name="comunidadId" control={form.control} render={({ field }) => (
          <select {...field} disabled={!comunidades.data}>
            <option value="">Selecciona una comunidad</option>
            {comunidades.data?.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select>
        )} />
          <ErrorCampo mensaje={errores.comunidadId?.message} /></label>
      </div>
      {[departamentos.error, municipios.error, comunidades.error].find(Boolean) && <Mensaje error>No se pudieron cargar las localidades.</Mensaje>}
      <fieldset><legend>Coordenadas del cuerpo de agua</legend><p className="nota">Marca la ubicación en el mapa o ingresa las coordenadas.</p>
        <div className="rejilla-form">
          <label>Latitud<input type="number" step="any" {...form.register('latitud', { valueAsNumber: true })} /><ErrorCampo mensaje={errores.latitud?.message} /></label>
          <label>Longitud<input type="number" step="any" {...form.register('longitud', { valueAsNumber: true })} /><ErrorCampo mensaje={errores.longitud?.message} /></label>
        </div>
        <Suspense fallback={<Mensaje>Cargando mapa…</Mensaje>}><EditorMapa latitud={latitud} longitud={longitud} actualizar={(lat, lng) => {
          form.setValue('latitud', lat, { shouldValidate: true }); form.setValue('longitud', lng, { shouldValidate: true });
        }} /></Suspense>
      </fieldset>
      <label>Estado administrativo<select {...form.register('estado')}><option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option></select></label>
      <ArchivosCampo archivos={archivos} cambiar={setArchivos} destino="GALERIA" ocupado={cargando} setOcupado={setCargando} />
      {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={pendiente} />
    </form>
  </Modal>;
}

export function Cuerpos() {
  const [buscar, setBuscar] = useState('');
  const [tipo, setTipo] = useState('');
  const [estado, setEstado] = useState('');
  const [editor, editar] = useState<Cuerpo | 'nuevo' | null>(null);
  const [documentos, mostrarDocumentos] = useState<Cuerpo | null>(null);
  const ubicacion = useFiltroUbicacion();
  const { departamentoId, municipioId, comunidadId } = ubicacion;
  const listado = useListado<Cuerpo>('/cuerpos-agua', { buscar, tipo, estado, departamentoId, municipioId, comunidadId });
  return <><Encabezado titulo="Cuerpos de agua" texto="Registra su ubicación, comunidad y galería." accion={<Nuevo onClick={() => editar('nuevo')}>Registrar cuerpo de agua</Nuevo>} />
    <div className="filtros panel">
      <label>Buscar<input type="search" maxLength={120} placeholder="Nombre del cuerpo" value={buscar} onChange={e => { setBuscar(e.target.value); listado.cambiar(1); }} /></label>
      <Selector etiqueta="Tipo" valor={tipo} actualizar={v => { setTipo(v); listado.cambiar(1); }} opciones={Object.entries(tipos).map(([id, nombre]) => ({ id, nombre }))} />
      <Selector etiqueta="Estado" valor={estado} actualizar={v => { setEstado(v); listado.cambiar(1); }} opciones={[{ id: 'ACTIVO', nombre: 'Activo' }, { id: 'INACTIVO', nombre: 'Inactivo' }]} />
      <FiltrosUbicacion ubicacion={ubicacion} cambiar={() => listado.cambiar(1)} />
    </div>
    <Lista listado={listado}>{filas => <Tabla filas={filas} columnas={[
      { nombre: 'Nombre', celda: c => <strong>{c.nombre}</strong> }, { nombre: 'Tipo', celda: c => tipos[c.tipo] },
      { nombre: 'Ubicación', celda: c => c.comunidad.nombre + ', ' + c.comunidad.municipio.nombre },
      { nombre: 'Estado', celda: c => <Estado tipo={c.estado}>{c.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}</Estado> },
      { nombre: 'Acciones', celda: c => <div className="acciones-tabla">
        <button className="texto-boton" onClick={() => editar(c)}><Edit3 size={15} />Editar</button>
        {!!c.analisisDocumentales?.length && <button className="texto-boton" onClick={() => mostrarDocumentos(c)}>Ver análisis documentales</button>}
      </div> },
    ]} />}</Lista>
    {editor && <EditarCuerpo cuerpo={editor === 'nuevo' ? undefined : editor} cerrar={() => editar(null)} />}
    {documentos && <Modal titulo={'Análisis documentales · ' + documentos.nombre} cerrar={() => mostrarDocumentos(null)} amplio>
      <div className="formulario">{documentos.analisisDocumentales.map(documento => <article className="panel" key={documento.id}>
        <h3>{documento.titulo}</h3>
        <p className="nota">{documento.periodo}</p>
        <p className="prelineas">{documento.resumen}</p>
        <ul className="mediciones">{documento.resultados.map(resultado => <li key={resultado}>{resultado}</li>)}</ul>
      </article>)}</div>
    </Modal>}
  </>;
}

