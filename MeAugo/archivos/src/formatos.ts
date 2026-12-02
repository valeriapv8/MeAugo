import { fileTypeFromFile } from 'file-type';

export const formatos = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'] as const;

export async function validarFirma(ruta: string, declarado: string) {
  if (!formatos.some(formato => formato === declarado)) return false;
  try {
    const real = await fileTypeFromFile(ruta);
    return real?.mime === declarado;
  } catch (error) {
    if (error instanceof Error && error.name === 'EndOfStreamError') return false;
    throw error;
  }
}
