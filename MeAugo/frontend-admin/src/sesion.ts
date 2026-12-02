import { createContext, useContext } from 'react';
import type { Sesion } from './datos';

export const ContextoSesion = createContext<Sesion | null>(null);

export function useSesion() {
  const sesion = useContext(ContextoSesion);
  if (!sesion) throw new Error('El panel requiere una sesión.');
  return sesion;
}
