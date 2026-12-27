import { PrismaClient, Prisma } from '@prisma/client';
import type { Accounts, Sessions, Messages, AccountAdministration } from '../../domain/repositories.js';
import type { ChatMessage, Preferences, ManagedUser } from '../../domain/models.js';
import { AppError } from '../../domain/models.js';
export const db = new PrismaClient();
const userSelect = { id:true, username:true, displayName:true, email:true, avatar:true, role:true } as const;
const senderSelect = { id:true, username:true, displayName:true, avatar:true } as const;
const includeSender = { sender: { select:senderSelect } } as const;
type Row = Prisma.MessageGetPayload<{include: typeof includeSender}>;
function message(row: Row): ChatMessage {
  return { id:row.id, clientId:row.clientId, content:row.content, createdAt:row.createdAt.toISOString(), sender:row.sender };
}
const settingsSelect = { soundEnabled:true, desktopEnabled:true, theme:true } as const;
function preferences(row: {soundEnabled:boolean;desktopEnabled:boolean;theme:string}): Preferences {
  return { ...row, theme: row.theme === 'dark' || row.theme === 'light' ? row.theme : 'system' };
}
export class PrismaAccounts implements Accounts {
  byLogin(login: string) { return db.user.findFirst({where:{OR:[{username:login},{email:login}]}}); }
  byId(id: string) { return db.user.findUnique({where:{id}}); }
  members() { return db.user.findMany({where:{isActive:true},select:userSelect,orderBy:{displayName:'asc'}}); }
  async settings(id: string) { return preferences(await db.user.findUniqueOrThrow({where:{id},select:settingsSelect})); }
  async updateSettings(id: string, patch: Partial<Preferences>) {
    return preferences(await db.user.update({where:{id},data:patch,select:settingsSelect}));
  }
}
const managedSelect={...userSelect,isActive:true,createdAt:true} as const;
function managed(row:Omit<ManagedUser,'createdAt'> & {createdAt:Date}):ManagedUser {
  return {...row,createdAt:row.createdAt.toISOString()};
}
export class PrismaAccountAdministration implements AccountAdministration {
  async list() {
    const rows=await db.user.findMany({select:managedSelect,orderBy:[{createdAt:'desc'},{id:'desc'}]});
    return rows.map(managed);
  }
  async create(input:{username:string;displayName:string;email:string;passwordHash:string}) {
    try {
      return managed(await db.user.create({data:{...input,role:'member'},select:managedSelect}));
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002')
        throw new AppError(409,'ACCOUNT_EXISTS','That username or email is already in use.');
      throw error;
    }
  }
}
export class PrismaSessions implements Sessions {
  create(userId: string, tokenHash: string, expiresAt: Date) { return db.session.create({data:{userId,tokenHash,expiresAt}}); }
  find(id: string) { return db.session.findUnique({where:{id}}); }
  async rotate(id: string, oldHash: string, newHash: string) {
    const r = await db.session.updateMany({where:{id,tokenHash:oldHash,revokedAt:null,expiresAt:{gt:new Date()}},data:{tokenHash:newHash}});
    return r.count === 1;
  }
  async revoke(id: string, hash: string) {
    const result=await db.session.updateMany({where:{id,tokenHash:hash,revokedAt:null},data:{revokedAt:new Date()}});
    return result.count === 1;
  }
}
export class PrismaMessages implements Messages {
  async insert(senderId: string, clientId: string, content: string) {
    try {
      const row = await db.message.create({data:{senderId,clientId,content},include:includeSender});
      return {message:message(row),inserted:true};
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const row = await db.message.findUniqueOrThrow({where:{senderId_clientId:{senderId,clientId}},include:includeSender});
      if (row.content !== content) throw new AppError(409,'IDEMPOTENCY_CONFLICT','This message identifier was already used.');
      return {message:message(row),inserted:false};
    }
  }
  async history(cursor: {createdAt:string;id:string} | null, limit: number) {
    const date = cursor ? new Date(cursor.createdAt) : null;
    const rows = await db.message.findMany({
      where:cursor && date ? {OR:[{createdAt:{lt:date}},{createdAt:date,id:{lt:cursor.id}}]} : {},
      orderBy:[{createdAt:'desc'},{id:'desc'}],take:limit,include:includeSender
    });
    return rows.map(message);
  }
  async markRead(userId: string, ids: string[]) {
    const rows = await db.message.findMany({where:{id:{in:ids},senderId:{not:userId}},select:{id:true}});
    if (rows.length) await db.messageRead.createMany({data:rows.map(r=>({userId,messageId:r.id})),skipDuplicates:true});
  }
  unread(userId: string) { return db.message.count({where:{senderId:{not:userId},reads:{none:{userId}}}}); }
}

