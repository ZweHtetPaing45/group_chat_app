import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Avatar } from '../src/components/Avatar';
import { ChatComposer } from '../src/components/ChatComposer';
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

