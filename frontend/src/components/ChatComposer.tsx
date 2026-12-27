import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUp, CornerDownLeft } from 'lucide-react';
export function ChatComposer({onSend,onTyping,disabled,group}:{onSend:(text:string)=>void;onTyping:(v:boolean)=>void;disabled:boolean;group:string}) {
  const [text,setText]=useState('');
  const area=useRef<HTMLTextAreaElement>(null);
  const lastTyping=useRef(0);
  const timer=useRef<number|undefined>(undefined);
  useEffect(()=>()=>{clearTimeout(timer.current);onTyping(false);},[onTyping]);
  function submit() {
    if (!text.trim() || disabled) return;
    onSend(text);setText('');onTyping(false);clearTimeout(timer.current);
    if(area.current) {area.current.style.height='auto';area.current.focus();}
  }
  function key(e:KeyboardEvent<HTMLTextAreaElement>) {
    if(e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {e.preventDefault();submit();}
  }
  return <div className="composer-wrap">
    <div className="composer">
      <textarea ref={area} aria-label="Message" placeholder={'Message '+group+'…'} rows={1} maxLength={4000} value={text} onKeyDown={key}
        onChange={e=>{
          setText(e.target.value);
          e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,150)+'px';
          if (e.target.value && Date.now()-lastTyping.current>1000) {onTyping(true);lastTyping.current=Date.now();}
          clearTimeout(timer.current);timer.current=window.setTimeout(()=>onTyping(false),1800);
        }}/>
      <button className="send-button" aria-label="Send message" disabled={!text.trim() || disabled} onClick={submit}><ArrowUp size={20} strokeWidth={2.5}/></button>
    </div>
    <div className="composer-hint"><span><CornerDownLeft size={13}/> Enter to send</span><span>Shift + Enter for a new line</span></div>
  </div>;
}

