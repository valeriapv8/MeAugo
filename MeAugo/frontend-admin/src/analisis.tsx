import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { avisoPotabilidad, claridad, consulta, estados, fecha, numero, type Analisis, type Archivo, type Salida } from './datos';
import { TarjetaSalida } from './salidas';
import { useSesion } from './sesion';
import { Acciones, ArchivosCampo, Encabezado, ErrorCampo, Estado, Lista, Mensaje, Modal, Nuevo, Selector, Tabla, useGuardar, useListado } from './ui';

const analisisEsquema = z.object({
  cuerpoId: z.uuid('Selecciona un cuerpo de agua.'),
  fechaMuestreo: z.iso.date('Selecciona la fecha del muestreo.'),
  observaciones: z.string().trim().max(4000),
  turbidez: z.number('Ingresa un valor de turbidez.').nonnegative('La turbidez debe ser no negativa.'),
  ancho: z.number('Ingresa el ancho.').positive('El ancho debe ser positivo.'),
  profundidad: z.number('Ingresa la profundidad.').positive('La profundidad debe ser positiva.'),
  velocidad: z.number('Ingresa la velocidad.').nonnegative('La velocidad debe ser no negativa.'),
  ph: z.number().min(0).max(14).optional(),
  oxigenoDisuelto: z.number().nonnegative().optional(),
  temperatura: z.number().optional(),
}).refine(d => Number.isFinite(d.ancho * d.profundidad * d.velocidad) && d.ancho * d.profundidad > 0, {
  path: ['velocidad'], message: 'El área y el caudal deben ser finitos.',
});
type FormAnalisis = z.output<typeof analisisEsquema>;
type EntradaAnalisis = Omit<FormAnalisis, 'ph' | 'oxigenoDisuelto' | 'temperatura' | 'ancho' | 'profundidad' | 'velocidad'> & {
  salidaId: string; caudal: Pick<FormAnalisis, 'ancho' | 'profundidad' | 'velocidad'>;
  complementarios: Pick<FormAnalisis, 'ph' | 'oxigenoDisuelto' | 'temperatura'>; archivos: string[];
};

