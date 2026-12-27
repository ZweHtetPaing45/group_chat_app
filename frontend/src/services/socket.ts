import { io, type Socket } from 'socket.io-client';
import { refreshSession } from './api';
import type { Message } from '../types';
export interface ServerEvents {
  'message:new': (message:Message)=>void;
  'presence:update': (event:{userId:string;online:boolean})=>void;
  'typing:update': (event:{userId:string;displayName:string;typing:boolean})=>void;
  'members:changed': ()=>void;
}
export interface ClientEvents { typing:(value:boolean)=>void }
export type ChatSocket=Socket<ServerEvents,ClientEvents>;
export function createSocket(token:string):ChatSocket {
  return io({autoConnect:false,auth:{token},reconnection:true,reconnectionDelay:1000,reconnectionDelayMax:10000});
}
export async function renewSocket(socket:ChatSocket) {
  const session=await refreshSession();
  socket.auth={token:session.accessToken};
  if (!socket.connected) socket.connect();
}

