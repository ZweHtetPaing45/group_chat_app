import { io, type Socket } from 'socket.io-client';
import { refreshSession } from './api';
import type { Message, ChatClear } from '../types';
export interface ServerEvents {
  'message:new': (message:Message)=>void;
  'message:edited': (message:Message)=>void;
  'message:deleted': (message:Message)=>void;
  'messages:all-deleted': (result:ChatClear)=>void;
  'user:deleted': (event:{userId:string})=>void;
  'user:deactivated': (event:{userId:string})=>void;
  'user:updated': (event:Message['sender'])=>void;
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