function FormMuestreo({ salida, cuerpoInicial }: { salida: Salida; cuerpoInicial: string }) {
  const navegar = useNavigate();
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [cargando, setCargando] = useState(false);
  const guardar = useGuardar<EntradaAnalisis>('/analisis', 'POST', () => navegar('/analisis?salida=' + salida.id));
  const cuerpoAsignado = salida.cuerpos.find(({ cuerpo }) => cuerpo.id === cuerpoInicial);
  const form = useForm({ resolver: zodResolver(analisisEsquema), defaultValues: {
    cuerpoId: cuerpoAsignado?.cuerpo.id ?? (salida.cuerpos.length === 1 ? salida.cuerpos[0].cuerpo.id : ''),
    observaciones: '', fechaMuestreo: '',
  } });
  const [ancho, profundidad, velocidad] = useWatch({ control: form.control, name: ['ancho', 'profundidad', 'velocidad'] });
  const area = ancho > 0 && profundidad > 0 && Number.isFinite(ancho * profundidad) ? ancho * profundidad : undefined;
  const caudal = area !== undefined && velocidad >= 0 && Number.isFinite(area * velocidad) ? area * velocidad : undefined;
  const errores = form.formState.errors;
  const pendiente = guardar.isPending || cargando;
  const opcional = { setValueAs: (valor: string) => valor === '' ? undefined : Number(valor) };
  return <form className="formulario" noValidate onSubmit={form.handleSubmit(datos => {
    const { ancho, profundidad, velocidad, ph, oxigenoDisuelto, temperatura, ...muestreo } = datos;
    guardar.mutate({ ...muestreo, salidaId: salida.id, caudal: { ancho, profundidad, velocidad },
      complementarios: { ph, oxigenoDisuelto, temperatura }, archivos: archivos.map(archivo => archivo.id) });
  })}>
    <section className="panel formulario"><h2>Datos del muestreo</h2><div className="rejilla-form">
      <label>Cuerpo de agua<select {...form.register('cuerpoId')}><option value="">Selecciona un cuerpo de agua</option>
        {salida.cuerpos.map(({ cuerpo }) => <option value={cuerpo.id} key={cuerpo.id}>{cuerpo.nombre}</option>)}</select>
        <ErrorCampo mensaje={errores.cuerpoId?.message} /></label>
      <label>Fecha de muestreo<input type="date" {...form.register('fechaMuestreo')} /><ErrorCampo mensaje={errores.fechaMuestreo?.message} /></label>
    </div><label>Observaciones<textarea rows={3} {...form.register('observaciones')} /><ErrorCampo mensaje={errores.observaciones?.message} /></label></section>
    <section className="panel formulario"><h2>Turbidez</h2>
      <label>Turbidez (NTU)<input type="number" min="0" step="any" inputMode="decimal" {...form.register('turbidez', { valueAsNumber: true })} />
        <ErrorCampo mensaje={errores.turbidez?.message} /></label><p className="nota">{avisoPotabilidad}</p></section>
    <section className="panel formulario"><h2>Caudal</h2><div className="rejilla-form tres">
      <label>Ancho (m)<input type="number" step="any" inputMode="decimal" {...form.register('ancho', { valueAsNumber: true })} /><ErrorCampo mensaje={errores.ancho?.message} /></label>
      <label>Profundidad media (m)<input type="number" step="any" inputMode="decimal" {...form.register('profundidad', { valueAsNumber: true })} /><ErrorCampo mensaje={errores.profundidad?.message} /></label>
      <label>Velocidad media (m/s)<input type="number" step="any" inputMode="decimal" {...form.register('velocidad', { valueAsNumber: true })} /><ErrorCampo mensaje={errores.velocidad?.message} /></label>
    </div><dl className="mediciones" aria-live="polite"><div><dt>Área transversal</dt><dd>{area === undefined ? '—' : numero.format(area) + ' m²'}</dd></div>
      <div><dt>Caudal calculado</dt><dd>{caudal === undefined ? '—' : numero.format(caudal) + ' m³/s'}</dd></div></dl></section>
    <section className="panel formulario"><h2>Mediciones complementarias</h2><p className="nota">Campos opcionales.</p><div className="rejilla-form tres">
      <label>pH<input type="number" min="0" max="14" step="any" inputMode="decimal" {...form.register('ph', opcional)} /><ErrorCampo mensaje={errores.ph?.message} /></label>
      <label>Oxígeno disuelto (mg/L)<input type="number" min="0" step="any" inputMode="decimal" {...form.register('oxigenoDisuelto', opcional)} /><ErrorCampo mensaje={errores.oxigenoDisuelto?.message} /></label>
      <label>Temperatura (°C)<input type="number" step="any" inputMode="decimal" {...form.register('temperatura', opcional)} /><ErrorCampo mensaje={errores.temperatura?.message} /></label>
    </div></section>
    <section className="panel"><h2>Multimedia</h2><ArchivosCampo archivos={archivos} cambiar={setArchivos} destino="MUESTREO" ocupado={cargando} setOcupado={setCargando} /></section>
    {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
    <Acciones cerrar={() => navegar('/salidas/' + salida.id)} pendiente={pendiente} texto="Registrar análisis" />
  </form>;
}

export function Muestreo() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const salida = useQuery({ queryKey: ['salida', id], queryFn: ({ signal }) => consulta<Salida>('/salidas/' + id, {}, signal) });
  return <><Link className="texto-boton volver" to={'/salidas/' + id}>Volver a la salida</Link><Encabezado titulo="Registrar muestreo" />
    {salida.isPending && <Mensaje>Cargando asignaciones…</Mensaje>}
    {salida.isError && <Mensaje error>{salida.error.message}</Mensaje>}
    {salida.data && <FormMuestreo salida={salida.data} cuerpoInicial={params.get('cuerpo') ?? ''} />}
  </>;
}

function ElegirSalidaMuestreo({ cerrar }: { cerrar: () => void }) {
  const salidas = useListado<Salida>('/salidas');
  return <Modal titulo="Elegir salida de campo" cerrar={cerrar} amplio>
    <Lista listado={salidas} vacio="Aún no tienes salidas asignadas. Pide a un administrativo que te asigne una.">
      {filas => <div className="tarjetas">{filas.map(salida => <TarjetaSalida key={salida.id} salida={salida} paraMuestreo />)}</div>}
    </Lista>
  </Modal>;
}

