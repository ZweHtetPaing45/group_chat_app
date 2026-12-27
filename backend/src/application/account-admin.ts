import { AppError, type NewAccount, type UserRole } from '../domain/models.js';
import type { AccountAdministration } from '../domain/repositories.js';
export class AccountAdminService {
  constructor(private accounts:AccountAdministration,private hash:(password:string)=>Promise<string>) {}
  private authorize(actor:{role:UserRole}) {
    if(actor.role!=='admin') throw new AppError(403,'FORBIDDEN','Administrator access is required.');
  }
  list(actor:{role:UserRole}) { this.authorize(actor);return this.accounts.list(); }
  async create(actor:{role:UserRole},input:NewAccount) {
    this.authorize(actor);
    const passwordHash=await this.hash(input.password);
    return this.accounts.create({username:input.username,displayName:input.displayName,email:input.email,passwordHash});
  }
}

