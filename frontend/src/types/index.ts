export interface User { id:string; username:string; displayName:string; email:string; avatar:string|null; role:'member'|'admin' }
export interface ManagedUser extends User { isActive:boolean; createdAt:string; deletedAt:string|null }
export interface Member extends Pick<User,'id'|'username'|'displayName'|'avatar'> { online:boolean }
export interface Message { id:string; clientId:string; content:string; createdAt:string; editedAt:string|null; deletedAt:string|null; revision:number; generation:number; sender:Pick<User,'id'|'username'|'displayName'|'avatar'> }
export interface ChatClear { generation:number; deletedCount:number }
export interface Preferences { soundEnabled:boolean; desktopEnabled:boolean; theme:'system'|'light'|'dark' }
export interface History { messages:Message[]; nextCursor:string|null; generation:number }
export interface Session { user:User; accessToken:string }

