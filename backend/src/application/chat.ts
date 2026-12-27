import { AppError } from '../domain/models.js';
import type { Messages } from '../domain/repositories.js';
export class ChatService {
  constructor(private messages: Messages) {}
  async send(userId: string, clientId: string, content: string,generation:number) {
    const clean = content.trim();
    if (!clean || clean.length > 4000) throw new AppError(400, 'INVALID_MESSAGE', 'Message must contain 1–4000 characters.');
    return this.messages.insert(userId, clientId, clean,generation);
  }
  edit(userId:string,id:string,content:string,revision:number) {
    const clean=content.trim();
    if (!clean || clean.length>4000) throw new AppError(400,'INVALID_MESSAGE','Message must contain 1–4000 characters.');
    return this.messages.edit(userId,id,clean,revision);
  }
  remove(userId:string,id:string,revision:number) { return this.messages.remove(userId,id,revision); }
  clear(userId:string,generation:number) { return this.messages.clear(userId,generation); }
  resolve(ids:string[]) { return this.messages.byIds(ids); }
  async history(cursor: {createdAt: string; id: string} | null, limit: number) {
    const {rows,generation} = await this.messages.history(cursor, limit + 1);
    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit);
    const last = messages.at(-1);
    return { messages,generation, nextCursor: hasMore && last ? Buffer.from(JSON.stringify({createdAt:last.createdAt,id:last.id})).toString('base64url') : null };
  }
  markRead(userId: string, ids: string[]) { return this.messages.markRead(userId, ids); }
  unread(userId: string) { return this.messages.unread(userId); }
}

