import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { fecha, type Articulo, type Cuerpo, type Reporte } from './datos';
import { FiltrosUbicacion, useFiltroUbicacion } from './localidades';
import { Acciones, Confirmar, Encabezado, ErrorCampo, Estado, Lista, Mensaje, Modal, Nuevo, Selector, Tabla, useGuardar, useListado, useOpciones } from './ui';

const articuloEsquema = z.object({
  titulo: z.string().trim().min(3, 'Ingresa un título con al menos tres caracteres.').max(160),
  resumen: z.string().trim().min(1, 'Ingresa un resumen.').max(400),
  contenido: z.string().trim().min(1, 'Ingresa el contenido del artículo.').max(30000),
  cuerpoId: z.union([z.literal(''), z.uuid()]),
  publicar: z.boolean(),
});
type FormArticulo = z.output<typeof articuloEsquema>;

function EditarArticulo({ articulo, cerrar }: { articulo?: Articulo; cerrar: () => void }) {
  const cuerpos = useOpciones<Cuerpo>('/cuerpos-agua');
  const form = useForm({ resolver: zodResolver(articuloEsquema), defaultValues: {
    titulo: articulo?.titulo ?? '', resumen: articulo?.resumen ?? '', contenido: articulo?.contenido ?? '',
    cuerpoId: articulo?.cuerpoId ?? '', publicar: !!articulo?.publicadoEn,
  } });
  const cuerpoId = useWatch({ control: form.control, name: 'cuerpoId' });
  const guardar = useGuardar<Omit<FormArticulo, 'cuerpoId'> & { cuerpoId: string | null }>('/articulos' + (articulo ? '/' + articulo.id : ''), articulo ? 'PATCH' : 'POST', cerrar);
  const errores = form.formState.errors;
  return <Modal titulo={articulo ? 'Editar artículo' : 'Crear artículo'} cerrar={cerrar} amplio bloqueado={guardar.isPending}>
    <form className="formulario" onSubmit={form.handleSubmit(datos => guardar.mutate({ ...datos, cuerpoId: datos.cuerpoId || null }))}>
      <label>Título<input maxLength={160} {...form.register('titulo')} /><ErrorCampo mensaje={errores.titulo?.message} /></label>
      <label>Resumen<textarea rows={2} maxLength={400} {...form.register('resumen')} /><ErrorCampo mensaje={errores.resumen?.message} /></label>
      <label>Contenido<textarea rows={8} maxLength={30000} {...form.register('contenido')} /><ErrorCampo mensaje={errores.contenido?.message} /></label>
      <Selector etiqueta="Cuerpo de agua relacionado (opcional)" valor={cuerpoId} actualizar={v => form.setValue('cuerpoId', v)}
        opciones={cuerpos.data} deshabilitado={!cuerpos.data} todos="Sin cuerpo de agua relacionado" />
      {cuerpos.isError && <Mensaje error>{cuerpos.error.message}</Mensaje>}
      <label className="check"><input type="checkbox" {...form.register('publicar')} />Publicado en el portal</label>
      {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={guardar.isPending} />
    </form>
  </Modal>;
}

function EliminarArticulo({ articulo, cerrar }: { articulo: Articulo; cerrar: () => void }) {
  const eliminar = useGuardar<void>('/articulos/' + articulo.id, 'DELETE', cerrar);
  return <Confirmar titulo="Eliminar artículo" texto={'Se eliminará el artículo «' + articulo.titulo + '».'} accion="Eliminar artículo"
    cerrar={cerrar} ejecutar={() => eliminar.mutate()} pendiente={eliminar.isPending} error={eliminar.error?.message} />;
}

export function Articulos() {
  const [buscar, setBuscar] = useState('');
  const [editor, editar] = useState<Articulo | 'nuevo' | null>(null);
  const [eliminar, setEliminar] = useState<Articulo | null>(null);
  const listado = useListado<Articulo>('/articulos', { buscar });
  return <><Encabezado titulo="Artículos informativos" texto="Crea borradores y publica información sobre el monitoreo." accion={<Nuevo onClick={() => editar('nuevo')}>Crear artículo</Nuevo>} />
    <div className="filtros panel"><label>Buscar artículos<input type="search" maxLength={120} value={buscar} onChange={e => { setBuscar(e.target.value); listado.cambiar(1); }} /></label></div>
    <Lista listado={listado}>{filas => <Tabla filas={filas} columnas={[
      { nombre: 'Título', celda: a => <strong>{a.titulo}</strong> }, { nombre: 'Cuerpo de agua', celda: a => a.cuerpo?.nombre ?? '—' },
      { nombre: 'Estado', celda: a => <Estado tipo={a.publicadoEn ? 'publicado' : 'borrador'}>{a.publicadoEn ? 'Publicado' : 'Borrador'}</Estado> },
      { nombre: 'Fecha de publicación', celda: a => a.publicadoEn ? fecha(a.publicadoEn) : '—' },
      { nombre: 'Acciones', celda: a => <div className="acciones-tabla"><button className="texto-boton" onClick={() => editar(a)}>Editar</button>
        <button className="texto-boton peligro-texto" onClick={() => setEliminar(a)}>Eliminar</button></div> },
    ]} />}</Lista>
    {editor && <EditarArticulo articulo={editor === 'nuevo' ? undefined : editor} cerrar={() => editar(null)} />}
    {eliminar && <EliminarArticulo articulo={eliminar} cerrar={() => setEliminar(null)} />}
  </>;
}

export function Reportes() {
  const ubicacion = useFiltroUbicacion();
  const { departamentoId, municipioId, comunidadId } = ubicacion;
  const listado = useListado<Reporte>('/reportes/comunidades', { departamentoId, municipioId, comunidadId });
  return <><Encabezado titulo="Reportes por comunidad" texto="Consulta el número de sitios, análisis y publicaciones por comunidad." />
    <div className="filtros panel"><FiltrosUbicacion ubicacion={ubicacion} cambiar={() => listado.cambiar(1)} /></div>
    <Lista listado={listado}>{filas => <Tabla filas={filas} columnas={[
      { nombre: 'Comunidad', celda: r => <strong>{r.nombre}</strong> }, { nombre: 'Municipio', celda: r => r.municipio.nombre },
      { nombre: 'Departamento', celda: r => r.municipio.departamento.nombre }, { nombre: 'Cuerpos de agua', celda: r => r.resumen.cuerpos },
      { nombre: 'Análisis', celda: r => r.resumen.totalAnalisis }, { nombre: 'Publicados', celda: r => r.resumen.publicados },
      { nombre: 'Último muestreo', celda: r => r.resumen.ultimoMuestreo ? fecha(r.resumen.ultimoMuestreo) : '—' },
    ]} />}</Lista>
  </>;
}
