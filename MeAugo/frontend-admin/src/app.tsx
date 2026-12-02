import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, BookOpen, CalendarDays, ChevronDown, Droplets, LayoutDashboard, ListChecks, LogOut, Map, MapPin, Menu, Users, Waves, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { AnalisisDetalle, AnalisisListado, Muestreo } from './analisis';
import { Cuerpos, Localidades, Usuarios } from './catalogos';
import { api, ErrorApi, roles, type Sesion } from './datos';
import { Inicio } from './inicio';
import { Articulos, Reportes } from './publicaciones';
import { Salidas, SalidaDetalle } from './salidas';
import { ContextoSesion, useSesion } from './sesion';
import { Encabezado, ErrorCampo, Mensaje } from './ui';

const accesoEsquema = z.object({
  email: z.email('Ingresa un correo válido.'),
  clave: z.string().min(1, 'Ingresa tu contraseña.').max(72),
});
type Acceso = z.output<typeof accesoEsquema>;
const querySesion = ['sesion'];

function Marca() {
  return <Link className="marca" to="/"><span><Droplets size={23} /></span>MeAugo</Link>;
}

function Login() {
  const cliente = useQueryClient();
  const form = useForm({ resolver: zodResolver(accesoEsquema), defaultValues: { email: '', clave: '' } });
  const ingresar = useMutation({
    mutationFn: (datos: Acceso) => api<Sesion>('/autenticacion/login', { method: 'POST', body: JSON.stringify(datos) }),
    onSuccess: (datos) => cliente.setQueryData(querySesion, datos),
  });
  const errores = form.formState.errors;
  return <main className="acceso">
    <section className="acceso-marca"><Marca /><div><Waves size={64} aria-hidden="true" /><h2>Monitoreo de<br />recursos hídricos</h2>
      <p>Panel administrativo y técnico de MeAugo.</p></div></section>
    <section className="acceso-form"><div>
      <div className="marca-movil"><Marca /></div>
      <Encabezado titulo="Iniciar sesión" texto="Ingresa con tu cuenta del equipo MeAugo." />
      <form className="formulario" noValidate onSubmit={form.handleSubmit(datos => ingresar.mutate(datos))}>
        <label>Correo electrónico<input type="email" autoComplete="username" {...form.register('email')} /><ErrorCampo mensaje={errores.email?.message} /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" {...form.register('clave')} /><ErrorCampo mensaje={errores.clave?.message} /></label>
        {ingresar.isError && <Mensaje error>{ingresar.error.message}</Mensaje>}
        <button className="boton" disabled={ingresar.isPending}>{ingresar.isPending ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
    </div></section>
  </main>;
}

const navegacionAdmin = [
  { titulo: 'Resumen', ruta: '/', icono: LayoutDashboard },
  { titulo: 'Usuarios', ruta: '/usuarios', icono: Users },
  { titulo: 'Cuerpos de agua', ruta: '/cuerpos-agua', icono: Droplets },
  { titulo: 'Salidas de campo', ruta: '/salidas', icono: CalendarDays },
  { titulo: 'Análisis', ruta: '/analisis', icono: Activity },
  { titulo: 'Artículos', ruta: '/articulos', icono: BookOpen },
  { titulo: 'Reportes por comunidad', ruta: '/reportes', icono: ListChecks },
];

const navegacionTecnico = [
  { titulo: 'Inicio', ruta: '/', icono: LayoutDashboard },
  { titulo: 'Mis salidas', ruta: '/salidas', icono: CalendarDays },
  { titulo: 'Mis análisis', ruta: '/analisis', icono: Activity },
];

function Panel() {
  const { usuario, csrfToken } = useSesion();
  const admin = usuario.rol === 'ADMINISTRATIVO';
  const cliente = useQueryClient();
  const { pathname } = useLocation();
  const [menu, mostrarMenu] = useState(false);
  const [localidades, mostrarLocalidades] = useState(pathname.startsWith('/localidades/'));
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const salir = useMutation({
    mutationFn: () => api<void>('/autenticacion/logout', { method: 'POST' }, csrfToken).catch(error => {
      if (!(error instanceof ErrorApi) || error.estado !== 401) throw error;
    }),
    onSuccess: () => {
      cliente.removeQueries({ predicate: query => query.queryKey[0] !== 'sesion' });
      cliente.setQueryData(querySesion, null);
    },
  });
  const enlaces = admin ? navegacionAdmin : navegacionTecnico;
  const activar = () => mostrarMenu(false);
  return <div className="aplicacion">
    <a href="#contenido" className="salto">Saltar al contenido</a>
    <header className="barra-movil"><Marca /><button className="boton-icono" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'}
      aria-expanded={menu} aria-controls="sidebar" onClick={() => mostrarMenu(!menu)}>{menu ? <X /> : <Menu />}</button></header>
    <aside className={'sidebar' + (menu ? ' abierto' : '')} id="sidebar">
      <div className="sidebar-marca"><Marca /><span>{roles[usuario.rol]}</span></div>
      <nav aria-label="Navegación del panel">
        {enlaces.map(({ titulo, ruta, icono: Icono }) => <NavLink key={ruta} to={ruta} end={ruta === '/'} onClick={activar}><Icono size={18} />{titulo}</NavLink>)}
        {admin && <><button type="button" aria-expanded={localidades} aria-controls="localidades" onClick={() => mostrarLocalidades(!localidades)}>
          <Map size={18} />Localidades<ChevronDown size={16} className={localidades ? 'girado' : ''} /></button>
          {localidades && <div className="subnavegacion" id="localidades">
            <NavLink to="/localidades/departamentos" onClick={activar}>Departamentos</NavLink>
            <NavLink to="/localidades/municipios" onClick={activar}>Municipios</NavLink>
            <NavLink to="/localidades/comunidades" onClick={activar}>Comunidades</NavLink>
          </div>}
        </>}
      </nav>
      <div className="cuenta"><div className="avatar">{usuario.nombre.trim().slice(0, 1).toUpperCase()}</div><div><strong>{usuario.nombre}</strong><span>{roles[usuario.rol]}</span></div></div>
      <button className="cerrar-sesion" onClick={() => salir.mutate()} disabled={salir.isPending}><LogOut size={17} />{salir.isPending ? 'Cerrando…' : 'Cerrar sesión'}</button>
      {salir.isError && <Mensaje error>{salir.error.message}</Mensaje>}
    </aside>
    <main id="contenido" className="contenido" tabIndex={-1}>
      <div className="interior">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/salidas" element={<Salidas />} /><Route path="/salidas/:id" element={<SalidaDetalle />} />
          <Route path="/analisis" element={<AnalisisListado />} /><Route path="/analisis/:id" element={<AnalisisDetalle />} />
          {!admin && <Route path="/salidas/:id/muestreo" element={<Muestreo />} />}
          {admin && <>
            <Route path="/usuarios" element={<Usuarios />} /><Route path="/cuerpos-agua" element={<Cuerpos />} />
            <Route path="/localidades/departamentos" element={<Localidades key="dep" tipo="departamentos" />} />
            <Route path="/localidades/municipios" element={<Localidades key="mun" tipo="municipios" />} />
            <Route path="/localidades/comunidades" element={<Localidades key="com" tipo="comunidades" />} />
            <Route path="/articulos" element={<Articulos />} /><Route path="/reportes" element={<Reportes />} />
          </>}
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="*" element={<><Encabezado titulo="Página no disponible" /><Link className="texto-boton" to="/"><MapPin size={16} />Ir al inicio</Link></>} />
        </Routes>
      </div>
    </main>
  </div>;
}

export default function App() {
  const sesion = useQuery({
    queryKey: querySesion,
    queryFn: async ({ signal }) => {
      try { return await api<Sesion>('/autenticacion/sesion', { signal }); }
      catch (error) { if (error instanceof ErrorApi && error.estado === 401) return null; throw error; }
    },
    retry: 0,
  });
  if (sesion.isPending) return <div className="centrado"><Marca /><Mensaje>Comprobando sesión…</Mensaje></div>;
  if (sesion.isError) return <div className="centrado"><Marca /><Mensaje error>{sesion.error.message}</Mensaje>
    <button className="boton" onClick={() => void sesion.refetch()}>Reintentar</button></div>;
  if (!sesion.data) return <Login />;
  return <ContextoSesion.Provider value={sesion.data}><Panel key={sesion.data.usuario.id} /></ContextoSesion.Provider>;
}
