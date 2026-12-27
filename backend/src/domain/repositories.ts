import type { ChatMessage, ChatClear, PublicUser, Preferences, ManagedUser, AccountPatch } from './models.js';
export interface Account extends PublicUser { passwordHash: string; isActive: boolean }
export interface SessionRecord { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }
export interface Accounts {
  byLogin(login: string): Promise<Account | null>;
  byId(id: string): Promise<Account | null>;
  members(): Promise<PublicUser[]>;
  settings(id: string): Promise<Preferences>;
  updateSettings(id: string, patch: Partial<Preferences>): Promise<Preferences>;
}
export interface AccountAdministration {
  list(): Promise<ManagedUser[]>;
  create(actorId:string,input: {username:string; displayName:string; email:string; passwordHash:string}): Promise<ManagedUser>;
  update(actorId:string,id:string,patch:AccountPatch):Promise<ManagedUser>;
  remove(actorId:string,id:string,passwordHash:string):Promise<ManagedUser>;
  resetPassword(actorId:string,id:string,passwordHash:string):Promise<void>;
}
export interface Sessions {
  create(userId: string, tokenHash: string, expiresAt: Date, passwordHash:string): Promise<SessionRecord>;
  find(id: string): Promise<SessionRecord | null>;
  rotate(id: string, oldHash: string, newHash: string): Promise<boolean>;
  revoke(id: string, hash: string): Promise<boolean>;
}
export interface PasswordChanges {
  replace(userId:string,expectedHash:string,newHash:string):Promise<void>;
}
export interface PushDevices {
  register(userId:string,sessionId:string,tokenHash:string,tokenCipher:string,foreground:boolean):Promise<void>;
  foreground(userId:string,sessionId:string,active:boolean):Promise<void>;
  remove(userId:string,sessionId:string):Promise<void>;
}
export interface Messages {
  insert(senderId: string, clientId: string, content: string,generation:number): Promise<{ message: ChatMessage; inserted: boolean }>;
  history(cursor: {createdAt: string; id: string} | null, limit: number): Promise<{rows:ChatMessage[];generation:number}>;
  byIds(ids:string[]):Promise<ChatMessage[]>;
  markRead(userId: string, ids: string[]): Promise<void>;
  unread(userId: string): Promise<{count:number;generation:number}>;
  edit(userId:string,id:string,content:string,revision:number):Promise<{message:ChatMessage;changed:boolean}>;
  remove(userId:string,id:string,revision:number):Promise<{message:ChatMessage;changed:boolean}>;
  clear(userId:string,generation:number):Promise<ChatClear>;
}

