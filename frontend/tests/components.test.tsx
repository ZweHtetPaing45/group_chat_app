import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Avatar } from '../src/components/Avatar';
import { ChatComposer } from '../src/components/ChatComposer';
import { MessageItem } from '../src/components/MessageItem';
import type { Message } from '../src/types';
afterEach(cleanup);
describe('Chat components',()=>{
  it('renders initials for members without an avatar',()=>{
    render(<Avatar person={{id:'1',displayName:'Alex Rivera',avatar:null}} online/>);
    expect(screen.getByLabelText('Alex Rivera').textContent).toBe('AR');
  });
  it('submits a nonempty message on Enter',()=>{
    const send=vi.fn();const typing=vi.fn();
    render(<ChatComposer group="Commons" onSend={send} onTyping={typing} disabled={false}/>);
    const input=screen.getByLabelText('Message');
    fireEvent.change(input,{target:{value:' hello '}});
    fireEvent.keyDown(input,{key:'Enter'});
    expect(send).toHaveBeenCalledWith(' hello ');
    expect((input as HTMLTextAreaElement).value).toBe('');
    expect(typing).toHaveBeenCalledWith(false);
  });
});

describe('Message controls',()=>{
  const message:Message={id:'abc',clientId:'uuid',content:'Original',createdAt:'2026-01-01T12:00:00Z',
    editedAt:null,deletedAt:null,revision:0,sender:{id:'user',username:'user',displayName:'User',avatar:null}};
  it('edits only owned messages and validates the draft',async()=>{
    const change=vi.fn().mockResolvedValue(true);
    const {rerender}=render(<MessageItem message={message} own={false} time="12:00" onChange={change}/>);
    expect(screen.queryByRole('button',{name:'Edit'})).toBeNull();
    rerender(<MessageItem message={message} own time="12:00" onChange={change}/>);
    fireEvent.click(screen.getByRole('button',{name:'Edit'}));
    fireEvent.change(screen.getByLabelText('Edit message'),{target:{value:'  '}});
    expect((screen.getByRole('button',{name:'Save'}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Edit message'),{target:{value:' Updated '}});
    fireEvent.click(screen.getByRole('button',{name:'Save'}));
    expect(change).toHaveBeenCalledWith(message,'Updated');
    await screen.findByText('Original');
  });
  it('renders deleted messages without exposing their content or actions',()=>{
    render(<MessageItem message={{...message,deletedAt:'2026-01-02T00:00:00Z'}} own time="12:00" onChange={vi.fn()}/>);
    expect(screen.getByText('This message was deleted')).toBeTruthy();
    expect(screen.queryByText('Original')).toBeNull();
    expect(screen.queryByRole('button',{name:'Delete'})).toBeNull();
  });
});

