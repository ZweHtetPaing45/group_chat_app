import type { ChatMessage, PublicUser, Preferences, ManagedUser } from './models.js';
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
  create(input: {username:string; displayName:string; email:string; passwordHash:string}): Promise<ManagedUser>;
}
export interface Sessions {
  create(userId: string, tokenHash: string, expiresAt: Date): Promise<SessionRecord>;
  find(id: string): Promise<SessionRecord | null>;
  rotate(id: string, oldHash: string, newHash: string): Promise<boolean>;
  revoke(id: string, hash: string): Promise<boolean>;
}
export interface Messages {
  insert(senderId: string, clientId: string, content: string): Promise<{ message: ChatMessage; inserted: boolean }>;
  history(cursor: {createdAt: string; id: string} | null, limit: number): Promise<ChatMessage[]>;
  markRead(userId: string, ids: string[]): Promise<void>;
  unread(userId: string): Promise<number>;
}

