import { describe, it, expect, vi } from 'vitest';
import { ChatService } from '../src/application/chat.js';
import type { Messages } from '../src/domain/repositories.js';
describe('ChatService',()=>{
  it('rejects blank and oversized messages before persistence',async()=>{
    const insert=vi.fn();
    const service=new ChatService({insert} as unknown as Messages);
    await expect(service.send('user','id','  ',0)).rejects.toMatchObject({status:400});
    await expect(service.send('user','id','x'.repeat(4001),0)).rejects.toMatchObject({status:400});
    expect(insert).not.toHaveBeenCalled();
  });
  it('trims content and preserves the idempotency key',async()=>{
    const insert=vi.fn().mockResolvedValue({inserted:true,message:{id:'m'}});
    await new ChatService({insert} as unknown as Messages).send('user','client',' hello ',3);
    expect(insert).toHaveBeenCalledWith('user','client','hello',3);
  });
  it('returns a cursor for the last included row',async()=>{
    const rows=[{id:'c',createdAt:'2026-01-01T00:00:00.000Z'},{id:'b',createdAt:'2026-01-01T00:00:00.000Z'},{id:'a',createdAt:'2025-01-01T00:00:00.000Z'}];
    const service=new ChatService({history:vi.fn().mockResolvedValue({rows,generation:2})} as unknown as Messages);
    const page=await service.history(null,2);
    expect(page.messages).toHaveLength(2);
    expect(page.generation).toBe(2);
    expect(JSON.parse(Buffer.from(page.nextCursor!,'base64url').toString())).toEqual(rows[1]);
  });
});

