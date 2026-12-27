import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { config } from './shared/config.js';
import { db, PrismaAccounts, PrismaSessions, PrismaMessages, PrismaAccountAdministration } from './infrastructure/database/prisma.js';
import { JwtTokens, passwordService, hashPassword } from './infrastructure/security/tokens.js';
import { AccountAdminService } from './application/account-admin.js';
import { AuthService } from './application/auth.js';
import { ChatService } from './application/chat.js';
import { Realtime } from './infrastructure/socket.js';
import { createApp } from './app.js';
const accounts=new PrismaAccounts();
const auth=new AuthService(accounts,new PrismaSessions(),new JwtTokens(config.JWT_SECRET),await passwordService(),config.REFRESH_DAYS);
const chat=new ChatService(new PrismaMessages());
const admin=new AccountAdminService(new PrismaAccountAdministration(),hashPassword);
const server=createServer((req,res)=>app(req,res));
const io=new Server(server,{cors:{origin:config.WEB_ORIGIN,credentials:true},allowRequest:(req,cb)=>{
  const origin=req.headers.origin;
  cb(null,origin === config.WEB_ORIGIN || (!origin && req.headers['sec-fetch-site'] === 'same-origin'));
}});
const realtime=new Realtime(io,auth);
realtime.start();
const app: ReturnType<typeof createApp> = createApp({auth,chat,accounts,realtime,admin,health:()=>db.$queryRaw`SELECT 1`});
await db.$connect();
server.listen(config.PORT,()=>console.log('Chat server listening on port ' + config.PORT));
let closing=false;
function shutdown() {
  if (closing) return;
  closing=true;
  const timeout=setTimeout(()=>process.exit(1),10000); timeout.unref();
  io.close(()=>{void db.$disconnect().finally(()=>process.exit(0));});
}
process.on('SIGTERM',shutdown); process.on('SIGINT',shutdown);

