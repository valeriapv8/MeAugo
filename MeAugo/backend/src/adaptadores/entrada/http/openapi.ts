import { z } from 'zod';

export type RutaApi = {
  metodo: 'get' | 'post' | 'patch' | 'delete';
  ruta: string;
  grupo: string;
  resumen: string;
  privada?: boolean;
  entrada?: z.ZodType;
  consulta?: z.ZodObject;
  estado?: number;
};

export function openApi(rutas: RutaApi[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const ruta of rutas) {
    const path = '/api/v1' + ruta.ruta.replace(/:([a-zA-Z]+)/g, '{$1}');
    const necesitaCsrf = ruta.privada && ruta.metodo !== 'get';
    const consulta = ruta.consulta ? z.toJSONSchema(ruta.consulta, { io: 'input', unrepresentable: 'any' }) : undefined;
    const propiedades = Object.entries(consulta?.properties ?? {});
    const parametros: object[] = propiedades.map(([name, schema]) => ({ name, in: 'query', required: (consulta?.required as string[] | undefined)?.includes(name) ?? false, schema }));
    for (const match of path.matchAll(/\{([a-zA-Z]+)\}/g)) {
      parametros.push({ name: match[1], in: 'path', required: true, schema: { type: 'string', format: 'uuid' } });
    }
    if (necesitaCsrf) parametros.push({ name: 'X-CSRF-Token', in: 'header', required: true, schema: { type: 'string' } });
    paths[path] ??= {};
    paths[path][ruta.metodo] = {
      tags: [ruta.grupo],
      summary: ruta.resumen,
      parameters: parametros,
      ...(ruta.privada ? { security: [{ sesion: [] }] } : {}),
      ...(ruta.entrada ? { requestBody: { required: true, content: { 'application/json': {
        schema: z.toJSONSchema(ruta.entrada, { io: 'input', unrepresentable: 'any' }),
      } } } } : {}),
      responses: {
        [ruta.estado ?? 200]: { description: ruta.estado === 204 ? 'Operación completada' : 'Respuesta JSON satisfactoria' },
        '400': { $ref: '#/components/responses/Error' },
        ...(ruta.privada ? { '401': { $ref: '#/components/responses/Error' }, '403': { $ref: '#/components/responses/Error' } } : {}),
        '404': { $ref: '#/components/responses/Error' },
        '409': { $ref: '#/components/responses/Error' },
        '429': { $ref: '#/components/responses/Error' },
        ...(ruta.ruta === '/salud' ? { '503': { $ref: '#/components/responses/Error' } } : {}),
      },
    };
  }
  paths['/media'] = { post: {
    tags: ['Archivos'], summary: 'Subir una imagen o video autorizado', security: [{ sesion: [] }],
    parameters: [
      { name: 'destino', in: 'query', required: true, schema: { type: 'string', enum: ['GALERIA', 'MUESTREO'] } },
      { name: 'X-CSRF-Token', in: 'header', required: true, schema: { type: 'string' } },
    ],
    requestBody: { required: true, content: { 'multipart/form-data': { schema: {
      type: 'object', required: ['archivo'], properties: { archivo: { type: 'string', format: 'binary' } },
    } } } },
    responses: { '201': { description: 'Identificador y metadatos del archivo' }, '413': { $ref: '#/components/responses/Error' }, '415': { $ref: '#/components/responses/Error' } },
  } };
  paths['/media/{id}'] = { get: {
    tags: ['Archivos'], summary: 'Descargar archivo público o autorizado', security: [{}, { sesion: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
    responses: { '200': { description: 'Contenido multimedia' }, '206': { description: 'Rango solicitado' }, '404': { $ref: '#/components/responses/Error' } },
  } };
  return {
    openapi: '3.1.0', info: { title: 'MeAugo API', version: '1.0.0' }, servers: [{ url: '/' }], paths,
    components: {
      securitySchemes: { sesion: { type: 'apiKey', in: 'cookie', name: 'meaugo_sesion' } },
      responses: { Error: { description: 'Error de solicitud', content: {
        'application/json': { schema: { type: 'object', required: ['error'], properties: {
          error: { type: 'object', required: ['codigo', 'mensaje'], properties: {
            codigo: { type: 'string' }, mensaje: { type: 'string' },
            campos: { type: 'array', items: { type: 'object', properties: { campo: { type: 'string' }, mensaje: { type: 'string' } } } },
          } },
        } } },
      } } },
    },
  };
}
