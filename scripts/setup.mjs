import { randomBytes } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const target=fileURLToPath(new URL('../backend/.env',import.meta.url));
try {
  await access(target);
  console.error('backend/.env already exists. Edit it directly or move it before running setup.');
  process.exit(1);
} catch (error) {
  if (error.code!=='ENOENT') throw error;
}
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error('Run setup in an interactive terminal, or copy backend/.env.example to backend/.env and edit it.');
  process.exit(1);
}
let muted=false;
const output=new Writable({write(chunk,_encoding,callback){
  if (!muted) process.stdout.write(chunk);
  callback();
}});
const rl=createInterface({input:process.stdin,output,terminal:true});
async function ask(label,fallback='') {
  const answer=await rl.question(label+(fallback?' ['+fallback+']':'')+': ');
  return answer.trim() || fallback;
}
async function secret(label) {
  process.stdout.write(label+': ');
  muted=true;
  try { return await rl.question(''); }
  finally { muted=false;process.stdout.write('\n'); }
}
try {
  console.log('Configure the existing MySQL database for Commons.');
  const host=await ask('MySQL host','127.0.0.1');
  const port=await ask('MySQL port','3306');
  const database=await ask('Database name','commons');
  const username=await ask('MySQL username');
  const password=await secret('MySQL password (hidden)');
  if (!/^[a-zA-Z0-9.-]+$/.test(host) || !/^\d+$/.test(port) || +port<1 || +port>65535 || !database || !username || !password) {
    throw new Error('Provide a valid host, port, database, username and password.');
  }
  const url='mysql://'+encodeURIComponent(username)+':'+encodeURIComponent(password)+'@'+host+':'+port+'/'+encodeURIComponent(database);
  const contents=[
    'NODE_ENV=development','PORT=3000','DATABASE_URL="'+url+'"',
    'JWT_SECRET='+randomBytes(48).toString('hex'),
    'WEB_ORIGIN=http://localhost:5173','REFRESH_DAYS=14','GROUP_NAME=Commons',''
  ].join('\n');
  await writeFile(target,contents,{flag:'wx',mode:0o600});
  console.log('Created backend/.env with a random JWT secret.');
  console.log('Next run npm run generate -w backend and npm run migrate -w backend.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Setup failed.');
  process.exitCode=1;
} finally {
  rl.close();
}
