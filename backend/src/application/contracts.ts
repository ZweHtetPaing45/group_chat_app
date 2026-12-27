import type { PublicUser } from '../domain/models.js';
export interface TokenService {
  issue(userId: string, sessionId: string): string;
  verify(token: string): { userId: string; sessionId: string; expiresAt: number };
  secret(): string;
  hash(value: string): string;
}
export interface PasswordService { verify(password: string, hash: string): Promise<boolean>; dummyHash: string }
export function publicUser(user: PublicUser): PublicUser {
  const { id, username, displayName, email, avatar, role } = user;
  return { id, username, displayName, email, avatar, role };
}

