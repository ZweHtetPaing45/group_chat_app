import { AppError } from '../domain/models.js';
import type { Accounts, PasswordChanges } from '../domain/repositories.js';
import type { PasswordService } from './contracts.js';
export class PasswordChangeService {
  constructor(private accounts:Accounts,private changes:PasswordChanges,private passwords:PasswordService,private hash:(password:string)=>Promise<string>) {}
  async change(userId:string,current:string,next:string,confirmation:string) {
    if(next!==confirmation || next.length<12 || Buffer.byteLength(next,'utf8')>72 || current===next)
      throw new AppError(400,'INVALID_PASSWORD','Use a different password of at least 12 characters and at most 72 UTF-8 bytes. Confirmation must match.');
    const user=await this.accounts.byId(userId);
    if(!user?.isActive) throw new AppError(401,'UNAUTHORIZED','Please sign in again.');
    if(!await this.passwords.verify(current,user.passwordHash)) throw new AppError(400,'CURRENT_PASSWORD','Current password is incorrect.');
    await this.changes.replace(userId,user.passwordHash,await this.hash(next));
  }
}
