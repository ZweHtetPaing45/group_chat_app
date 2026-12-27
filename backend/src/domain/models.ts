export type UserRole = 'member' | 'admin';
export interface PublicUser { id: string; username: string; displayName: string; email: string; avatar: string | null; role: UserRole }
export interface ManagedUser extends PublicUser { isActive: boolean; createdAt: string }
export interface NewAccount { username: string; displayName: string; email: string; password: string }
export interface ChatMessage { id: string; clientId: string; content: string; createdAt: string; sender: Pick<PublicUser, 'id' | 'username' | 'displayName' | 'avatar'> }
export interface Preferences { soundEnabled: boolean; desktopEnabled: boolean; theme: 'system' | 'light' | 'dark' }
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

