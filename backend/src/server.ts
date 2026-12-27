import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { config } from './shared/config.js';
import { db, PrismaAccounts, PrismaSessions, PrismaMessages, PrismaAccountAdministration, PrismaPasswordChanges, PrismaPushDevices } from './infrastructure/database/prisma.js';
import { PushDeviceService } from './application/push-devices.js';
import { pushCrypto } from './infrastructure/security/push-crypto.js';
import { PushWorker } from './infrastructure/push/worker.js';
import { JwtTokens, passwordService, hashPassword } from './infrastructure/security/tokens.js';
import { AccountAdminService } from './application/account-admin.js';
import { PasswordChangeService } from './application/password-change.js';
import { AuthService } from './application/auth.js';
import { ChatService } from './application/chat.js';
import { Realtime } from './infrastructure/socket.js';
import { createApp } from './app.js';
const accounts=new PrismaAccounts();
const passwordVerifier=await passwordService();
const auth=new AuthService(accounts,new PrismaSessions(),new JwtTokens(config.JWT_SECRET),passwordVerifier,config.REFRESH_DAYS);
const passwords=new PasswordChangeService(accounts,new PrismaPasswordChanges(),passwordVerifier,hashPassword);
const push=new PushDeviceService(new PrismaPushDevices(),pushCrypto(config.JWT_SECRET).protect);
const worker=new PushWorker(config.JWT_SECRET,config.EXPO_ACCESS_TOKEN);
const chat=new ChatService(new PrismaMessages());
const admin=new AccountAdminService(new PrismaAccountAdministration(),hashPassword);
const server=createServer((req,res)=>app(req,res));
const io=new Server(server,{cors:{origin:config.WEB_ORIGIN,credentials:true},allowRequest:(req,cb)=>{
  const origin=req.headers.origin;
  cb(null,!origin || origin === config.WEB_ORIGIN);
}});
const realtime=new Realtime(io,auth);
realtime.start();
const app: ReturnType<typeof createApp> = createApp({auth,chat,accounts,realtime,admin,passwords,push,health:()=>db.$queryRaw`SELECT 1`});
await db.$connect();
worker.start();
server.listen(config.PORT,()=>console.log('Chat server listening on port ' + config.PORT));
let closing=false;
function shutdown() {
  if (closing) return;
  closing=true;
  worker.stop();
  const timeout=setTimeout(()=>process.exit(1),10000); timeout.unref();
  io.close(()=>{void db.$disconnect().finally(()=>process.exit(0));});
}
process.on('SIGTERM',shutdown); process.on('SIGINT',shutdown);

