import { useState } from 'react';
import { useOpciones, Selector } from './ui';

export function useFiltroUbicacion() {
  const [departamentoId, setDepartamento] = useState('');
  const [municipioId, setMunicipio] = useState('');
  const [comunidadId, setComunidad] = useState('');
  return {
    departamentoId, municipioId, comunidadId,
    cambiarDepartamento(valor: string) { setDepartamento(valor); setMunicipio(''); setComunidad(''); },
    cambiarMunicipio(valor: string) { setMunicipio(valor); setComunidad(''); },
    cambiarComunidad: setComunidad,
  };
}

export function FiltrosUbicacion({ ubicacion, cambiar, nivel = 'comunidad' }: {
  ubicacion: ReturnType<typeof useFiltroUbicacion>; cambiar: () => void; nivel?: 'departamento' | 'municipio' | 'comunidad';
}) {
  const departamentos = useOpciones('/departamentos');
  const municipios = useOpciones('/municipios', { departamentoId: ubicacion.departamentoId }, !!ubicacion.departamentoId && nivel !== 'departamento');
  const comunidades = useOpciones('/comunidades', { municipioId: ubicacion.municipioId }, !!ubicacion.municipioId && nivel === 'comunidad');
  return <>
    <Selector etiqueta="Departamento" valor={ubicacion.departamentoId} actualizar={v => { ubicacion.cambiarDepartamento(v); cambiar(); }}
      opciones={departamentos.data} deshabilitado={departamentos.isPending || departamentos.isError} todos={departamentos.isError ? 'No disponible' : 'Todos'} />
    {nivel !== 'departamento' && <Selector etiqueta="Municipio" valor={ubicacion.municipioId} actualizar={v => { ubicacion.cambiarMunicipio(v); cambiar(); }}
      opciones={municipios.data} deshabilitado={!ubicacion.departamentoId || municipios.isPending || municipios.isError} todos={municipios.isError ? 'No disponible' : 'Todos'} />}
    {nivel === 'comunidad' && <Selector etiqueta="Comunidad" valor={ubicacion.comunidadId} actualizar={v => { ubicacion.cambiarComunidad(v); cambiar(); }}
      opciones={comunidades.data} deshabilitado={!ubicacion.municipioId || comunidades.isPending || comunidades.isError} todos={comunidades.isError ? 'No disponible' : 'Todas'} />}
  </>;
}