export function AnalisisListado() {
  const { usuario } = useSesion();
  const admin = usuario.rol === 'ADMINISTRATIVO';
  const [params, setParams] = useSearchParams();
  const salidaId = params.get('salida') ?? '';
  const [estado, setEstado] = useState('');
  const [elegirSalida, setElegirSalida] = useState(false);
  const listado = useListado<Analisis>('/analisis', { salidaId, estado });
  const vacio = !admin && !salidaId && !estado ? 'Todavía no registraste ningún análisis. Selecciona Registrar muestreo para empezar.' : undefined;
  return <><Encabezado titulo={admin ? 'Análisis de muestreo' : 'Mis análisis'}
    texto={admin ? 'Consulta las mediciones y revisa los análisis antes de publicarlos.' : 'Consulta tus mediciones, evidencias y estados de revisión.'}
    accion={!admin && <Nuevo onClick={() => setElegirSalida(true)}>Registrar muestreo</Nuevo>} />
    <div className="filtros panel"><Selector etiqueta="Estado" valor={estado}
      actualizar={valor => { setEstado(valor); listado.cambiar(1); }} opciones={Object.entries(estados).map(([id, nombre]) => ({ id, nombre }))} />
      {salidaId && <button className="boton secundario" onClick={() => { setParams({}); listado.cambiar(1); }}>Quitar filtro de salida</button>}</div>
    <Lista listado={listado} vacio={vacio}>{filas => admin ? <Tabla filas={filas} columnas={[
      { nombre: 'Cuerpo de agua', celda: a => <strong>{a.cuerpo.nombre}</strong> }, { nombre: 'Muestreo', celda: a => fecha(a.fechaMuestreo) },
      { nombre: 'Técnico', celda: a => a.tecnico.nombre }, { nombre: 'Estado', celda: a => <Estado tipo={a.estado}>{estados[a.estado]}</Estado> },
      { nombre: 'Acciones', celda: a => <Link className="texto-boton" to={'/analisis/' + a.id}>Ver análisis</Link> },
    ]} /> : <div className="tarjetas">{filas.map(a => <article className="panel tarjeta-salida" key={a.id}>
      <h3>{a.cuerpo.nombre}</h3><p>{fecha(a.fechaMuestreo)}</p><Estado tipo={a.estado}>{estados[a.estado]}</Estado>
      <Link className="texto-boton" to={'/analisis/' + a.id}>Ver análisis</Link></article>)}</div>}</Lista>
    {!admin && elegirSalida && <ElegirSalidaMuestreo cerrar={() => setElegirSalida(false)} />}
  </>;
}

function Revision({ id, estado, cerrar }: { id: string; estado: 'OBSERVADO' | 'PUBLICADO'; cerrar: () => void }) {
  const observando = estado === 'OBSERVADO';
  const guardar = useGuardar<{ estado: string; comentario?: string }>('/analisis/' + id + '/revision', 'PATCH', cerrar);
  const esquema = z.object({ comentario: z.string().trim().min(observando ? 1 : 0, 'Describe las observaciones para el técnico.').max(4000) });
  const form = useForm({ resolver: zodResolver(esquema), defaultValues: { comentario: '' } });
  return <Modal titulo={observando ? 'Observar análisis' : 'Publicar análisis'} cerrar={cerrar} bloqueado={guardar.isPending}>
    <form className="formulario" onSubmit={form.handleSubmit(d => guardar.mutate({ estado, comentario: d.comentario || undefined }))}>
      {!observando && <p>El análisis y su evidencia multimedia pasarán a estar disponibles en el portal si el cuerpo de agua está activo.</p>}
      <label>{observando ? 'Observaciones de revisión' : 'Comentario interno (opcional)'}
        <textarea rows={4} {...form.register('comentario')} /><ErrorCampo mensaje={form.formState.errors.comentario?.message} /></label>
      {guardar.isError && <Mensaje error>{guardar.error.message}</Mensaje>}
      <Acciones cerrar={cerrar} pendiente={guardar.isPending} texto={observando ? 'Guardar observación' : 'Publicar'} />
    </form>
  </Modal>;
}

