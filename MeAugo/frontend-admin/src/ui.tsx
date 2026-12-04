import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Check, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { api, consulta, opciones, type Archivo, type Filtros, type Localidad, type Pagina } from './datos';
import { useSesion } from './sesion';

export function Encabezado({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return <header className="encabezado"><div><h1>{titulo}</h1>{texto && <p>{texto}</p>}</div>{accion}</header>;
}

export function Estado({ children, tipo }: { children: ReactNode; tipo: string }) {
  return <span className={'estado ' + tipo.toLowerCase()}>{children}</span>;
}

export function Mensaje({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={'mensaje' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>{error && <AlertCircle size={17} />}{children}</div>;
}

export function ErrorCampo({ mensaje }: { mensaje?: string }) {
  return mensaje ? <small className="error-campo" role="alert">{mensaje}</small> : null;
}

export function Nuevo({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="boton" type="button" onClick={onClick}><Plus size={18} />{children}</button>;
}

export function Modal({ titulo, cerrar, children, amplio = false, bloqueado = false }: {
  titulo: string; cerrar: () => void; children: ReactNode; amplio?: boolean; bloqueado?: boolean;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const actual = dialogo.current;
    actual?.showModal();
    return () => { actual?.close(); };
  }, []);
  return <dialog ref={dialogo} className={amplio ? 'modal amplio' : 'modal'} aria-labelledby={id}
    onCancel={evento => { evento.preventDefault(); if (!bloqueado) cerrar(); }}>
    <div className="modal-encabezado"><h2 id={id}>{titulo}</h2>
      <button type="button" className="boton-icono" aria-label="Cerrar" onClick={cerrar} disabled={bloqueado}><X size={20} /></button></div>
    <div className="modal-cuerpo">{children}</div>
  </dialog>;
}

export function Acciones({ cerrar, pendiente, texto = 'Guardar' }: { cerrar: () => void; pendiente: boolean; texto?: string }) {
  return <div className="acciones-form"><button type="button" className="boton secundario" disabled={pendiente} onClick={cerrar}>Cancelar</button>
    <button type="submit" className="boton" disabled={pendiente}><Check size={17} />{pendiente ? 'Guardando…' : texto}</button></div>;
}

export function Confirmar({ titulo, texto, accion, cerrar, ejecutar, pendiente, error }: {
  titulo: string; texto: string; accion: string; cerrar: () => void; ejecutar: () => void; pendiente: boolean; error?: string;
}) {
  return <Modal titulo={titulo} cerrar={cerrar} bloqueado={pendiente}><p>{texto}</p>
    {error && <Mensaje error>{error}</Mensaje>}
    <div className="acciones-form"><button type="button" className="boton secundario" disabled={pendiente} onClick={cerrar}>Cancelar</button>
      <button className="boton peligro" onClick={ejecutar} disabled={pendiente}>{pendiente ? 'Procesando…' : accion}</button></div>
  </Modal>;
}

export function Tabla<T>({ filas, columnas }: { filas: T[]; columnas: { nombre: string; celda: (item: T) => ReactNode }[] }) {
  return <div className="tabla-contenedor" tabIndex={0} role="region" aria-label="Tabla de resultados">
    <table><thead><tr>{columnas.map(col => <th scope="col" key={col.nombre}>{col.nombre}</th>)}</tr></thead>
      <tbody>{filas.map((fila, i) => <tr key={(fila as { id?: string }).id ?? i}>{columnas.map(col => <td key={col.nombre}>{col.celda(fila)}</td>)}</tr>)}</tbody></table>
  </div>;
}

export function Paginacion({ datos, cambiar }: { datos: Pagina<unknown>; cambiar: (pagina: number) => void }) {
  const paginas = Math.max(1, Math.ceil(datos.total / datos.limite));
  return <nav className="paginacion" aria-label="Paginación">
    <span aria-live="polite">{datos.total} registros · Página {datos.pagina} de {paginas}</span><div>
      <button className="boton secundario" onClick={() => cambiar(datos.pagina - 1)} disabled={datos.pagina <= 1}>Anterior</button>
      <button className="boton secundario" onClick={() => cambiar(datos.pagina + 1)} disabled={datos.pagina >= paginas}>Siguiente</button>
    </div></nav>;
}

export function useListado<T>(ruta: string, filtros: Filtros = {}) {
  const [pagina, cambiar] = useState(1);
  const resultado = useQuery({
    queryKey: ['listado', ruta, filtros, pagina], queryFn: ({ signal }) => consulta<Pagina<T>>(ruta, { ...filtros, pagina }, signal),
    placeholderData: keepPreviousData,
  });
  const total = resultado.data?.total;
  const limite = resultado.data?.limite ?? 12;
  const placeholder = resultado.isPlaceholderData;
  useEffect(() => {
    if (total !== undefined && !placeholder && pagina > Math.max(1, Math.ceil(total / limite))) cambiar(Math.max(1, Math.ceil(total / limite)));
  }, [total, limite, pagina, placeholder]);
  return { ...resultado, cambiar };
}

export function Lista<T>({ listado, children, vacio = 'No hay registros para los filtros seleccionados.' }: {
  listado: ReturnType<typeof useListado<T>>; children: (datos: T[]) => ReactNode; vacio?: string;
}) {
  if (listado.isPending) return <Mensaje>Cargando registros…</Mensaje>;
  if (listado.isError) return <Mensaje error>{listado.error.message}</Mensaje>;
  return <div className="panel listado">
    {listado.data.datos.length ? children(listado.data.datos) : <Mensaje>{vacio}</Mensaje>}
    {listado.data.total > 0 && <Paginacion datos={listado.data} cambiar={listado.cambiar} />}
  </div>;
}

export function useOpciones<T = Localidad>(ruta: string, filtros: Filtros = {}, habilitado = true) {
  return useQuery({
    queryKey: ['opciones', ruta, filtros], queryFn: ({ signal }) => opciones<T>(ruta, filtros, signal), enabled: habilitado,
  });
}

export function Selector({ etiqueta, valor, actualizar, opciones, deshabilitado, todos }: {
  etiqueta: string; valor: string; actualizar: (valor: string) => void;
  opciones?: { id: string; nombre: string }[]; deshabilitado?: boolean; todos?: string;
}) {
  return <label>{etiqueta}<select value={valor} disabled={deshabilitado} onChange={e => actualizar(e.target.value)}>
    <option value="">{todos ?? 'Todos'}</option>{opciones?.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
  </select></label>;
}

export function useGuardar<T>(ruta: string, metodo: 'POST' | 'PATCH' | 'DELETE', completado: () => void) {
  const cliente = useQueryClient();
  const { csrfToken } = useSesion();
  return useMutation({
    mutationFn: (datos: T) => api(ruta, { method: metodo, body: datos === undefined ? undefined : JSON.stringify(datos) }, csrfToken),
    onSuccess: async () => {
      await cliente.invalidateQueries({ predicate: consulta => consulta.queryKey[0] !== 'sesion' });
      completado();
    },
  });
}

export function ArchivosCampo({ archivos, cambiar, destino, ocupado, setOcupado }: {
  archivos: Archivo[]; cambiar: (archivos: Archivo[]) => void; destino: 'GALERIA' | 'MUESTREO';
  ocupado: boolean; setOcupado: (ocupado: boolean) => void;
}) {
  const { csrfToken } = useSesion();
  const [error, setError] = useState('');
  const inputId = useId();
  async function cargar(entradas: File[]) {
    setError('');
    if (!entradas.length) return;
    if (entradas.length + archivos.length > 24) { setError('Puedes adjuntar hasta 24 archivos.'); return; }
    setOcupado(true);
    const nuevos = [...archivos];
    const errores: string[] = [];
    try {
      for (const archivo of entradas) {
        const body = new FormData();
        body.append('archivo', archivo);
        try { nuevos.push(await api<Archivo>('/media?destino=' + destino, { method: 'POST', body }, csrfToken)); }
        catch (error) { errores.push(archivo.name + ' · ' + (error instanceof Error ? error.message : 'No se pudo cargar.')); }
      }
      cambiar(nuevos);
      setError(errores.join(' '));
    } finally { setOcupado(false); }
  }
  return <div className="archivos-campo">
    <label htmlFor={inputId}>{destino === 'GALERIA' ? 'Galería' : 'Evidencias'}<input id={inputId} type="file" multiple
      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" disabled={ocupado || archivos.length >= 24}
      onChange={e => { const entradas = Array.from(e.target.files ?? []); e.target.value = ''; void cargar(entradas); }} /></label>
    <small>JPEG, PNG, WebP, MP4 o WebM. Hasta 24 archivos.</small>
    {ocupado && <Mensaje>Cargando archivos…</Mensaje>}
    {error && <Mensaje error>{error}</Mensaje>}
    {archivos.length > 0 && <div className="miniaturas">{archivos.map((archivo, i) => <div key={archivo.id}>
      {archivo.mime.startsWith('image/') ? <a href={'/media/' + archivo.id} target="_blank" rel="noreferrer">
        <img src={'/media/' + archivo.id} alt={'Archivo ' + (i + 1)} loading="lazy" /></a>
        : <video controls preload="metadata" src={'/media/' + archivo.id} aria-label={'Video ' + (i + 1)} />}
      <button type="button" className="boton secundario" disabled={ocupado} onClick={() => cambiar(archivos.filter(item => item.id !== archivo.id))}
        aria-label={'Quitar archivo ' + (i + 1)}>Quitar</button>
    </div>)}</div>}
  </div>;
}
