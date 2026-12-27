import { describe, it, expect, vi } from 'vitest';
import { AuthService } from '../src/application/auth.js';
import type { Accounts, Sessions } from '../src/domain/repositories.js';
import type { TokenService, PasswordService } from '../src/application/contracts.js';
const account={id:'u',username:'alex',displayName:'Alex',email:'alex@example.com',avatar:null,passwordHash:'hash',isActive:true};
const tokens:TokenService={issue:()=> 'access',verify:()=>({userId:'u',sessionId:'s',expiresAt:Date.now()+1000}),secret:()=> 'secret',hash:v=>'hash:'+v};
const passwords:PasswordService={dummyHash:'dummy',verify:vi.fn(async p=>p==='correct')};
function setup() {
  const accounts={byLogin:vi.fn(async()=>account),byId:vi.fn(async()=>account)} as unknown as Accounts;
  const sessions={create:vi.fn(async()=>({id:'s'})),find:vi.fn(async()=>({id:'s',userId:'u',tokenHash:'hash:secret',expiresAt:new Date(Date.now()+100000),revokedAt:null})),rotate:vi.fn(async()=>true),revoke:vi.fn()} as unknown as Sessions;
  return {auth:new AuthService(accounts,sessions,tokens,passwords,14),sessions,accounts};
}
describe('AuthService',()=>{
  it('rejects invalid credentials without creating a session',async()=>{
    const {auth,sessions}=setup();
    await expect(auth.login('alex','wrong')).rejects.toMatchObject({status:401});
    expect(sessions.create).not.toHaveBeenCalled();
  });
  it('issues a session without exposing password hashes',async()=>{
    const {auth}=setup();const result=await auth.login('ALEX','correct');
    expect(result.user).not.toHaveProperty('passwordHash');expect(result.refresh).toBe('s.secret');
  });
  it('rejects a concurrent refresh that loses the rotation race',async()=>{
    const {auth,sessions}=setup();vi.mocked(sessions.rotate).mockResolvedValue(false);
    await expect(auth.refresh('s.secret')).rejects.toMatchObject({status:401});
  });
  it('rejects revoked sessions',async()=>{
    const {auth,sessions}=setup();
    vi.mocked(sessions.find).mockResolvedValue({id:'s',userId:'u',tokenHash:'hash:secret',expiresAt:new Date(Date.now()+1000),revokedAt:new Date()});
    await expect(auth.authenticate('access')).rejects.toMatchObject({status:401});
  });
});

