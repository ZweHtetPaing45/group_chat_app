import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
loadEnv({path:fileURLToPath(new URL('../../.env',import.meta.url))});
const schema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  SERVE_FRONTEND: z.enum(['true','false']).default('false').transform(value=>value==='true'),
  DATABASE_URL: z.string().refine(value=>{
    try { const url=new URL(value); return url.protocol==='mysql:' && !!url.hostname && url.pathname.length>1; }
    catch { return false; }
  },'Provide a MySQL connection URL with a database name.'),
  JWT_SECRET: z.string().min(32),
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  REFRESH_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  GROUP_NAME: z.string().min(1).max(80).default('Commons'),
});
const result=schema.safeParse(process.env);
if (!result.success) {
  const names=[...new Set(result.error.issues.map(issue=>issue.path.join('.')))];
  console.error('Backend configuration is missing or invalid: '+names.join(', ')+'.');
  console.error('For local development, run npm run setup from the project root or configure backend/.env using backend/.env.example.');
  process.exit(1);
}
export const config = result.data;
export const production = config.NODE_ENV === 'production';
if (production && !config.WEB_ORIGIN.startsWith('https://')) throw new Error('Production WEB_ORIGIN must use HTTPS.');
if (new URL(config.WEB_ORIGIN).origin!==config.WEB_ORIGIN) throw new Error('WEB_ORIGIN must be an origin without a path or trailing slash.');

