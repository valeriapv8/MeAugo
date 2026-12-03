import { useQuery } from '@tanstack/react-query';
import { Activity, BookOpen, CalendarDays, Droplets, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { consulta, estados, fecha, type Analisis, type Indicadores, type Pagina, type Salida } from './datos';
import { TarjetaSalida } from './salidas';
import { useSesion } from './sesion';
import { Encabezado, Estado, Mensaje } from './ui';

function InicioAdmin() {
  const indicadores = useQuery({ queryKey: ['indicadores'], queryFn: ({ signal }) => consulta<Indicadores>('/indicadores', {}, signal) });
  const pendientes = useQuery({ queryKey: ['pendientes'], queryFn: ({ signal }) => consulta<Pagina<Analisis>>('/analisis', { estado: 'PENDIENTE', limite: 5 }, signal) });
  const datos = indicadores.data;
  const tarjetas = [
    { texto: 'Cuerpos de agua activos', valor: datos?.cuerpos, icono: Droplets, ruta: '/cuerpos-agua' },
    { texto: 'Salidas de campo', valor: datos?.salidas, icono: CalendarDays, ruta: '/salidas' },
    { texto: 'Técnicos activos', valor: datos?.tecnicos, icono: Users, ruta: '/usuarios' },
    { texto: 'Muestreos publicados', valor: datos ? datos.analisis.PUBLICADO ?? 0 : undefined, icono: Activity, ruta: '/analisis' },
    { texto: 'Referencias documentales', valor: datos?.documentales, icono: BookOpen, ruta: '/cuerpos-agua' },
    { texto: 'Comunidades registradas', valor: datos?.comunidades, icono: MapPin, ruta: '/localidades/comunidades' },
    { texto: 'Artículos publicados', valor: datos?.articulos, icono: BookOpen, ruta: '/articulos' },
  ];
  return <><Encabezado titulo="Resumen de monitoreo" texto="Consulta la actividad del equipo y los análisis que requieren revisión." />
    {indicadores.isError && <Mensaje error>{indicadores.error.message}</Mensaje>}
    {indicadores.isPending && <Mensaje>Cargando indicadores…</Mensaje>}
    <div className="tarjetas indicadores">{tarjetas.map(({ texto, valor, icono: Icono, ruta }) => <Link to={ruta} className="panel indicador" key={texto}>
      <span className="icono"><Icono size={21} /></span><div><strong>{valor ?? '—'}</strong><span>{texto}</span></div></Link>)}</div>
    <section className="panel detalle">
      <div className="encabezado-item"><h2>Por revisar</h2><Link className="texto-boton" to="/analisis">Ver análisis</Link></div>
      {pendientes.isPending && <Mensaje>Cargando análisis…</Mensaje>}
      {pendientes.isError && <Mensaje error>{pendientes.error.message}</Mensaje>}
      {pendientes.data && (pendientes.data.datos.length ? <div className="filas-resumen">{pendientes.data.datos.map(item => <Link to={'/analisis/' + item.id} key={item.id}>
        <div><strong>{item.cuerpo.nombre}</strong><p>{item.tecnico.nombre} · {fecha(item.fechaMuestreo)}</p></div><Estado tipo={item.estado}>{estados[item.estado]}</Estado>
      </Link>)}</div> : <Mensaje>No hay análisis pendientes de revisión.</Mensaje>)}
    </section>
  </>;
}

function InicioTecnico() {
  const { usuario } = useSesion();
  const salidas = useQuery({ queryKey: ['inicio-salidas'], queryFn: ({ signal }) => consulta<Pagina<Salida>>('/salidas', { limite: 3 }, signal) });
  const analisis = useQuery({ queryKey: ['inicio-analisis'], queryFn: ({ signal }) => consulta<Pagina<Analisis>>('/analisis', { limite: 3 }, signal) });
  return <><Encabezado titulo={'Hola, ' + usuario.nombre} texto="Revisa tus salidas de campo y el estado de tus análisis." />
    <section className="detalle"><div className="encabezado-item"><h2>Mis salidas</h2><Link className="texto-boton" to="/salidas">Ver mis salidas</Link></div>
      {salidas.isPending && <Mensaje>Cargando salidas…</Mensaje>}
      {salidas.isError && <Mensaje error>{salidas.error.message}</Mensaje>}
      {salidas.data && (salidas.data.datos.length ? <div className="tarjetas">{salidas.data.datos.map(item => <TarjetaSalida key={item.id} salida={item} />)}</div>
        : <Mensaje>Aún no tienes salidas asignadas.</Mensaje>)}
    </section>
    <section className="panel detalle"><div className="encabezado-item"><h2>Muestreos recientes</h2><Link className="texto-boton" to="/analisis">Ver historial</Link></div>
      {analisis.isPending && <Mensaje>Cargando muestreos…</Mensaje>}{analisis.isError && <Mensaje error>{analisis.error.message}</Mensaje>}
      {analisis.data && (analisis.data.datos.length ? <div className="filas-resumen">{analisis.data.datos.map(item => <Link to={'/analisis/' + item.id} key={item.id}>
        <div><strong>{item.cuerpo.nombre}</strong><p>{fecha(item.fechaMuestreo)}</p></div><Estado tipo={item.estado}>{estados[item.estado]}</Estado>
      </Link>)}</div> : <Mensaje>Aún no has registrado muestreos.</Mensaje>)}
    </section>
  </>;
}

export function Inicio() {
  return useSesion().usuario.rol === 'ADMINISTRATIVO' ? <InicioAdmin /> : <InicioTecnico />;
}
