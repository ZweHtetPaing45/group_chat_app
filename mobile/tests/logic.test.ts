import { describe, it, expect } from 'vitest';
import { utf8Bytes, validPassword } from '../src/utils/password';
import { mergeMessages } from '../src/utils/messages';
import type { Message } from '../src/types';

describe('mobile validation',()=>{
  it('counts UTF-8 bytes and validates password confirmation',()=>{
    expect(utf8Bytes('aé🙂')).toBe(7);
    expect(validPassword('old','a sufficiently long password','a sufficiently long password')).toBe(true);
    expect(validPassword('old','short','short')).toBe(false);
    expect(validPassword('old','🙂'.repeat(20),'🙂'.repeat(20))).toBe(false);
    expect(validPassword('old','a sufficiently long password','mismatch')).toBe(false);
  });
  it('deduplicates messages and never restores an older revision',()=>{
    const base:Message={id:'one',clientId:'c',content:'original',createdAt:'2026-01-01T00:00:00Z',
      editedAt:null,deletedAt:null,revision:0,generation:0,sender:{id:'u',username:'u',displayName:'User',avatar:null}};
    const deleted={...base,content:'',deletedAt:'2026-01-01T01:00:00Z',revision:2};
    expect(mergeMessages([deleted],[base,deleted])).toEqual([deleted]);
  });
});
