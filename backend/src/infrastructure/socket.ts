import type { Server, Socket } from 'socket.io';
import type { AuthService } from '../application/auth.js';
export class Realtime {
  private connections = new Map<string, Set<string>>();
  constructor(private io: Server, private auth: AuthService) {}
  online(id: string) { return (this.connections.get(id)?.size ?? 0) > 0; }
  publish(message: unknown) { this.io.emit('message:new', message); }
  edited(message:unknown) { this.io.emit('message:edited',message); }
  deleted(message:unknown) { this.io.emit('message:deleted',message); }
  allDeleted(result:{generation:number;deletedCount:number}) { this.io.emit('messages:all-deleted',result); }
  membersChanged() { this.io.emit('members:changed'); }
  userChanged(user:{id:string;username:string;displayName:string;avatar:string|null}) {
    this.io.emit('user:updated',{id:user.id,username:user.username,displayName:user.displayName,avatar:user.avatar});
    this.membersChanged();
  }
  userDisabled(id:string,deleted:boolean) {
    this.io.emit(deleted?'user:deleted':'user:deactivated',{userId:id});
    this.membersChanged();
    this.disconnectUser(id);
  }
  disconnectUser(id:string) { this.io.in('user:'+id).disconnectSockets(true); }
  disconnectSession(id: string) { this.io.in('session:' + id).disconnectSockets(true); }
  start() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (typeof token !== 'string') throw new Error();
        socket.data.identity = await this.auth.authenticate(token);
        next();
      } catch { next(new Error('UNAUTHORIZED')); }
    });
    this.io.on('connection', (socket: Socket) => {
      const {user, sessionId, expiresAt} = socket.data.identity as Awaited<ReturnType<AuthService['authenticate']>>;
      const wasOnline = this.online(user.id);
      const sockets = this.connections.get(user.id) ?? new Set<string>();
      sockets.add(socket.id); this.connections.set(user.id,sockets);
      void socket.join('session:' + sessionId);
      void socket.join('user:' + user.id);
      void this.auth.authenticate(socket.handshake.auth.token as string).catch(()=>socket.disconnect(true));
      if (!wasOnline) this.io.emit('presence:update',{userId:user.id,online:true});
      const expiry = setTimeout(()=>socket.disconnect(true),Math.max(0,expiresAt-Date.now()));
      // Account changes made by the administrator invalidate existing connections.
      const revalidate = setInterval(()=>{
        void this.auth.authenticate(socket.handshake.auth.token as string).catch(()=>socket.disconnect(true));
      },30000);
      let typingTimer: ReturnType<typeof setTimeout> | undefined;
      let typing = false;
      let lastTyping = 0;
      const stopTyping = () => {
        if (typing) { typing=false; socket.broadcast.emit('typing:update',{userId:user.id,displayName:user.displayName,typing:false}); }
      };
      socket.on('typing', async (value: unknown) => {
        if (typeof value !== 'boolean') return;
        if (!value) { stopTyping(); return; }
        if (Date.now()-lastTyping < 1000) return;
        lastTyping=Date.now();
        try {
          await this.auth.authenticate(socket.handshake.auth.token as string);
          if (!socket.connected) return;
          if (!typing) { typing=true; socket.broadcast.emit('typing:update',{userId:user.id,displayName:user.displayName,typing:true}); }
          clearTimeout(typingTimer); typingTimer=setTimeout(stopTyping,3000);
        } catch { socket.disconnect(true); }
      });
      socket.on('disconnect',()=>{
        clearTimeout(expiry); clearInterval(revalidate); clearTimeout(typingTimer); stopTyping();
        sockets.delete(socket.id);
        if (!sockets.size) { this.connections.delete(user.id); this.io.emit('presence:update',{userId:user.id,online:false}); }
      });
    });
  }
}

