import { divIcon } from 'leaflet';
import { useEffect, type ComponentProps } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

type Posicion = { latitud?: number; longitud?: number; actualizar: (latitud: number, longitud: number) => void };
const centro: [number, number] = [-16.7, -64.7];
const icono = divIcon({ className: 'marcador-agua', html: '<span></span>', iconSize: [24, 24], iconAnchor: [12, 12] });

function tienePosicion(lat?: number, lng?: number): [number, number] | undefined {
  if (lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
  return [lat, lng];
}

function Selector({ latitud, longitud, actualizar }: Posicion) {
  const mapa = useMap();
  useMapEvents({ click: evento => actualizar(Number(evento.latlng.lat.toFixed(6)), Number(evento.latlng.wrap().lng.toFixed(6))) });
  const posicion = tienePosicion(latitud, longitud);
  useEffect(() => {
    const coordenadas = tienePosicion(latitud, longitud);
    if (coordenadas && !mapa.getBounds().contains(coordenadas)) mapa.panTo(coordenadas);
  }, [latitud, longitud, mapa]);
  const eventos: ComponentProps<typeof Marker>['eventHandlers'] = { dragend: evento => {
    const coordenadas = evento.target.getLatLng().wrap();
    actualizar(Number(coordenadas.lat.toFixed(6)), Number(coordenadas.lng.toFixed(6)));
  } };
  return posicion ? <Marker position={posicion} icon={icono} draggable eventHandlers={eventos} alt="Ubicación seleccionada" /> : null;
}

export default function EditorMapa(props: Posicion) {
  const ubicacion = tienePosicion(props.latitud, props.longitud);
  return <MapContainer center={ubicacion ?? centro} zoom={ubicacion ? 11 : 6} className="mapa" scrollWheelZoom={false} aria-label="Selector de ubicación">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Selector {...props} />
  </MapContainer>;
}
