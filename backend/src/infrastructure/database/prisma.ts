import { PrismaClient, Prisma } from '@prisma/client';
import type { Accounts, Sessions, Messages, AccountAdministration, PasswordChanges, PushDevices } from '../../domain/repositories.js';
import type { AccountPatch, ChatMessage, Preferences, ManagedUser } from '../../domain/models.js';
import { AppError } from '../../domain/models.js';
export const db = new PrismaClient();
const userSelect = { id:true, username:true, displayName:true, email:true, avatar:true, role:true } as const;
const senderSelect = { id:true, username:true, displayName:true, avatar:true } as const;
const includeSender = { sender: { select:senderSelect } } as const;
type Row = Prisma.MessageGetPayload<{include: typeof includeSender}>;
function message(row: Row,generation:number): ChatMessage {
  return { id:row.id, clientId:row.clientId, content:row.deletedAt?'':row.content, createdAt:row.createdAt.toISOString(),
    editedAt:row.editedAt?.toISOString()??null,deletedAt:row.deletedAt?.toISOString()??null,revision:row.revision,generation,sender:row.sender };
}
type Tx=Prisma.TransactionClient;
async function chatGeneration(tx:Tx,write=false) {
  const rows=write
    ? await tx.$queryRaw<{generation:number}[]>`SELECT generation FROM chat_state WHERE id=1 FOR UPDATE`
    : await tx.$queryRaw<{generation:number}[]>`SELECT generation FROM chat_state WHERE id=1 FOR SHARE`;
  if(!rows.length) throw new Error('Chat state is missing');
  return rows[0].generation;
}
function requireGeneration(actual:number,expected:number) {
  if(actual!==expected) throw new AppError(409,'CHAT_CHANGED','The chat history was cleared. Refresh and try again.');
}
// Serialize account changes with sends and session creation. Lock IDs in a stable order.
async function lockUsers(tx:Tx,ids:string[]) {
  const unique=[...new Set(ids)].sort();
  await tx.$queryRaw(Prisma.sql`SELECT id FROM users WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`);
}
async function activeUser(tx:Tx,id:string) {
  await lockUsers(tx,[id]);
  const user=await tx.user.findUnique({where:{id}});
  if (!user?.isActive || user.deletedAt) throw new AppError(401,'UNAUTHORIZED','Please sign in again.');
  return user;
}
async function adminTarget(tx:Tx,actorId:string,id?:string) {
  await lockUsers(tx,id?[actorId,id]:[actorId]);
  const actor=await tx.user.findUnique({where:{id:actorId}});
  if (!actor?.isActive || actor.deletedAt || actor.role!=='admin') throw new AppError(403,'FORBIDDEN','Administrator access is required.');
  if (!id) return null;
  const target=await tx.user.findUnique({where:{id}});
  if (!target || target.deletedAt) throw new AppError(404,'USER_NOT_FOUND','Account not found.');
  return target;
}
async function revokeSessions(tx:Tx,id:string) {
  await tx.session.updateMany({where:{userId:id,revokedAt:null},data:{revokedAt:new Date()}});
  await tx.pushDevice.deleteMany({where:{session:{userId:id}}});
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
const managedSelect={...userSelect,isActive:true,createdAt:true,deletedAt:true} as const;
function managed(row:Omit<ManagedUser,'createdAt'|'deletedAt'> & {createdAt:Date;deletedAt:Date|null}):ManagedUser {
  return {...row,createdAt:row.createdAt.toISOString(),deletedAt:row.deletedAt?.toISOString()??null};
}
export class PrismaAccountAdministration implements AccountAdministration {
  async list() {
    const rows=await db.user.findMany({select:managedSelect,orderBy:[{createdAt:'desc'},{id:'desc'}]});
    return rows.map(managed);
  }
  async create(actorId:string,input:{username:string;displayName:string;email:string;passwordHash:string}) {
    try {
      return await db.$transaction(async tx=>{
        await adminTarget(tx,actorId);
        return managed(await tx.user.create({data:{...input,role:'member'},select:managedSelect}));
      });
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002')
        throw new AppError(409,'ACCOUNT_EXISTS','That username or email is already in use.');
      throw error;
    }
  }
  async update(actorId:string,id:string,patch:AccountPatch) {
    try {
      return await db.$transaction(async tx=>{
        await adminTarget(tx,actorId,id);
        if (actorId===id && patch.isActive===false) throw new AppError(400,'SELF_PROTECTION','You cannot deactivate your own account.');
        if (patch.isActive!==undefined) await revokeSessions(tx,id);
        return managed(await tx.user.update({where:{id},data:patch,select:managedSelect}));
      });
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002')
        throw new AppError(409,'ACCOUNT_EXISTS','That username or email is already in use.');
      throw error;
    }
  }
  async remove(actorId:string,id:string,passwordHash:string) {
    return db.$transaction(async tx=>{
      await adminTarget(tx,actorId,id);
      if (actorId===id) throw new AppError(400,'SELF_PROTECTION','You cannot delete your own account.');
      await revokeSessions(tx,id);
      return managed(await tx.user.update({where:{id},data:{
        isActive:false,deletedAt:new Date(),username:'~'+id,email:'~'+id+'@deleted.invalid',
        displayName:'Deleted user',avatar:null,passwordHash,role:'member'
      },select:managedSelect}));
    });
  }
  async resetPassword(actorId:string,id:string,passwordHash:string) {
    await db.$transaction(async tx=>{
      await adminTarget(tx,actorId,id);
      await tx.user.update({where:{id},data:{passwordHash}});
      await revokeSessions(tx,id);
    });
  }
}
export class PrismaSessions implements Sessions {
  create(userId: string, tokenHash: string, expiresAt: Date,passwordHash:string) {
    return db.$transaction(async tx=>{
      const user=await activeUser(tx,userId);
      if (user.passwordHash!==passwordHash) throw new AppError(401,'INVALID_CREDENTIALS','Invalid username or password.');
      return tx.session.create({data:{userId,tokenHash,expiresAt}});
    });
  }
  find(id: string) { return db.session.findUnique({where:{id}}); }
  async rotate(id: string, oldHash: string, newHash: string) {
    const r = await db.session.updateMany({where:{id,tokenHash:oldHash,revokedAt:null,expiresAt:{gt:new Date()}},data:{tokenHash:newHash}});
    return r.count === 1;
  }
  async revoke(id: string, hash: string) {
    return db.$transaction(async tx=>{
      const result=await tx.session.updateMany({where:{id,tokenHash:hash,revokedAt:null},data:{revokedAt:new Date()}});
      if(result.count===1) await tx.pushDevice.deleteMany({where:{sessionId:id}});
      return result.count===1;
    });
  }
}
export class PrismaPushDevices implements PushDevices {
  private async session(tx:Tx,userId:string,sessionId:string) {
    await activeUser(tx,userId);
    const session=await tx.session.findFirst({where:{id:sessionId,userId,revokedAt:null,expiresAt:{gt:new Date()}}});
    if(!session) throw new AppError(401,'UNAUTHORIZED','Please sign in again.');
  }
  async register(userId:string,sessionId:string,tokenHash:string,tokenCipher:string,foreground:boolean) {
    await db.$transaction(async tx=>{
      await this.session(tx,userId,sessionId);
      await tx.pushDevice.deleteMany({where:{tokenHash,sessionId:{not:sessionId}}});
      const data={tokenHash,tokenCipher,foregroundUntil:foreground?new Date(Date.now()+60000):null};
      await tx.pushDevice.upsert({where:{sessionId},create:{sessionId,...data},update:data});
    });
  }
  async foreground(userId:string,sessionId:string,active:boolean) {
    await db.$transaction(async tx=>{
      await this.session(tx,userId,sessionId);
      await tx.pushDevice.updateMany({where:{sessionId},data:{foregroundUntil:active?new Date(Date.now()+60000):null}});
    });
  }
  async remove(userId:string,sessionId:string) {
    await db.pushDevice.deleteMany({where:{sessionId,session:{userId}}});
  }
}
export class PrismaPasswordChanges implements PasswordChanges {
  async replace(userId:string,expectedHash:string,newHash:string) {
    await db.$transaction(async tx=>{
      const user=await activeUser(tx,userId);
      if(user.passwordHash!==expectedHash) throw new AppError(409,'PASSWORD_CHANGED','Password changed elsewhere. Sign in again.');
      await tx.user.update({where:{id:userId},data:{passwordHash:newHash}});
      await revokeSessions(tx,userId);
    });
  }
}
export class PrismaMessages implements Messages {
  async insert(senderId: string, clientId: string, content: string,expected:number) {
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx,true);
      requireGeneration(generation,expected);
      await activeUser(tx,senderId);
      const existing=await tx.message.findUnique({where:{senderId_clientId:{senderId,clientId}},include:includeSender});
      if (existing) {
        if (existing.deletedAt || existing.content!==content) throw new AppError(409,'IDEMPOTENCY_CONFLICT','This message identifier was already used.');
        return {message:message(existing,generation),inserted:false};
      }
      const row=await tx.message.create({data:{senderId,clientId,content},include:includeSender});
      const devices=await tx.pushDevice.findMany({where:{session:{userId:{not:senderId},revokedAt:null,
        expiresAt:{gt:new Date()},user:{isActive:true}}},select:{id:true}});
      if(devices.length) await tx.pushDelivery.createMany({data:devices.map(d=>({messageId:row.id,deviceId:d.id})),skipDuplicates:true});
      return {message:message(row,generation),inserted:true};
    });
  }
  private async change(userId:string,id:string,revision:number,content:string|null) {
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx,true);
      const actor=await activeUser(tx,userId);
      const row=await tx.message.findUnique({where:{id},include:includeSender});
      if (!row) throw new AppError(404,'MESSAGE_NOT_FOUND','Message not found.');
      if (row.senderId!==userId && actor.role!=='admin') throw new AppError(403,'FORBIDDEN','You can only change your own messages.');
      if (row.deletedAt) {
        if (content===null) return {message:message(row,generation),changed:false};
        throw new AppError(409,'MESSAGE_DELETED','This message was deleted.');
      }
      if (row.revision!==revision) throw new AppError(409,'MESSAGE_CONFLICT','This message changed. Refresh and try again.');
      if (content===row.content) return {message:message(row,generation),changed:false};
      const updated=await tx.message.update({where:{id},data:{
        ...(content===null?{content:'',deletedAt:new Date()}:{content,editedAt:new Date()}),
        revision:{increment:1}
      },include:includeSender});
      return {message:message(updated,generation),changed:true};
    });
  }
  edit(userId:string,id:string,content:string,revision:number) { return this.change(userId,id,revision,content); }
  remove(userId:string,id:string,revision:number) { return this.change(userId,id,revision,null); }
  async byIds(ids:string[]) {
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx);
      const rows=await tx.message.findMany({where:{id:{in:ids}},include:includeSender});
      return rows.map(row=>message(row,generation));
    });
  }
  async history(cursor: {createdAt:string;id:string} | null, limit: number) {
    const date = cursor ? new Date(cursor.createdAt) : null;
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx);
      const rows = await tx.message.findMany({
        where:cursor && date ? {OR:[{createdAt:{lt:date}},{createdAt:date,id:{lt:cursor.id}}]} : {},
        orderBy:[{createdAt:'desc'},{id:'desc'}],take:limit,include:includeSender
      });
      return {generation,rows:rows.map(row=>message(row,generation))};
    });
  }
  async markRead(userId: string, ids: string[]) {
    await db.$transaction(async tx=>{
      await chatGeneration(tx,true);
      await activeUser(tx,userId);
      const rows=await tx.message.findMany({where:{id:{in:ids},senderId:{not:userId},deletedAt:null},select:{id:true}});
      if (rows.length) await tx.messageRead.createMany({data:rows.map(r=>({userId,messageId:r.id})),skipDuplicates:true});
    });
  }
  unread(userId: string) {
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx);
      const count=await tx.message.count({where:{senderId:{not:userId},deletedAt:null,reads:{none:{userId}}}});
      return {count,generation};
    });
  }
  clear(userId:string,expected:number) {
    return db.$transaction(async tx=>{
      const generation=await chatGeneration(tx,true);
      await activeUser(tx,userId);
      requireGeneration(generation,expected);
      await tx.messageRead.deleteMany();
      const deleted=await tx.message.deleteMany();
      await tx.chatState.update({where:{id:1},data:{generation:{increment:1}}});
      return {generation:generation+1,deletedCount:deleted.count};
    },{timeout:60000});
  }
}
