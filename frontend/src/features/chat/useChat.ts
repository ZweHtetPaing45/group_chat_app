import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { api, errorMessage, refreshSession } from '../../services/api';
import { createSocket, renewSocket, type ChatSocket } from '../../services/socket';
import { useSession } from '../../stores/session';
import type { ChatClear, History, Member, Message, Preferences } from '../../types';
import { notifyMessage } from '../notifications/notifications';
import { toast } from '../../components/Toast';
type Pending={clientId:string;content:string;failed:boolean};
function merge(a:Message[],b:Message[]) {
  const map=new Map(a.map(m=>[m.id,m]));
  for (const m of b) if (!map.has(m.id) || m.revision>=map.get(m.id)!.revision) map.set(m.id,m);
  return [...map.values()].sort((x,y)=>x.createdAt.localeCompare(y.createdAt)||x.id.localeCompare(y.id));
}
export function useChat(preferences:Preferences|null) {
  const session=useSession(s=>s.session);
  const userId=session?.user.id;
  const initialToken=useRef(session?.accessToken);
  const prefs=useRef(preferences); prefs.current=preferences;
  const [messages,setMessages]=useState<Message[]>([]);
  const generationRef=useRef(-1);
  const clearNotice=useRef(-1);
  const [generation,setGeneration]=useState(-1);
  const [members,setMembers]=useState<Member[]>([]);
  const [group,setGroup]=useState({name:'Commons',memberCount:0});
  const [cursor,setCursor]=useState<string|null>(null);
  const cursorRef=useRef<string|null>(null);
  const [unread,setUnread]=useState(0);
  const [connected,setConnected]=useState(false);
  const [loading,setLoading]=useState(true);
  const [olderLoading,setOlderLoading]=useState(false);
  const [error,setError]=useState('');
  const [pending,setPending]=useState<Pending[]>([]);
  const [typing,setTyping]=useState<Record<string,string>>({});
  const [atBottom,setAtBottom]=useState(true);
  const [focused,setFocused]=useState(()=>document.visibilityState==='visible' && document.hasFocus());
  const socket=useRef<ChatSocket|null>(null);
  const reading=useRef(true);
  const known=useRef(new Set<string>());
  const changes=useRef(new Map<string,Message>());
  const senders=useRef(new Map<string,Message['sender']>());
  const delivered=useRef(new Set<string>());
  const first=useRef(true);
  const loadingOlder=useRef(false);
  const readBusy=useRef(false);
  const readAgain=useRef(false);
  const readIds=useRef(new Set<string>());
  const [readVersion,setReadVersion]=useState(0);
  const syncing=useRef(false);
  const syncAgain=useRef(false);
  reading.current=atBottom && focused;
  const advance=useCallback((next:number)=>{
    if(next<=generationRef.current) return next===generationRef.current;
    generationRef.current=next;setGeneration(next);
    known.current.clear();changes.current.clear();delivered.current.clear();readIds.current.clear();
    cursorRef.current=null;first.current=true;
    setMessages([]);setPending([]);setCursor(null);setUnread(0);
    return true;
  },[]);
  const announceClear=useCallback((next:number)=>{
    if(next<=clearNotice.current)return;
    clearNotice.current=next;toast('All group messages were deleted.');
  },[]);
  const updateMessages=useCallback((rows:Message[])=>{
    rows=rows.filter(m=>advance(m.generation));
    if(!rows.length)return;
    rows=rows.map(m=>{
      const change=changes.current.get(m.id);
      const latest=change && change.revision>m.revision?change:m;
      return {...latest,sender:senders.current.get(latest.sender.id)??latest.sender};
    });
    rows.forEach(m=>{
      known.current.add(m.id);
      if(m.sender.id===userId) delivered.current.add(m.clientId);
    });
    if(rows.some(m=>m.sender.id===userId)) setPending(old=>old.filter(p=>!delivered.current.has(p.clientId)));
    setMessages(old=>merge(old,rows));
  },[userId,advance]);
  const refreshLoaded=useCallback(async()=>{
    const ids=[...known.current];
    try {
      for (let i=0;i<ids.length;i+=200) {
        const {data}=await api.post<Message[]>('/messages/resolve',{ids:ids.slice(i,i+200)});
        updateMessages(data);
      }
    } catch { /* The next reconnect will retry. */ }
  },[updateMessages]);
  const refreshUnread=useCallback(async()=>{
    try { const {data}=await api.get<{count:number;generation:number}>('/messages/unread'); if(advance(data.generation)) setUnread(data.count); } catch { /* Retry on reconnect. */ }
  },[advance]);
  const sync:()=>Promise<void>=useCallback(async()=>{
    if (syncing.current) {syncAgain.current=true;return;}
    syncing.current=true;
    try {
      let anchor=known.current.size ? new Set(known.current) : null;
      let next:string|null=null; let firstPage=true;
      do {
        const response: {data:History}=await api.get<History>('/messages',{params:next?{cursor:next}:{}});
        const data:History=response.data;
        if(data.generation>generationRef.current) anchor=null;
        if(!advance(data.generation)) {syncAgain.current=true;break;}
        const reached:boolean=!!anchor && data.messages.some(m=>anchor?.has(m.id));
        updateMessages(data.messages);
        if (firstPage && first.current) { cursorRef.current=data.nextCursor;setCursor(data.nextCursor);first.current=false; }
        next=anchor && !reached ? data.nextCursor : null;
        firstPage=false;
      } while (next);
      setError('');
      await refreshUnread();
    } catch (err) { setError(errorMessage(err,'Unable to load the conversation.')); }
    finally {
      syncing.current=false;setLoading(false);
      if(syncAgain.current){syncAgain.current=false;queueMicrotask(()=>void sync());}
    }
  },[updateMessages,refreshUnread,advance]);
  useEffect(()=>{if(generation>=0) void sync();},[generation,sync]);
  const loadMembers=useCallback(async()=>{
    try {
      const [g,m]=await Promise.all([api.get('/group'),api.get<Member[]>('/group/members')]);
      setGroup(g.data);setMembers(m.data);
    } catch (err) { setError(errorMessage(err,'Unable to load group details.')); }
  },[]);
  useEffect(()=>{
    const update=()=>setFocused(document.visibilityState==='visible' && document.hasFocus());
    window.addEventListener('focus',update); window.addEventListener('blur',update); document.addEventListener('visibilitychange',update);
    return ()=>{window.removeEventListener('focus',update);window.removeEventListener('blur',update);document.removeEventListener('visibilitychange',update);};
  },[]);
  useEffect(()=>{
    if (!userId || !initialToken.current) return;
    const s=createSocket(initialToken.current); socket.current=s;
    let alive=true; let renewing=false;
    let retryTimer:number|undefined;
    const renew=async()=>{
      if (renewing || !alive) return;
      renewing=true;
      try {
        const result=await refreshSession();
        if (!alive) return;
        s.auth={token:result.accessToken};
        if (s.connected) s.disconnect();
        s.connect();
      } catch {
        if (alive) {clearTimeout(retryTimer);retryTimer=window.setTimeout(()=>void renew(),5000);}
      }
      finally { renewing=false; }
    };
    s.on('connect',()=>{if (!alive) return;setConnected(true);void sync();void refreshLoaded();void loadMembers();});
    s.on('disconnect',reason=>{
      if (!alive) return;
      setConnected(false);setTyping({});
      if (reason==='io server disconnect') void renew();
    });
    s.on('connect_error',err=>{if (err.message==='UNAUTHORIZED') void renew();});
    s.on('message:new',m=>{
      if (!alive || !advance(m.generation) || known.current.has(m.id)) return;
      updateMessages([m]);
      if (m.sender.id!==userId) {
        if (!reading.current && prefs.current) notifyMessage(m.sender.displayName,m.content,prefs.current);
        void refreshUnread();
      }
      setTyping(old=>{const next={...old};delete next[m.sender.id];return next;});
    });
    const receiveChange=(m:Message)=>{
      if(!alive || !advance(m.generation))return;
      const previous=changes.current.get(m.id);
      if(!previous || previous.revision<m.revision) changes.current.set(m.id,m);
      if(known.current.has(m.id)) updateMessages([m]);
    };
    s.on('message:edited',receiveChange);
    s.on('message:deleted',m=>{
      receiveChange(m);
      void refreshUnread();
    });
    s.on('messages:all-deleted',result=>{
      if(!alive || result.generation<generationRef.current)return;
      advance(result.generation);announceClear(result.generation);
      void sync();void refreshUnread();
    });
    const disabled=({userId:id}:{userId:string})=>{
      if (id===userId) {useSession.getState().clear();return;}
      setMembers(old=>old.filter(m=>m.id!==id));void loadMembers();
    };
    s.on('user:deactivated',disabled);
    s.on('user:deleted',e=>{
      senders.current.set(e.userId,{id:e.userId,username:'~'+e.userId,displayName:'Deleted user',avatar:null});
      setMessages(old=>old.map(m=>m.sender.id===e.userId?{...m,sender:senders.current.get(e.userId)!}:m));
      disabled(e);
    });
    s.on('user:updated',sender=>{
      senders.current.set(sender.id,sender);
      setMessages(old=>old.map(m=>m.sender.id===sender.id?{...m,sender}:m));
    });
    s.on('presence:update',e=>setMembers(old=>old.map(m=>m.id===e.userId?{...m,online:e.online}:m)));
    s.on('members:changed',()=>void loadMembers());
    s.on('typing:update',e=>{
      if (e.userId===userId) return;
      setTyping(old=>{const next={...old};if(e.typing) next[e.userId]=e.displayName;else delete next[e.userId];return next;});
    });
    void sync();void loadMembers();s.connect();
    // Renew before the 10-minute access token expires.
    const interval=window.setInterval(()=>void renew(),8*60000);
    return ()=>{alive=false;clearInterval(interval);clearTimeout(retryTimer);s.removeAllListeners();s.disconnect();socket.current=null;};
  },[userId,sync,loadMembers,refreshUnread,updateMessages,refreshLoaded,advance,announceClear]);
  useEffect(()=>{
    if (!reading.current || !messages.length || !userId) return;
    const timer=window.setTimeout(async()=>{
      if (!reading.current) return;
      if (readBusy.current) {readAgain.current=true;return;}
      readBusy.current=true;
      try {
        // Repeated writes are idempotent. The server ignores existing receipts.
        const ids=messages.filter(m=>!m.deletedAt && m.sender.id!==userId && !readIds.current.has(m.id)).map(m=>m.id);
        for(let i=0;i<ids.length;i+=200) {
          const batch=ids.slice(i,i+200);
          await api.post('/messages/read',{messageIds:batch});
          batch.forEach(id=>readIds.current.add(id));
        }
        await refreshUnread();
      } catch { /* Retry when the connection or view changes. */ }
      finally {readBusy.current=false;if(readAgain.current){readAgain.current=false;setReadVersion(v=>v+1);}}
    },350);
    return ()=>clearTimeout(timer);
  },[messages,atBottom,focused,userId,refreshUnread,readVersion]);
  async function loadOlder() {
    if (!cursorRef.current || loadingOlder.current) return false;
    loadingOlder.current=true;setOlderLoading(true);
    try {
      const {data}=await api.get<History>('/messages',{params:{cursor:cursorRef.current}});
      if(!advance(data.generation) || !cursorRef.current) return false;
      updateMessages(data.messages);cursorRef.current=data.nextCursor;setCursor(data.nextCursor);return true;
    } catch (err) {toast(errorMessage(err,'Unable to load older messages.'),'error');return false;}
    finally {loadingOlder.current=false;setOlderLoading(false);}
  }
  async function deliver(item:Pending) {
    const sentGeneration=generationRef.current;
    if(sentGeneration<0)return;
    setPending(old=>[...old.filter(p=>p.clientId!==item.clientId),{...item,failed:false}]);
    try {
      const {data}=await api.post<Message>('/messages',{clientId:item.clientId,content:item.content,generation:sentGeneration});
      updateMessages([data]);setPending(old=>old.filter(p=>p.clientId!==item.clientId));
    } catch (err) {
      if(sentGeneration!==generationRef.current) return;
      if (axios.isAxiosError(err) && err.response?.data?.error?.code==='CHAT_CHANGED') {
        setPending(old=>old.filter(p=>p.clientId!==item.clientId));
        toast('The chat was cleared before your message could be sent.','error');void sync();return;
      }
      setPending(old=>delivered.current.has(item.clientId) ? old.filter(p=>p.clientId!==item.clientId) : old.map(p=>p.clientId===item.clientId?{...p,failed:true}:p));
    }
  }
  function send(content:string) {
    if (!content.trim() || generationRef.current<0) return;
    setAtBottom(true);
    socket.current?.emit('typing',false);
    void deliver({clientId:crypto.randomUUID(),content:content.trim(),failed:false});
  }
  async function clearMessages(expected:number) {
    try {
      const {data}=await api.delete<ChatClear>('/messages',{data:{generation:expected,confirmation:'DELETE ALL'}});
      advance(data.generation);void sync();void refreshUnread();
      announceClear(data.generation);return true;
    } catch(err) {
      toast(errorMessage(err,'Unable to delete all messages.'),'error');void sync();return false;
    }
  }
  async function changeMessage(m:Message,content:string|null) {
    try {
      const {data}=content===null
        ? await api.delete<Message>('/messages/'+m.id,{data:{revision:m.revision}})
        : await api.patch<Message>('/messages/'+m.id,{content,revision:m.revision});
      updateMessages([data]);return true;
    } catch(err) {
      toast(errorMessage(err,'Unable to update the message.'),'error');
      void refreshLoaded();return false;
    }
  }
  const sendTyping=useCallback((value:boolean)=>{if(socket.current?.connected) socket.current.emit('typing',value);},[]);
  return {messages,members,group,cursor,unread,generation,connected,loading,olderLoading,error,pending,typing,atBottom,setAtBottom,loadOlder,send,
    retry:(item:Pending)=>void deliver(item),discard:(id:string)=>setPending(old=>old.filter(p=>p.clientId!==id)),sendTyping,sync,loadMembers,changeMessage,clearMessages};
}

