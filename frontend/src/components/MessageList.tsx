import { useLayoutEffect, useRef } from 'react';
import { ArrowDown, MessageCircle, RefreshCw, Trash2 } from 'lucide-react';
import type { Message } from '../types';
import { Avatar } from './Avatar';
import { MessageItem } from './MessageItem';
type Pending={clientId:string;content:string;failed:boolean};
function day(value:string) {
  const d=new Date(value), today=new Date(), yesterday=new Date();yesterday.setDate(today.getDate()-1);
  if(d.toDateString()===today.toDateString()) return 'Today';
  if(d.toDateString()===yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'});
}
const time=(value:string)=>new Date(value).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
export function MessageList({messages,userId,canModerate,pending,loading,error,cursor,olderLoading,atBottom,setAtBottom,loadOlder,retry,discard,sync,group,onChange}:{
  messages:Message[];userId:string;pending:Pending[];loading:boolean;error:string;cursor:string|null;olderLoading:boolean;
  atBottom:boolean;setAtBottom:(v:boolean)=>void;loadOlder:()=>Promise<boolean>;retry:(p:Pending)=>void;discard:(id:string)=>void;sync:()=>Promise<void>;group:string;
  onChange:(message:Message,content:string|null)=>Promise<boolean>;
  canModerate:boolean;
}) {
  const scroller=useRef<HTMLDivElement>(null);
  const preserve=useRef<{height:number;top:number}|null>(null);
  const previousLast=useRef('');
  const last=messages.at(-1)?.id ?? '';
  useLayoutEffect(()=>{
    const el=scroller.current;if(!el)return;
    if(preserve.current) {
      const p=preserve.current;el.scrollTop=p.top+el.scrollHeight-p.height;preserve.current=null;
    } else if (atBottom && (last!==previousLast.current || pending.length)) el.scrollTop=el.scrollHeight;
    previousLast.current=last;
  },[messages,pending,atBottom,last]);
  async function older() {
    const el=scroller.current;if(!el)return;
    preserve.current={height:el.scrollHeight,top:el.scrollTop};
    if(!await loadOlder()) preserve.current=null;
  }
  return <div className="message-area"><div className="message-scroll" ref={scroller} onScroll={e=>{
    const el=e.currentTarget;setAtBottom(el.scrollHeight-el.scrollTop-el.clientHeight<90);
  }}>
    <div className="message-content">
      {cursor && <div className="older-wrap"><button className="secondary-button" onClick={()=>void older()} disabled={olderLoading}>{olderLoading?'Loading…':'Load older messages'}</button></div>}
      {loading ? <div className="skeleton-list" aria-label="Loading conversation">{[0,1,2].map(i=><div className="skeleton-row" key={i}><span/><div><i/><i/></div></div>)}</div> :
        error && !messages.length ? <div className="empty-state"><RefreshCw size={28}/><h2>Conversation unavailable</h2><p>{error}</p><button className="secondary-button" onClick={()=>void sync()}>Try again</button></div> :
        !messages.length && !pending.length ? <div className="empty-state"><div className="empty-icon"><MessageCircle size={26}/></div><h2>Start the conversation</h2><p>Be the first to send a message to {group}.</p></div> : null}
      {messages.map((m,i)=>{
        const own=m.sender.id===userId;
        const date=day(m.createdAt);
        const showDay=i===0 || day(messages[i-1].createdAt)!==date;
        return <div key={m.id}>{showDay && <div className="date-divider"><span/>{date}<span/></div>}
          <div className={'message-row '+(own?'own':'')}>
            {!own && <Avatar person={m.sender}/>}
            <MessageItem message={m} own={own} canModerate={canModerate} time={time(m.createdAt)} onChange={onChange}/>
          </div>
        </div>;
      })}
      {pending.map(p=><div className="message-row own" key={p.clientId}><div className="message-body"><div className="message-meta"><strong>You</strong><span>{p.failed?'Failed to send':'Sending…'}</span></div>
        <div className="bubble pending">{p.content}</div>{p.failed && <div className="retry-actions">
          <button onClick={()=>retry(p)}><RefreshCw size={13}/> Retry</button><button onClick={()=>discard(p.clientId)}><Trash2 size={13}/> Dismiss</button>
        </div>}</div></div>)}
    </div>
  </div>
  {!atBottom && <button className="jump-latest" onClick={()=>{const el=scroller.current;if(el){el.scrollTop=el.scrollHeight;setAtBottom(true);}}}><ArrowDown size={15}/> Jump to latest</button>}
  </div>;
}

