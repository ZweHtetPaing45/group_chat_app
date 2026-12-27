export interface User { id:string; username:string; displayName:string; email:string; avatar:string|null; role:'member'|'admin' }
export interface ManagedUser extends User { isActive:boolean; createdAt:string }
export interface Member extends Pick<User,'id'|'username'|'displayName'|'avatar'> { online:boolean }
export interface Message { id:string; clientId:string; content:string; createdAt:string; sender:Pick<User,'id'|'username'|'displayName'|'avatar'> }
export interface Preferences { soundEnabled:boolean; desktopEnabled:boolean; theme:'system'|'light'|'dark' }
export interface History { messages:Message[]; nextCursor:string|null }
export interface Session { user:User; accessToken:string }

