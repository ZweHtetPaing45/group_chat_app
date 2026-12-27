import { describe, it, expect, vi } from 'vitest';
import { AccountAdminService } from '../src/application/account-admin.js';
import type { AccountAdministration } from '../src/domain/repositories.js';
describe('AccountAdminService',()=>{
  const input={username:'new_user',displayName:'New User',email:'new@example.com',password:'a-long-password'};
  it('rejects members before hashing or accessing accounts',async()=>{
    const create=vi.fn(),list=vi.fn(),hash=vi.fn();
    const service=new AccountAdminService({create,list} as unknown as AccountAdministration,hash);
    await expect(service.create({role:'member'},input)).rejects.toMatchObject({status:403});
    expect(()=>service.list({role:'member'})).toThrow();
    expect(hash).not.toHaveBeenCalled();expect(create).not.toHaveBeenCalled();
  });
  it('stores only the password hash for an administrator-created account',async()=>{
    const create=vi.fn().mockResolvedValue({id:'new'});
    const service=new AccountAdminService({create} as unknown as AccountAdministration,vi.fn().mockResolvedValue('hashed'));
    await service.create({role:'admin'},input);
    expect(create).toHaveBeenCalledWith({username:input.username,displayName:input.displayName,email:input.email,passwordHash:'hashed'});
  });
});
