export interface User {
  id: string; username: string; displayName: string; email: string; avatar: string | null; role: 'member' | 'admin';
}
export type Sender = Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
export interface Message {
  id: string; clientId: string; content: string; createdAt: string; editedAt: string | null;
  deletedAt: string | null; revision: number; generation: number; sender: Sender;
}
export interface Member extends Sender { online: boolean }
export interface History { messages: Message[]; generation: number; nextCursor: string | null }
export interface Session { user: User; accessToken: string; refresh: string }
export interface Preferences { soundEnabled: boolean; desktopEnabled: boolean; theme: 'system' | 'light' | 'dark' }
