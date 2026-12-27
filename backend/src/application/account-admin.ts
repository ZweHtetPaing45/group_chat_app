import { randomBytes } from 'node:crypto';
import { AppError, type AccountPatch, type NewAccount, type PublicUser } from '../domain/models.js';
import type { AccountAdministration } from '../domain/repositories.js';

type Actor=Pick<PublicUser,'id'|'role'>;
export class AccountAdminService {
  constructor(private accounts:AccountAdministration,private hash:(password:string)=>Promise<string>) {}
  private authorize(actor:Actor) {
    if(actor.role!=='admin') throw new AppError(403,'FORBIDDEN','Administrator access is required.');
  }
  list(actor:Actor) { this.authorize(actor);return this.accounts.list(); }
  async create(actor:Actor,input:NewAccount) {
    this.authorize(actor);
    const passwordHash=await this.hash(input.password);
    return this.accounts.create(actor.id,{username:input.username,displayName:input.displayName,email:input.email,passwordHash});
  }
  update(actor:Actor,id:string,patch:AccountPatch) {
    this.authorize(actor);
    if (actor.id===id && patch.isActive===false) throw new AppError(400,'SELF_PROTECTION','You cannot deactivate your own account.');
    return this.accounts.update(actor.id,id,patch);
  }
  async remove(actor:Actor,id:string) {
    this.authorize(actor);
    if (actor.id===id) throw new AppError(400,'SELF_PROTECTION','You cannot delete your own account.');
    return this.accounts.remove(actor.id,id,await this.hash(randomBytes(48).toString('base64url')));
  }
  async resetPassword(actor:Actor,id:string,password:string) {
    this.authorize(actor);
    await this.accounts.resetPassword(actor.id,id,await this.hash(password));
  }
}
