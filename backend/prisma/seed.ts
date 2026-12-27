import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
const account = z.object({
  username:z.string().toLowerCase().regex(/^[a-z0-9_]{3,40}$/),
  displayName:z.string().trim().min(1).max(80),
  email:z.string().trim().toLowerCase().email().max(254),
  password:z.string().min(12).refine(s=>Buffer.byteLength(s,'utf8')<=72,'Password exceeds bcrypt’s 72-byte limit.').optional(),
  avatar:z.string().url().startsWith('https://').max(500).nullable().optional(),
  isActive:z.boolean().optional()
}).strict();
const db=new PrismaClient();
class ProvisioningError extends Error {}
async function main() {
  const file=process.env.SEED_USERS_FILE;
  if(!file) throw new Error('Set SEED_USERS_FILE to a private JSON file.');
  const users=z.array(account).min(1).parse(JSON.parse(await readFile(file,'utf8')));
  const update=process.argv.includes('--update');
  for(const user of users) {
    const existing=await db.user.findUnique({where:{username:user.username}});
    if(existing && !update) throw new ProvisioningError('Account already exists: '+user.username+'. Use --update for explicit changes.');
    if(!existing && !user.password) throw new ProvisioningError('A password is required for new accounts.');
    const {password,...fields}=user;
    const passwordHash=password ? await bcrypt.hash(password,12) : undefined;
    if(existing) await db.user.update({where:{id:existing.id},data:{...fields,passwordHash}});
    else await db.user.create({data:{...fields,passwordHash:passwordHash!}});
    if(existing && (passwordHash || user.isActive===false)) {
      await db.session.updateMany({where:{userId:existing.id,revokedAt:null},data:{revokedAt:new Date()}});
    }
    console.log((existing?'Updated ':'Created ')+user.username);
  }
}
main().catch((error:unknown)=>{
  if(error instanceof ProvisioningError) console.error(error.message);
  else if(error instanceof z.ZodError) console.error('Invalid account data at:',error.issues.map(i=>i.path.join('.')).join(', '));
  else console.error('Provisioning failed. Check the input file, account uniqueness, and database connection.');
  process.exitCode=1;
})
  .finally(()=>db.$disconnect());