function Mediciones({ item }: { item: Analisis }) {
  const valores: [string, number | undefined | null, string][] = [
    ['Turbidez', item.turbidez?.ntu, 'NTU'], ['Caudal', item.caudal?.caudal, 'm³/s'], ['Ancho', item.caudal?.ancho, 'm'],
    ['Profundidad media', item.caudal?.profundidad, 'm'], ['Velocidad media', item.caudal?.velocidad, 'm/s'],
    ['Área transversal', item.caudal?.area, 'm²'], ['pH', item.complementarios?.ph, ''],
    ['Oxígeno disuelto', item.complementarios?.oxigenoDisuelto, 'mg/L'], ['Temperatura', item.complementarios?.temperatura, '°C'],
  ];
  return <dl className="mediciones">{valores.filter(([, valor]) => valor != null).map(([nombre, valor, unidad]) =>
    <div key={nombre}><dt>{nombre}</dt><dd>{numero.format(valor!)} {unidad}</dd></div>)}</dl>;
}

export function AnalisisDetalle() {
  const { id = '' } = useParams();
  const admin = useSesion().usuario.rol === 'ADMINISTRATIVO';
  const [revision, setRevision] = useState<'OBSERVADO' | 'PUBLICADO' | null>(null);
  const analisis = useQuery({ queryKey: ['analisis', id], queryFn: ({ signal }) => consulta<Analisis>('/analisis/' + id, {}, signal) });
  return <><Link className="texto-boton volver" to="/analisis">Volver a análisis</Link>
    <Encabezado titulo="Detalle de análisis" />
    {analisis.isPending && <Mensaje>Cargando análisis…</Mensaje>}
    {analisis.isError && <Mensaje error>{analisis.error.message}</Mensaje>}
    {analisis.data && <><section className="panel detalle">
      <div className="encabezado-item"><div><h2>{analisis.data.cuerpo.nombre}</h2><p>{fecha(analisis.data.fechaMuestreo)} · {analisis.data.tecnico.nombre}</p></div>
        <Estado tipo={analisis.data.estado}>{estados[analisis.data.estado]}</Estado></div>
      <Link className="texto-boton" to={'/salidas/' + analisis.data.salidaId}>Consultar salida de campo</Link>
      <Mediciones item={analisis.data} />
      {analisis.data.turbidez && <Estado tipo={analisis.data.turbidez.clasificacion}>{claridad[analisis.data.turbidez.clasificacion]}</Estado>}
      <p className="nota">{avisoPotabilidad}</p>
      {analisis.data.observaciones && <p className="prelineas">{analisis.data.observaciones}</p>}
      {analisis.data.comentarioRevision && <p className="prelineas"><strong>Comentario de revisión</strong><br />{analisis.data.comentarioRevision}</p>}
      {analisis.data.publicadoEn && <p>Publicado el {fecha(analisis.data.publicadoEn)} por {analisis.data.publicadoPor?.nombre}.</p>}
      {admin && analisis.data.estado !== 'PUBLICADO' && <div className="acciones-form"><button className="boton secundario" onClick={() => setRevision('OBSERVADO')}>Observar</button>
        <button className="boton" onClick={() => setRevision('PUBLICADO')}>Publicar análisis</button></div>}
    </section>
    <section className="panel detalle"><h2>Evidencia multimedia</h2>
      {analisis.data.archivos.length ? <div className="miniaturas">{analisis.data.archivos.map(({ archivo }, index) => archivo.mime.startsWith('image/')
        ? <a href={'/media/' + archivo.id} key={archivo.id} target="_blank" rel="noreferrer"><img src={'/media/' + archivo.id} alt={'Evidencia ' + (index + 1)} loading="lazy" /></a>
        : <video key={archivo.id} controls preload="metadata" src={'/media/' + archivo.id} aria-label={'Evidencia ' + (index + 1)} />)}</div>
        : <Mensaje>Este análisis no tiene archivos adjuntos.</Mensaje>}
    </section></>}
    {revision && <Revision id={id} estado={revision} cerrar={() => setRevision(null)} />}
  </>;
}
