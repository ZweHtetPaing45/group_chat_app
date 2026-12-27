import { describe, it, expect, vi } from 'vitest';
import { AccountAdminService } from '../src/application/account-admin.js';
import type { AccountAdministration } from '../src/domain/repositories.js';
describe('AccountAdminService',()=>{
  const input={username:'new_user',displayName:'New User',email:'new@example.com',password:'a-long-password'};
  it('rejects members before hashing or accessing accounts',async()=>{
    const create=vi.fn(),list=vi.fn(),hash=vi.fn();
    const service=new AccountAdminService({create,list} as unknown as AccountAdministration,hash);
    await expect(service.create({id:'member',role:'member'},input)).rejects.toMatchObject({status:403});
    expect(()=>service.list({id:'member',role:'member'})).toThrow();
    expect(hash).not.toHaveBeenCalled();expect(create).not.toHaveBeenCalled();
  });
  it('stores only the password hash for an administrator-created account',async()=>{
    const create=vi.fn().mockResolvedValue({id:'new'});
    const service=new AccountAdminService({create} as unknown as AccountAdministration,vi.fn().mockResolvedValue('hashed'));
    await service.create({id:'admin',role:'admin'},input);
    expect(create).toHaveBeenCalledWith('admin',{username:input.username,displayName:input.displayName,email:input.email,passwordHash:'hashed'});
  });
  it('prevents self-deletion and self-deactivation',async()=>{
    const remove=vi.fn(),update=vi.fn();
    const service=new AccountAdminService({remove,update} as unknown as AccountAdministration,vi.fn());
    await expect(service.remove({id:'admin',role:'admin'},'admin')).rejects.toMatchObject({code:'SELF_PROTECTION'});
    expect(()=>service.update({id:'admin',role:'admin'},'admin',{isActive:false})).toThrow();
    expect(remove).not.toHaveBeenCalled();expect(update).not.toHaveBeenCalled();
  });
});
