import { z } from 'zod';

export const config = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  JWT_SECRET: z.string().min(32),
  CSRF_SECRET: z.string().min(32),
  FILES_INTERNAL_SECRET: z.string().min(32),
  COOKIE_SECURE: z.enum(['true', 'false']).default('true').transform(v => v === 'true'),
  TRUST_PROXY: z.enum(['true', 'false']).default('false').transform(v => v === 'true'),
  ALLOWED_ORIGINS: z.string().default('https://meaugo.test,https://admin.meaugo.test,https://api.meaugo.test,https://media.meaugo.test')
    .transform(value => value.split(',').map(v => v.trim()).filter(Boolean))
    .pipe(z.array(z.url()).min(1)),
  FILES_URL: z.url().default('http://archivos:3001'),
  UPLOAD_MAX_BYTES: z.coerce.number().int().min(1).max(80 * 1024 * 1024).default(50 * 1024 * 1024),
  ORPHAN_GRACE_HOURS: z.coerce.number().int().positive().default(24),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV === 'production' && !value.COOKIE_SECURE) {
    ctx.addIssue({ code: 'custom', path: ['COOKIE_SECURE'], message: 'HTTPS requerido en producción' });
  }
  if (new Set([value.JWT_SECRET, value.CSRF_SECRET, value.FILES_INTERNAL_SECRET]).size !== 3) {
    ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Use secretos distintos para cada propósito' });
  }
}).parse(process.env);
