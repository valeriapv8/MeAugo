import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Activity, BookOpen, Droplet, Droplets, Globe2, MapPin, Menu, Search, Waves, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  consultar, consultarTodas, fecha, fechaDocumental, formatoNumero, tipos, turbidez,
  type Analisis, type Articulo, type Cuerpo, type Galeria, type Localidad, type Pagina, type RegistroDocumental, type Resumen,
} from './datos';

const Mapa = lazy(() => import('./mapa'));
const Graficos = lazy(() => import('./graficos'));
const aviso = 'Determinar si el agua es apta para consumo requiere análisis adicionales y criterios sanitarios aplicables.';

function Marca() {
  return <Link className="marca" to="/" aria-label="MeAugo, inicio"><span><Droplets size={24} /></span>MeAugo</Link>;
}

function Navegacion() {
  const [abierto, setAbierto] = useState(false);
  return <header className="cabecera"><div className="contenedor cabecera-interior">
    <Marca />
    <button className="menu" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-controls="navegacion"
      aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}>{abierto ? <X /> : <Menu />}</button>
    <nav id="navegacion" aria-label="Navegación principal" className={abierto ? 'abierta' : ''} onClick={() => setAbierto(false)}>
      <NavLink to="/" end>Inicio</NavLink><NavLink to="/cuerpos-de-agua">Cuerpos de agua</NavLink>
      <NavLink to="/mapa">Mapa</NavLink><NavLink to="/articulos">Artículos</NavLink>
    </nav>
  </div></header>;
}

function Pie() {
  return <footer><div className="contenedor pie">
    <div><Marca /><p>Monitoreo de recursos hídricos</p>
      <p>Fotografía de portada de <a href="https://commons.wikimedia.org/wiki/File:Bolivia_-_View_of_Copacabana_and_Lake_Titicaca.jpg">P. Hughes</a>
        {' · '}<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
    </div>
    <nav aria-label="Enlaces del pie"><Link to="/cuerpos-de-agua">Cuerpos de agua</Link><Link to="/mapa">Mapa</Link></nav>
  </div></footer>;
}

