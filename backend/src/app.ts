import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { parse } from 'cookie';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { AuthService } from './application/auth.js';
import type { ChatService } from './application/chat.js';
import type { AccountAdminService } from './application/account-admin.js';
import type { PasswordChangeService } from './application/password-change.js';
import type { PushDeviceService } from './application/push-devices.js';
import type { Accounts } from './domain/repositories.js';
import type { Realtime } from './infrastructure/socket.js';
import { AppError } from './domain/models.js';
import { errorHandler } from './presentation/errors.js';
import { loginSchema, sendSchema, readSchema, settingsSchema, historySchema, cursorSchema, createAccountSchema,
  idSchema,editMessageSchema,messageRevisionSchema,updateAccountSchema,resetPasswordSchema,resolveMessagesSchema,clearMessagesSchema,changePasswordSchema,mobileRefreshSchema,pushDeviceSchema,pushForegroundSchema } from './presentation/validation.js';
import { config, production } from './shared/config.js';
export interface Dependencies {
  auth: AuthService; chat: ChatService; accounts: Accounts; realtime: Realtime; admin:AccountAdminService; passwords:PasswordChangeService; push:PushDeviceService; health: () => Promise<unknown>;
}
export function createApp({auth,chat,accounts,realtime,admin,passwords,push,health}: Dependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy',config.TRUST_PROXY_HOPS);
  app.use(helmet({contentSecurityPolicy:{directives:{
    connectSrc:["'self'",config.WEB_ORIGIN.replace(/^http/,'ws')],
    imgSrc:["'self'",'data:','https:'],
    styleSrc:["'self'","'unsafe-inline'"],
  }}}));
  app.use(cors({origin:config.WEB_ORIGIN,credentials:true}));
  app.use(express.json({limit:'20kb'}));
  app.use('/api',rateLimit({windowMs:60000,limit:300,standardHeaders:'draft-8',legacyHeaders:false}));
  // Cookie-bearing requests and login must come from the configured browser origin.
  app.use('/api', (req,res,next) => {
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && (req.headers.cookie || req.path.startsWith('/auth/'))) {
      if (req.get('origin') !== config.WEB_ORIGIN) { res.status(403).json({error:{code:'ORIGIN_DENIED',message:'Origin not allowed.'}}); return; }
    }
    next();
  });
  const protectedRoute: RequestHandler = async (req,res,next) => {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw new AppError(401,'UNAUTHORIZED','Please sign in again.');
    res.locals.identity = await auth.authenticate(token);
    next();
  };
  const cookieOptions = {httpOnly:true,secure:production,sameSite:'strict' as const,path:'/api/auth'};
  const readCookie = (header?: string) => header ? parse(header).refresh ?? '' : '';
  const setSession = (res: express.Response, result: Awaited<ReturnType<AuthService['login']>>) => {
    res.cookie('refresh',result.refresh,{...cookieOptions,expires:result.expiresAt});
    res.json({user:result.user,accessToken:result.accessToken});
  };
  app.get('/api/health/live',(_req,res)=>{res.json({status:'ok'});});
  const readiness:RequestHandler=async (_req,res)=>{
    try { await health(); }
    catch { throw new AppError(503,'DATABASE_UNAVAILABLE','Database is unavailable.'); }
    res.json({status:'ok'});
  };
  app.get(['/api/health','/api/health/ready'],readiness);
  const authLimit = rateLimit({windowMs:15*60000,limit:30,standardHeaders:'draft-8',legacyHeaders:false});
  // Native clients store rotating refresh secrets in the OS keychain. Browsers use HttpOnly cookies.
  app.use('/api/mobile/auth',(req,res,next)=>{
    if(req.get('origin') || req.headers.cookie || req.get('x-client-platform')!=='mobile') {
      res.status(403).json({error:{code:'CLIENT_DENIED',message:'Native client required.'}});return;
    }
    next();
  });
  app.post('/api/mobile/auth/login',authLimit,async (req,res)=>{
    const {login,password}=loginSchema.parse(req.body);
    const result=await auth.login(login,password);
    res.set('Cache-Control','no-store').json({user:result.user,accessToken:result.accessToken,refresh:result.refresh});
  });
  app.post('/api/mobile/auth/refresh',authLimit,async (req,res)=>{
    const {refresh}=mobileRefreshSchema.parse(req.body);
    const result=await auth.refresh(refresh);
    res.set('Cache-Control','no-store').json({user:result.user,accessToken:result.accessToken,refresh:result.refresh});
  });
  app.post('/api/mobile/auth/logout',authLimit,async (req,res)=>{
    const {refresh}=mobileRefreshSchema.parse(req.body);
    const id=await auth.logout(refresh);if(id) realtime.disconnectSession(id);
    res.status(204).end();
  });
  app.post('/api/auth/login',authLimit,async (req,res)=>{
    const input=loginSchema.parse(req.body);
    setSession(res,await auth.login(input.login,input.password));
  });
  app.post('/api/auth/refresh',authLimit,async (req,res)=>{
    setSession(res,await auth.refresh(readCookie(req.headers.cookie)));
  });
  app.post('/api/auth/logout',async (req,res)=>{
    const id=await auth.logout(readCookie(req.headers.cookie));
    if (id) realtime.disconnectSession(id);
    res.clearCookie('refresh',cookieOptions).status(204).end();
  });
  app.get('/api/auth/me',protectedRoute,(_req,res)=>{res.json(res.locals.identity.user);});
  app.post('/api/mobile/device',protectedRoute,async (req,res)=>{
    const {token,foreground}=pushDeviceSchema.parse(req.body), {user,sessionId}=res.locals.identity;
    await push.register(user.id,sessionId,token,foreground);res.status(204).end();
  });
  app.patch('/api/mobile/device/foreground',protectedRoute,async (req,res)=>{
    const {active}=pushForegroundSchema.parse(req.body), {user,sessionId}=res.locals.identity;
    await push.foreground(user.id,sessionId,active);res.status(204).end();
  });
  app.delete('/api/mobile/device',protectedRoute,async (_req,res)=>{
    const {user,sessionId}=res.locals.identity;
    await push.remove(user.id,sessionId);res.status(204).end();
  });
  app.post('/api/account/password',protectedRoute,rateLimit({windowMs:15*60000,limit:10,
    keyGenerator:(_req,res)=>res.locals.identity.user.id,standardHeaders:'draft-8',legacyHeaders:false}),async (req,res)=>{
    const {currentPassword,newPassword,confirmation}=changePasswordSchema.parse(req.body);
    const id=res.locals.identity.user.id;
    await passwords.change(id,currentPassword,newPassword,confirmation);
    realtime.disconnectUser(id);
    res.clearCookie('refresh',cookieOptions).status(204).end();
  });
  app.get('/api/admin/users',protectedRoute,async (_req,res)=>{
    res.json(await admin.list(res.locals.identity.user));
  });
  app.post('/api/admin/users',protectedRoute,rateLimit({windowMs:15*60000,limit:30,standardHeaders:'draft-8',legacyHeaders:false}),async (req,res)=>{
    const user=await admin.create(res.locals.identity.user,createAccountSchema.parse(req.body));
    realtime.membersChanged();
    res.status(201).json(user);
  });
  const adminLimit=rateLimit({windowMs:15*60000,limit:100,standardHeaders:'draft-8',legacyHeaders:false});
  app.patch('/api/admin/users/:id',protectedRoute,adminLimit,async (req,res)=>{
    const id=idSchema.parse(req.params.id), patch=updateAccountSchema.parse(req.body);
    const user=await admin.update(res.locals.identity.user,id,patch);
    if (patch.isActive===false) realtime.userDisabled(id,false);
    else { if (patch.isActive!==undefined) realtime.disconnectUser(id); realtime.userChanged(user); }
    res.json(user);
  });
  app.delete('/api/admin/users/:id',protectedRoute,adminLimit,async (req,res)=>{
    const id=idSchema.parse(req.params.id);
    const user=await admin.remove(res.locals.identity.user,id);
    realtime.userDisabled(id,true);
    res.json(user);
  });
  app.post('/api/admin/users/:id/password',protectedRoute,adminLimit,async (req,res)=>{
    const id=idSchema.parse(req.params.id), {password}=resetPasswordSchema.parse(req.body);
    await admin.resetPassword(res.locals.identity.user,id,password);
    realtime.disconnectUser(id);
    res.status(204).end();
  });
  app.get('/api/group',protectedRoute,async (_req,res)=>{
    const members=await accounts.members();
    res.json({name:config.GROUP_NAME,memberCount:members.length});
  });
  app.get('/api/group/members',protectedRoute,async (_req,res)=>{
    const members=await accounts.members();
    res.json(members.map(({id,username,displayName,avatar})=>({id,username,displayName,avatar,online:realtime.online(id)})));
  });
  app.get('/api/messages/unread',protectedRoute,async (_req,res)=>{res.json(await chat.unread(res.locals.identity.user.id));});
  app.post('/api/messages/read',protectedRoute,async (req,res)=>{
    const {messageIds}=readSchema.parse(req.body);
    await chat.markRead(res.locals.identity.user.id,messageIds); res.status(204).end();
  });
  app.get('/api/messages',protectedRoute,async (req,res)=>{
    const {cursor,limit}=historySchema.parse(req.query);
    let decoded=null;
    if (cursor) {
      try { decoded=cursorSchema.parse(JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'))); }
      catch { throw new AppError(400,'INVALID_CURSOR','Invalid history cursor.'); }
    }
    res.json(await chat.history(decoded,limit));
  });
  app.post('/api/messages',protectedRoute,async (req,res)=>{
    const {clientId,content,generation}=sendSchema.parse(req.body);
    const result=await chat.send(res.locals.identity.user.id,clientId,content,generation);
    if (result.inserted) realtime.publish(result.message);
    res.status(result.inserted?201:200).json(result.message);
  });
  app.post('/api/messages/resolve',protectedRoute,async (req,res)=>{
    const {ids}=resolveMessagesSchema.parse(req.body);
    res.json(await chat.resolve(ids));
  });
  app.delete('/api/messages',protectedRoute,rateLimit({windowMs:15*60000,limit:10,keyGenerator:(_req,res)=>res.locals.identity.user.id,standardHeaders:'draft-8',legacyHeaders:false}),async (req,res)=>{
    const {generation}=clearMessagesSchema.parse(req.body);
    const result=await chat.clear(res.locals.identity.user.id,generation);
    realtime.allDeleted(result);
    res.json(result);
  });
  app.patch('/api/messages/:id',protectedRoute,async (req,res)=>{
    const id=idSchema.parse(req.params.id), {content,revision}=editMessageSchema.parse(req.body);
    const result=await chat.edit(res.locals.identity.user.id,id,content,revision);
    if (result.changed) realtime.edited(result.message);
    res.json(result.message);
  });
  app.delete('/api/messages/:id',protectedRoute,async (req,res)=>{
    const id=idSchema.parse(req.params.id), {revision}=messageRevisionSchema.parse(req.body);
    const result=await chat.remove(res.locals.identity.user.id,id,revision);
    if (result.changed) realtime.deleted(result.message);
    res.json(result.message);
  });
  app.get('/api/settings',protectedRoute,async (_req,res)=>{res.json(await accounts.settings(res.locals.identity.user.id));});
  app.patch('/api/settings',protectedRoute,async (req,res)=>{
    res.json(await accounts.updateSettings(res.locals.identity.user.id,settingsSchema.parse(req.body)));
  });
  if (config.SERVE_FRONTEND) {
    const directory=fileURLToPath(new URL('../../frontend/dist/',import.meta.url));
    const index=join(directory,'index.html');
    if (!existsSync(index)) throw new Error('Frontend build is missing. Build the frontend before starting the server.');
    app.use(express.static(directory,{index:false}));
    app.use((req,res,next)=>{
      if (req.method==='GET' && req.path!=='/api' && !req.path.startsWith('/api/') && req.accepts('html')) {
        res.sendFile(index); return;
      }
      next();
    });
  }
  app.use((_req,res)=>{res.status(404).json({error:{code:'NOT_FOUND',message:'Not found.'}});});
  app.use(errorHandler);
  return app;
}

