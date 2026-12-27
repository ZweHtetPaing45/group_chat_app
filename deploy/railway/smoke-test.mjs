import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const base=process.env.SMOKE_BASE_URL?.replace(/\/$/,'');
const login=process.env.SMOKE_USERNAME;
const password=process.env.SMOKE_PASSWORD;
if (!base || !login || !password) {
  console.error('Set SMOKE_BASE_URL, SMOKE_USERNAME and SMOKE_PASSWORD.');
  process.exit(1);
}
const origin=process.env.SMOKE_ORIGIN ?? new URL(base).origin;
let cookie, socket;
async function call(path,{method='GET',body,token}={}) {
  const response=await fetch(base+path,{
    method,headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),
      ...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:cookie}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(path+' returned HTTP '+response.status);
  const next=response.headers.get('set-cookie');
  if (next) cookie=next.split(';')[0];
  return response;
}
try {
  const page=await call('/');
  if (!page.headers.get('content-type')?.includes('text/html')) throw new Error('Frontend HTML missing');
  await call('/api/health/ready');
  const session=await (await call('/api/auth/login',{method:'POST',body:{login,password}})).json();
  if (!cookie) throw new Error('Refresh cookie missing');
  const token=session.accessToken;
  await call('/api/auth/me',{token});
  await call('/api/group',{token});
  const history=await (await call('/api/messages?limit=1',{token})).json();
  socket=io(base,{auth:{token},transports:['websocket'],extraHeaders:{Origin:origin},reconnection:false,timeout:15000});
  await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);});
  if (process.env.SMOKE_SEND_MESSAGE==='true') {
    const clientId=randomUUID();
    let timer;
    const received=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Socket message timed out')),15000);
      socket.on('message:new',message=>{if(message.clientId===clientId) resolve(message);});
    });
    try {
      const sent=await (await call('/api/messages',{method:'POST',token,body:{clientId,generation:history.generation,content:'Deployment smoke test '+clientId}})).json();
      const event=await received;
      if (sent.id!==event.id) throw new Error('Message event mismatch');
      const updated=await (await call('/api/messages?limit=10',{token})).json();
      if (!updated.messages.some(m=>m.id===sent.id)) throw new Error('Persisted message missing');
    } finally { clearTimeout(timer); }
  }
  await call('/api/auth/logout',{method:'POST'});
  console.log('PASS: frontend, readiness, login, authenticated API, WebSocket, logout'+
    (process.env.SMOKE_SEND_MESSAGE==='true'?', message broadcast and persistence.':'.'));
} catch (error) {
  console.error('Smoke test failed:',error instanceof Error?error.message:'unknown error');
  process.exitCode=1;
} finally { socket?.disconnect(); }