function Mensaje({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={'mensaje' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>{children}</div>;
}

function Encabezado({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) {
  return <div className="encabezado">{children}<h1>{titulo}</h1>{texto && <p>{texto}</p>}</div>;
}

function Estado({ analisis, documental = false }: { analisis?: Analisis; documental?: boolean }) {
  const estado = analisis?.turbidez?.clasificacion;
  return <span className={'estado ' + (estado?.toLowerCase() ?? 'sin-datos')}>{estado ? turbidez[estado] : documental ? 'Análisis documental' : 'Sin análisis disponible'}</span>;
}

function Tarjeta({ cuerpo }: { cuerpo: Cuerpo }) {
  const imagen = cuerpo.archivos.find(item => item.archivo.mime.startsWith('image/'))?.archivo;
  return <article className="tarjeta">
    <Link to={'/cuerpos-de-agua/' + cuerpo.id}>
      <div className="tarjeta-imagen">
        {imagen ? <img src={'/media/' + imagen.id} alt={cuerpo.nombre} loading="lazy" /> : <Waves aria-hidden="true" />}
        <span className="tipo">{tipos[cuerpo.tipo]}</span>
      </div>
      <div className="tarjeta-cuerpo"><h3>{cuerpo.nombre}</h3><p><MapPin size={15} aria-hidden="true" /> {cuerpo.comunidad.nombre}, {cuerpo.comunidad.municipio.nombre}</p>
        <Estado analisis={cuerpo.analisis[0]} documental={!!cuerpo.analisisDocumentales?.length} />
      </div>
    </Link>
  </article>;
}

function TarjetaArticulo({ articulo }: { articulo: Articulo }) {
  return <article className="panel tarjeta-articulo"><BookOpen aria-hidden="true" size={22} />
    <time dateTime={articulo.publicadoEn}>{fecha(articulo.publicadoEn)}</time>
    <h3><Link to={'/articulos/' + articulo.id}>{articulo.titulo}</Link></h3><p>{articulo.resumen}</p>
  </article>;
}

function Inicio() {
  const resumen = useQuery({ queryKey: ['resumen'], queryFn: ({ signal }) => consultar<Resumen>('/resumen', {}, signal) });
  const cuerpos = useQuery({ queryKey: ['inicio-cuerpos'], queryFn: ({ signal }) => consultar<Pagina<Cuerpo>>('/cuerpos-agua', { limite: 3 }, signal) });
  const articulos = useQuery({ queryKey: ['inicio-articulos'], queryFn: ({ signal }) => consultar<Pagina<Articulo>>('/articulos', { limite: 3 }, signal) });
  const datos = [
    { clave: 'cuerpos', texto: 'Cuerpos de agua', icono: Droplet },
    { clave: 'analisis', texto: 'Análisis disponibles', icono: Activity },
    { clave: 'comunidades', texto: 'Comunidades registradas', icono: MapPin },
  ] as const;
  return <>
    <section className="hero"><div className="contenedor hero-contenido">
      <p className="sobrelinea"><Globe2 size={17} /> Monitoreo hídrico en Bolivia</p>
      <h1>Conoce el estado<br className="salto-hero" /> de nuestras aguas</h1>
      <p>Explora ríos, arroyos, lagos y humedales. Consulta muestreos publicados y estudios de fuentes identificadas.</p>
      <div className="acciones-hero"><Link className="boton" to="/cuerpos-de-agua">Explorar cuerpos de agua</Link>
        <Link className="boton secundario" to="/mapa"><MapPin size={18} /> Ver mapa</Link></div>
    </div></section>
    <div className="contenedor indicadores" aria-label="Indicadores de monitoreo">
      {datos.map(({ clave, texto, icono: Icono }) => <div className="indicador" key={clave}><span className="icono"><Icono size={23} /></span>
        <div><strong>{resumen.data ? formatoNumero.format(resumen.data[clave] + (clave === 'analisis' ? resumen.data.documentales ?? 0 : 0)) : '—'}</strong><span>{texto}</span></div>
      </div>)}
    </div>
    {resumen.isError && <div className="contenedor"><Mensaje error>{resumen.error.message}</Mensaje></div>}
    <section className="contenedor bloque">
      <div className="titulo-fila"><div><h2>Cuerpos de agua</h2><p>Ubicación, evidencias y estado de cada sitio monitoreado.</p></div>
        <Link className="enlace" to="/cuerpos-de-agua">Ver catálogo</Link></div>
      {cuerpos.isPending && <Mensaje>Cargando cuerpos de agua…</Mensaje>}
      {cuerpos.isError && <Mensaje error>{cuerpos.error.message}</Mensaje>}
      {cuerpos.data && (cuerpos.data.datos.length
        ? <div className="tarjetas">{cuerpos.data.datos.map(cuerpo => <Tarjeta key={cuerpo.id} cuerpo={cuerpo} />)}</div>
        : <Mensaje>Aún no hay cuerpos de agua registrados en el portal.</Mensaje>)}
    </section>
    <section className="franja-articulos"><div className="contenedor bloque">
      <div className="titulo-fila"><div><h2>Artículos informativos</h2><p>Publicaciones sobre el monitoreo y el cuidado del agua.</p></div>
        <Link className="enlace" to="/articulos">Ver artículos</Link></div>
      {articulos.isPending && <Mensaje>Cargando artículos…</Mensaje>}
      {articulos.isError && <Mensaje error>{articulos.error.message}</Mensaje>}
      {articulos.data && (articulos.data.datos.length
        ? <div className="tarjetas">{articulos.data.datos.map(articulo => <TarjetaArticulo key={articulo.id} articulo={articulo} />)}</div>
        : <Mensaje>Aún no se han publicado artículos.</Mensaje>)}
    </div></section>
  </>;
}

function Paginacion({ datos, cambiar }: { datos: Pagina<unknown>; cambiar: (pagina: number) => void }) {
  const paginas = Math.max(1, Math.ceil(datos.total / datos.limite));
  if (paginas < 2) return null;
  return <nav aria-label="Paginación" className="paginacion"><button onClick={() => cambiar(datos.pagina - 1)} disabled={datos.pagina <= 1}>Anterior</button>
    <span>Página {datos.pagina} de {paginas}</span>
    <button onClick={() => cambiar(datos.pagina + 1)} disabled={datos.pagina >= paginas}>Siguiente</button></nav>;
}

function LocalidadSelect({ nivel, etiqueta, valor, actualizar, superior, valorSuperior }: {
  nivel: string; etiqueta: string; valor: string; actualizar: (valor: string) => void; superior?: string; valorSuperior?: string;
}) {
  const habilitado = !superior || !!valorSuperior;
  const opciones = useQuery({
    queryKey: ['localidades', nivel, superior, valorSuperior],
    queryFn: ({ signal }) => consultarTodas<Localidad>('/' + nivel, superior ? { [superior]: valorSuperior } : {}, signal),
    enabled: habilitado,
  });
  return <label>{etiqueta}<select value={valor} disabled={!habilitado || opciones.isPending || opciones.isError} onChange={e => actualizar(e.target.value)}>
    <option value="">{opciones.isError ? 'No disponible' : habilitado && opciones.isPending ? 'Cargando…' : 'Todos'}</option>
    {opciones.data?.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
  </select></label>;
}

function Explorar({ mapa = false }: { mapa?: boolean }) {
  const [params, setParams] = useSearchParams();
  const pagina = Math.max(1, Math.min(100000, Number.parseInt(params.get('pagina') ?? '1', 10) || 1));
  const buscar = params.get('buscar') ?? '';
  const tipo = params.get('tipo') ?? '';
  const departamentoId = params.get('departamentoId') ?? '';
  const municipioId = params.get('municipioId') ?? '';
  const comunidadId = params.get('comunidadId') ?? '';
  const filtros = { buscar, tipo, departamentoId, municipioId, comunidadId };
  function cambiar(clave: string, valor: string, limpiar: string[] = []) {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set(clave, valor);
    else nuevos.delete(clave);
    if (clave !== 'pagina') nuevos.delete('pagina');
    for (const campo of limpiar) nuevos.delete(campo);
    setParams(nuevos, { replace: clave === 'buscar' });
  }
  const listado = useQuery({
    queryKey: ['cuerpos', filtros, pagina],
    queryFn: ({ signal }) => consultar<Pagina<Cuerpo>>('/cuerpos-agua', { ...filtros, pagina }, signal),
    enabled: !mapa, placeholderData: keepPreviousData,
  });
  const puntos = useQuery({
    queryKey: ['puntos', filtros], queryFn: ({ signal }) => consultarTodas<Cuerpo>('/cuerpos-agua', filtros, signal), enabled: mapa,
  });
  return <div className="contenedor pagina">
    <Encabezado titulo={mapa ? 'Mapa de cuerpos de agua' : 'Explorar cuerpos de agua'}
      texto={mapa ? 'Ubica los sitios de monitoreo y abre su ficha desde el marcador.' : 'Busca por nombre, tipo o ubicación para consultar los sitios registrados.'} />
    <div className="filtros panel">
      <label className="buscador">Buscar por nombre<span><Search aria-hidden="true" size={17} /><input type="search" value={buscar} maxLength={120}
        onChange={e => cambiar('buscar', e.target.value)} placeholder="Nombre del cuerpo de agua" /></span></label>
      <label>Tipo<select value={tipo} onChange={e => cambiar('tipo', e.target.value)}><option value="">Todos</option>
        {Object.entries(tipos).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <LocalidadSelect nivel="departamentos" etiqueta="Departamento" valor={departamentoId} actualizar={v => cambiar('departamentoId', v, ['municipioId', 'comunidadId'])} />
      <LocalidadSelect nivel="municipios" etiqueta="Municipio" valor={municipioId} actualizar={v => cambiar('municipioId', v, ['comunidadId'])} superior="departamentoId" valorSuperior={departamentoId} />
      <LocalidadSelect nivel="comunidades" etiqueta="Comunidad" valor={comunidadId} actualizar={v => cambiar('comunidadId', v)} superior="municipioId" valorSuperior={municipioId} />
    </div>
    {mapa ? <>
      {puntos.isPending && <Mensaje>Cargando mapa…</Mensaje>}
      {puntos.isError && <Mensaje error>{puntos.error.message}</Mensaje>}
      {puntos.data && <><p className="recuento">{puntos.data.length} sitios en el mapa</p>
        <Suspense fallback={<Mensaje>Cargando mapa…</Mensaje>}><Mapa cuerpos={puntos.data} /></Suspense></>}
    </> : <>
      {listado.isPending && <Mensaje>Cargando resultados…</Mensaje>}
      {listado.isError && <Mensaje error>{listado.error.message}</Mensaje>}
      {listado.data && <><p className="recuento" aria-live="polite">{listado.data.total} resultados</p>
        {listado.data.datos.length ? <div className="tarjetas">{listado.data.datos.map(cuerpo => <Tarjeta key={cuerpo.id} cuerpo={cuerpo} />)}</div>
          : <Mensaje>No hay resultados para los filtros seleccionados.</Mensaje>}
        <Paginacion datos={listado.data} cambiar={p => cambiar('pagina', String(p))} /></>}
    </>}
  </div>;
}

function Multimedia({ galeria, nombre }: { galeria: Galeria; nombre: string }) {
  if (!galeria.length) return <Mensaje>Sin archivos multimedia publicados.</Mensaje>;
  return <div className="galeria">{galeria.map(({ archivo }, indice) => archivo.mime.startsWith('image/')
    ? <a key={archivo.id} href={'/media/' + archivo.id}><img loading="lazy" src={'/media/' + archivo.id} alt={nombre + ', imagen ' + (indice + 1)} /></a>
    : <video key={archivo.id} controls preload="metadata" aria-label={nombre + ', video ' + (indice + 1)} src={'/media/' + archivo.id} />)}</div>;
}

function Medidas({ analisis }: { analisis: Analisis }) {
  const caudal = analisis.caudal;
  const parametros = analisis.complementarios;
  const valores: [string, number | null | undefined, string][] = [
    ['Turbidez', analisis.turbidez?.ntu, 'NTU'], ['Caudal', caudal?.caudal, 'm³/s'],
    ['Ancho', caudal?.ancho, 'm'], ['Profundidad media', caudal?.profundidad, 'm'], ['Velocidad media', caudal?.velocidad, 'm/s'],
    ['Área transversal', caudal?.area, 'm²'], ['pH', parametros?.ph, ''], ['Oxígeno disuelto', parametros?.oxigenoDisuelto, 'mg/L'], ['Temperatura', parametros?.temperatura, '°C'],
  ];
  return <dl className="medidas">{valores.filter(([, valor]) => valor != null).map(([etiqueta, valor, unidad]) =>
    <div key={etiqueta}><dt>{etiqueta}</dt><dd>{formatoNumero.format(valor!)} {unidad}</dd></div>)}</dl>;
}

function LecturasDocumentales({ registro }: { registro: RegistroDocumental }) {
  return <>
    {!!registro.mediciones.length && <dl className="medidas">{registro.mediciones.map(({ parametro, unidad, valor, maximo }) =>
      <div key={parametro + unidad}><dt>{parametro}</dt><dd>
        {formatoNumero.format(valor)}{maximo === undefined ? '' : ' a ' + formatoNumero.format(maximo)}{unidad ? ' ' + unidad : ''}
      </dd></div>)}</dl>}
    <p className="prelineas">{registro.detalle}</p>
  </>;
}

function ResumenDocumental({ registro }: { registro: RegistroDocumental }) {
  return <div className="panel">
    <div className="titulo-fila"><h3>{registro.sitio}</h3><time dateTime={registro.fecha}>{fechaDocumental(registro.fecha)}</time></div>
    <span className="estado sin-datos">{registro.tipo === 'Campo' ? 'Muestreo documentado' : registro.tipo}</span>
    <LecturasDocumentales registro={registro} />
  </div>;
}

function Historial({ cuerpoId, conCampo, registros }: { cuerpoId: string; conCampo: boolean; registros: RegistroDocumental[] }) {
  const [pagina, setPagina] = useState(1);
  const historial = useQuery({
    queryKey: ['historial', cuerpoId, pagina],
    queryFn: ({ signal }) => consultar<Pagina<Analisis>>('/cuerpos-agua/' + cuerpoId + '/analisis', { pagina }, signal),
    placeholderData: keepPreviousData, enabled: conCampo,
  });
  if (!conCampo && !registros.length) return <Mensaje>Aún no hay registros publicados.</Mensaje>;
  return <>
    {conCampo && <div className="historial">
      <h3>Muestreos de MeAugo</h3>
      {historial.isPending && <Mensaje>Cargando historial…</Mensaje>}
      {historial.isError && <Mensaje error>{historial.error.message}</Mensaje>}
      {historial.data?.datos.map(analisis => <details className="panel" key={analisis.id}>
        <summary><time dateTime={analisis.fechaMuestreo}>{fecha(analisis.fechaMuestreo)}</time> <Estado analisis={analisis} /></summary>
        <Medidas analisis={analisis} />{analisis.observaciones && <p className="prelineas">{analisis.observaciones}</p>}
        {analisis.archivos.length > 0 && <Multimedia galeria={analisis.archivos} nombre="Evidencia del muestreo" />}
      </details>)}
      {historial.data && <Paginacion datos={historial.data} cambiar={setPagina} />}
    </div>}
    {!!registros.length && <div className="historial">
      <h3>Registros documentados</h3>
      {registros.map(registro => <details className="panel registro-documental" key={registro.fecha + registro.sitio + registro.detalle}>
        <summary><time dateTime={registro.fecha}>{fechaDocumental(registro.fecha)}</time> · {registro.sitio}</summary>
        <LecturasDocumentales registro={registro} />
      </details>)}
    </div>}
  </>;
}

function Detalle() {
  const { id = '' } = useParams();
  const cuerpo = useQuery({ queryKey: ['cuerpo', id], queryFn: ({ signal }) => consultar<Cuerpo>('/cuerpos-agua/' + id, {}, signal) });
  const serie = useQuery({ queryKey: ['evolucion', id], queryFn: ({ signal }) => consultarTodas<Analisis>('/cuerpos-agua/' + id + '/analisis', {}, signal), enabled: !!cuerpo.data?.analisis.length });
  const relacionados = useQuery({ queryKey: ['relacionados', id], queryFn: ({ signal }) => consultarTodas<Articulo>('/articulos', { cuerpoId: id }, signal), enabled: !!cuerpo.data });
  const registros = (cuerpo.data?.analisisDocumentales ?? []).flatMap(documento => documento.registros ?? [])
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const reciente = registros[0];
  const referenciaCampo = registros.find(registro => registro.tipo === 'Campo');
  const referencia = referenciaCampo ?? registros.find(registro => registro.mediciones.length) ?? reciente;
  const muestreo = cuerpo.data?.analisis[0];
  const graficable = registros.some(registro => registro.mediciones.length > 0);
  return <div className="contenedor pagina">
    <Link className="enlace" to="/cuerpos-de-agua">Volver a cuerpos de agua</Link>
    {cuerpo.isPending && <Mensaje>Cargando ficha…</Mensaje>}
    {cuerpo.isError && <Mensaje error>{cuerpo.error.message}</Mensaje>}
    {cuerpo.data && <><Encabezado titulo={cuerpo.data.nombre}>
      <p className="detalle-tipo">{tipos[cuerpo.data.tipo]} · {cuerpo.data.comunidad.nombre} · {cuerpo.data.comunidad.municipio.departamento.nombre}</p>
    </Encabezado><div className="detalle-rejilla">
      <section className="panel"><h2>Información general</h2><p className="prelineas">{cuerpo.data.descripcion}</p><Estado analisis={cuerpo.data.analisis[0]} documental={!!cuerpo.data.analisisDocumentales?.length} /></section>
      <section><h2>Ubicación</h2><Suspense fallback={<Mensaje>Cargando mapa…</Mensaje>}><Mapa cuerpos={[cuerpo.data]} /></Suspense></section>
    </div>
      <section className="bloque bloque-detalle"><h2>Galería</h2><Multimedia galeria={cuerpo.data.archivos} nombre={cuerpo.data.nombre} /></section>
      {!!cuerpo.data.analisisDocumentales?.length && <section className="bloque bloque-detalle">
        <h2>Análisis documentales</h2>
        <div className="historial">{cuerpo.data.analisisDocumentales.map(documento => <article className="panel" key={documento.id}>
          <h3>{documento.titulo}</h3>
          <p className="detalle-tipo">{documento.periodo}</p>
          <p className="prelineas">{documento.resumen}</p>
          <ul className="medidas">{documento.resultados.map(resultado => <li className="resultado-documental" key={resultado}>{resultado}</li>)}</ul>
        </article>)}</div>
      </section>}
      <section className="bloque bloque-detalle"><h2>{muestreo || referenciaCampo || !referencia ? 'Último muestreo de campo' : 'Último registro documentado'}</h2>
        {muestreo ? <div className="panel"><div className="titulo-fila"><time dateTime={muestreo.fechaMuestreo}>{fecha(muestreo.fechaMuestreo)}</time>
          <Estado analisis={muestreo} /></div>
          <Medidas analisis={muestreo} />
          {muestreo.observaciones && <p className="prelineas">{muestreo.observaciones}</p>}
          {muestreo.archivos.length > 0 && <Multimedia galeria={muestreo.archivos} nombre="Última evidencia" />}
        </div> : referencia ? <div className="historial">
          <ResumenDocumental registro={referencia} />
          {reciente && reciente !== referencia && <div className="historial">
            <h3>Observación documentada más reciente</h3>
            <ResumenDocumental registro={reciente} />
          </div>}
        </div> : <Mensaje>Aún no hay observaciones publicadas para este sitio.</Mensaje>}
        <p className="aviso">{aviso}</p>
      </section>
      <section className="bloque bloque-detalle"><h2>Evolución de las mediciones</h2>
        {!muestreo && !graficable && <Mensaje>Aún no hay mediciones cuantitativas para graficar.</Mensaje>}
        {muestreo && serie.isPending && <Mensaje>Cargando mediciones…</Mensaje>}
        {serie.isError && <Mensaje error>{serie.error.message}</Mensaje>}
        {(graficable || serie.data?.length) ? <Suspense fallback={<Mensaje>Cargando gráficas…</Mensaje>}>
          <Graficos analisis={serie.data ?? []} registros={registros} />
        </Suspense> : null}
      </section>
      <section className="bloque bloque-detalle"><h2>Historial de análisis publicados</h2>
        <Historial key={id} cuerpoId={id} conCampo={!!muestreo} registros={registros} />
      </section>
      <section className="bloque bloque-detalle"><h2>Artículos relacionados</h2>
        {relacionados.isPending && <Mensaje>Cargando artículos…</Mensaje>}
        {relacionados.isError && <Mensaje error>{relacionados.error.message}</Mensaje>}
        {relacionados.data && (relacionados.data.length
          ? <div className="tarjetas">{relacionados.data.map(articulo => <TarjetaArticulo key={articulo.id} articulo={articulo} />)}</div>
          : <Mensaje>Aún no hay artículos relacionados.</Mensaje>)}
      </section>
    </>}
  </div>;
}

function Articulos() {
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState('');
  const articulos = useQuery({
    queryKey: ['articulos', pagina, buscar],
    queryFn: ({ signal }) => consultar<Pagina<Articulo>>('/articulos', { pagina, buscar }, signal), placeholderData: keepPreviousData,
  });
  return <div className="contenedor pagina"><Encabezado titulo="Artículos informativos" texto="Publicaciones sobre el monitoreo y el cuidado del agua." />
    <label className="campo-articulos">Buscar artículos<input type="search" value={buscar} maxLength={120} onChange={e => { setBuscar(e.target.value); setPagina(1); }} /></label>
    {articulos.isPending && <Mensaje>Cargando artículos…</Mensaje>}
    {articulos.isError && <Mensaje error>{articulos.error.message}</Mensaje>}
    {articulos.data && <>{articulos.data.datos.length ? <div className="tarjetas">{articulos.data.datos.map(item => <TarjetaArticulo key={item.id} articulo={item} />)}</div>
      : <Mensaje>No hay artículos disponibles para esta búsqueda.</Mensaje>}
      <Paginacion datos={articulos.data} cambiar={setPagina} /></>}
  </div>;
}

function ArticuloDetalle() {
  const { id = '' } = useParams();
  const articulo = useQuery({ queryKey: ['articulo', id], queryFn: ({ signal }) => consultar<Articulo>('/articulos/' + id, {}, signal) });
  return <article className="contenedor pagina lectura"><Link className="enlace" to="/articulos">Volver a artículos</Link>
    {articulo.isPending && <Mensaje>Cargando artículo…</Mensaje>}
    {articulo.isError && <Mensaje error>{articulo.error.message}</Mensaje>}
    {articulo.data && <><Encabezado titulo={articulo.data.titulo} texto={articulo.data.resumen}>
      <time dateTime={articulo.data.publicadoEn}>{fecha(articulo.data.publicadoEn)}</time>
    </Encabezado><p className="prelineas">{articulo.data.contenido}</p>
      {articulo.data.cuerpo && <Link className="enlace" to={'/cuerpos-de-agua/' + articulo.data.cuerpo.id}>{articulo.data.cuerpo.nombre}</Link>}
    </>}
  </article>;
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <><a className="salto" href="#contenido">Saltar al contenido</a><Navegacion />
    <main id="contenido" tabIndex={-1}><Routes>
      <Route path="/" element={<Inicio />} /><Route path="/cuerpos-de-agua" element={<Explorar key="catalogo" />} />
      <Route path="/cuerpos-de-agua/:id" element={<Detalle />} /><Route path="/mapa" element={<Explorar mapa key="mapa" />} />
      <Route path="/articulos" element={<Articulos />} /><Route path="/articulos/:id" element={<ArticuloDetalle />} />
      <Route path="*" element={<div className="contenedor pagina"><Encabezado titulo="Página no disponible" /><Link to="/">Volver al inicio</Link></div>} />
    </Routes></main><Pie /></>;
}
