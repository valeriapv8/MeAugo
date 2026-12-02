import { divIcon, latLngBounds } from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import type { Cuerpo } from './datos';
import { tipos } from './datos';
import 'leaflet/dist/leaflet.css';

const centroBolivia: [number, number] = [-16.7, -64.7];
const marcador = divIcon({ className: 'marcador-agua', html: '<span></span>', iconSize: [24, 24], iconAnchor: [12, 12] });

function Ajuste({ cuerpos }: { cuerpos: Cuerpo[] }) {
  const mapa = useMap();
  useEffect(() => {
    if (cuerpos.length === 1) mapa.setView([cuerpos[0].latitud, cuerpos[0].longitud], 11);
    else if (cuerpos.length) mapa.fitBounds(latLngBounds(cuerpos.map(cuerpo => [cuerpo.latitud, cuerpo.longitud])), { padding: [35, 35], maxZoom: 12 });
    else mapa.setView(centroBolivia, 6);
  }, [cuerpos, mapa]);
  return null;
}

export default function Mapa({ cuerpos }: { cuerpos: Cuerpo[] }) {
  return <MapContainer center={centroBolivia} zoom={6} className="mapa" scrollWheelZoom={false} aria-label="Mapa de cuerpos de agua">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Ajuste cuerpos={cuerpos} />
    {cuerpos.map(cuerpo => <Marker key={cuerpo.id} icon={marcador} position={[cuerpo.latitud, cuerpo.longitud]} title={cuerpo.nombre} alt={cuerpo.nombre}>
      <Popup><strong>{cuerpo.nombre}</strong><br />{tipos[cuerpo.tipo]} · {cuerpo.comunidad.nombre}
        <br /><Link to={'/cuerpos-de-agua/' + cuerpo.id}>Ver ficha</Link></Popup>
    </Marker>)}
  </MapContainer>;
}
