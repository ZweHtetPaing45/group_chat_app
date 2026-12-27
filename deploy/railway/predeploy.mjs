import { spawnSync } from 'node:child_process';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const migration=spawnSync(process.execPath,[
  '/opt/migrations/node_modules/prisma/build/index.js','migrate','deploy',
  '--schema','/app/backend/prisma/schema.prisma'
],{stdio:'inherit',env:process.env});
if (migration.error || migration.status!==0) {
  console.error('Database migration failed.');
  process.exit(1);
}

// Optional one-time provisioning. Remove these variables after the first deploy.
const username=process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
const email=process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password=process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (username || email || password) {
  if (!username || !/^[a-z0-9_]{3,40}$/.test(username) ||
      !email || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password || password.length<12 || Buffer.byteLength(password)>72) {
    console.error('Invalid bootstrap administrator configuration.');
    process.exit(1);
  }
  const db=new PrismaClient();
  try {
    const matches=await db.user.findMany({where:{OR:[{username},{email}]}});
    if (matches.length) {
      if (matches.length!==1 || matches[0].username!==username || matches[0].email!==email ||
          matches[0].role!=='admin' || !matches[0].isActive) {
        throw new Error('Account conflict');
      }
      console.log('Bootstrap administrator already exists.');
    } else {
      await db.user.create({data:{username,email,displayName:username,role:'admin',passwordHash:await bcrypt.hash(password,12)}});
      console.log('Bootstrap administrator created.');
    }
  } catch {
    console.error('Administrator provisioning failed. Check configuration and account uniqueness.');
    process.exitCode=1;
  } finally {
    await db.$disconnect();
  }
}
