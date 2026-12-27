import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { io, type Socket } from 'socket.io-client';
import { api, API_ORIGIN, errorText, refreshSession, sessionNow } from '../../services/api';
import type { History, Member, Message } from '../../types';
import { pushForeground } from '../notifications/push';
import { mergeMessages } from '../../utils/messages';

export function useChat(focused: boolean, onIncoming: () => void) {
  const [messages, setMessages] = useState<Message[]>([]), [members, setMembers] = useState<Member[]>([]);
  const [generation, setGeneration] = useState(-1), gen = useRef(-1);
  const [cursor, setCursor] = useState<string | null>(null), [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false), [active, setActive] = useState(AppState.currentState === 'active');
  const [unread, setUnread] = useState(0), [typing, setTyping] = useState<Record<string,string>>({});
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const socket = useRef<Socket | null>(null), known = useRef(new Set<string>());
  const changes = useRef(new Map<string, Message>()), focusedRef = useRef(false), incoming = useRef(onIncoming);
  const pendingSend = useRef<{content:string;generation:number;clientId:string}|null>(null);
  const userId = sessionNow()?.user.id;
  focusedRef.current = focused && active; incoming.current = onIncoming;
  const advance = useCallback((n: number) => {
    if (n < gen.current) return false;
    if (n > gen.current) {
      gen.current = n; setGeneration(n); setMessages([]); setCursor(null); setUnread(0);
      known.current.clear(); changes.current.clear(); pendingSend.current=null;
    }
    return true;
  }, []);
  const apply = useCallback((rows: Message[]) => {
    const valid = rows.filter(m => advance(m.generation)).map(m => {
      const change = changes.current.get(m.id);
      return change && change.revision > m.revision ? change : m;
    });
    valid.forEach(m => known.current.add(m.id));
    if (valid.length) setMessages(old => mergeMessages(old, valid));
  }, [advance]);
  const refreshUnread = useCallback(async () => {
    try {
      const { data } = await api.get<{count:number;generation:number}>('/messages/unread');
      if (advance(data.generation)) setUnread(data.count);
    } catch { /* Retry on reconnect. */ }
  }, [advance]);
  const loadMembers = useCallback(async () => {
    try { setMembers((await api.get<Member[]>('/group/members')).data); }
    catch { /* Retry on reconnect. */ }
  }, []);
  const refreshLoaded = useCallback(async () => {
    const ids=[...known.current];
    try {
      for(let i=0;i<ids.length;i+=200) {
        const {data}=await api.post<Message[]>('/messages/resolve',{ids:ids.slice(i,i+200)});
        apply(data);
      }
    } catch { /* Retry on reconnect. */ }
  },[apply]);
  const sync = useCallback(async () => {
    try {
      const anchors = new Set(known.current);
      let next: string | null = null, first = true, reached = false;
      do {
        const data: History = (await api.get<History>('/messages', { params: next ? { cursor: next } : {} })).data;
        if (!advance(data.generation)) return;
        if (first) setCursor(data.nextCursor);
        reached = data.messages.some(m => anchors.has(m.id));
        apply(data.messages);
        next = data.nextCursor; first = false;
      } while (anchors.size && !reached && next);
      setError(''); await refreshUnread();
    } catch (err) { setError(errorText(err, 'Unable to load messages.')); }
    finally { setLoading(false); }
  }, [advance, apply, refreshUnread]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let alive = true, renewing = false;
    const s = io(API_ORIGIN, { auth: { token: sessionNow()?.accessToken }, autoConnect: false, transports: ['websocket'] });
    socket.current = s;
    async function renew() {
      if (renewing || !alive) return;
      renewing = true;
      try {
        const session = await refreshSession();
        if (!alive) return;
        s.auth = { token: session.accessToken }; s.disconnect(); s.connect();
      } catch { /* The next network change or renewal retries. */ }
      finally { renewing = false; }
    }
    s.on('connect', () => { if (!alive) return; setConnected(true); void sync(); void refreshLoaded(); void loadMembers(); });
    s.on('disconnect', reason => {
      if (!alive) return; setConnected(false); setTyping({});
      if (reason === 'io server disconnect') void renew();
    });
    s.on('connect_error', err => { if (err.message === 'UNAUTHORIZED') void renew(); });
    s.on('message:new', (m: Message) => {
      if (!alive || !advance(m.generation) || known.current.has(m.id)) return;
      apply([m]);
      if (m.sender.id !== userId) { if (focusedRef.current) incoming.current(); void refreshUnread(); }
    });
    const change = (m: Message) => {
      if (!alive || !advance(m.generation)) return;
      const old = changes.current.get(m.id);
      if (!old || old.revision < m.revision) changes.current.set(m.id, m);
      if (known.current.has(m.id)) apply([m]);
    };
    s.on('message:edited', change);
    s.on('message:deleted', (m: Message) => { change(m); void refreshUnread(); });
    s.on('messages:all-deleted', (r: {generation:number}) => { if (advance(r.generation)) { void sync(); void refreshUnread(); } });
    s.on('presence:update', (e: {userId:string;online:boolean}) => setMembers(old => old.map(m => m.id === e.userId ? {...m,online:e.online} : m)));
    s.on('members:changed', () => void loadMembers());
    s.on('user:updated', (sender: Message['sender']) => setMessages(old => old.map(m => m.sender.id === sender.id ? {...m,sender} : m)));
    s.on('user:deleted', (e: {userId:string}) => setMessages(old => old.map(m => m.sender.id === e.userId
      ? {...m,sender:{...m.sender,displayName:'Deleted user',avatar:null}} : m)));
    s.on('typing:update', (e: {userId:string;displayName:string;typing:boolean}) => {
      if (e.userId === userId) return;
      setTyping(old => { const next = {...old}; if (e.typing) next[e.userId] = e.displayName; else delete next[e.userId]; return next; });
    });
    s.connect();
    const timer = setInterval(() => void renew(), 8 * 60 * 1000);
    return () => { alive = false; clearInterval(timer); s.removeAllListeners(); s.disconnect(); socket.current = null; };
  }, [userId, advance, apply, sync, loadMembers, refreshUnread, refreshLoaded]);
  useEffect(() => {
    const beat = () => void pushForeground(focused && active).catch(() => {});
    beat();
    const timer = setInterval(beat, 30000);
    return () => { clearInterval(timer); };
  }, [focused, active]);
  useEffect(() => {
    if (!focused || !active || !messages.length) return;
    const ids = messages.filter(m => !m.deletedAt && m.sender.id !== userId).map(m => m.id);
    const timer = setTimeout(() => {
      for (let i=0;i<ids.length;i+=200) void api.post('/messages/read',{messageIds:ids.slice(i,i+200)})
        .then(() => void refreshUnread()).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [messages, focused, active, userId, refreshUnread]);
  async function loadOlder() {
    if (!cursor || busy) return;
    setBusy(true);
    try {
      const { data } = await api.get<History>('/messages', { params: {cursor} });
      if (advance(data.generation)) { apply(data.messages); setCursor(data.nextCursor); }
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  async function send(content: string) {
    const expected = gen.current;
    if (expected < 0 || !content.trim()) return false;
    const clean=content.trim();
    if(!pendingSend.current || pendingSend.current.content!==clean || pendingSend.current.generation!==expected)
      pendingSend.current={clientId:randomUUID(),content:clean,generation:expected};
    const {clientId}=pendingSend.current;
    try {
      const { data } = await api.post<Message>('/messages', {clientId,content:content.trim(),generation:expected});
      apply([data]); if(pendingSend.current?.clientId===clientId)pendingSend.current=null;
      socket.current?.emit('typing',false); return true;
    } catch (err) {
      setError(errorText(err)); void sync(); return false;
    }
  }
  async function change(m: Message, content: string | null) {
    try {
      const response = content === null
        ? await api.delete<Message>('/messages/' + m.id, {data:{revision:m.revision}})
        : await api.patch<Message>('/messages/' + m.id,{content,revision:m.revision});
      apply([response.data]); return true;
    } catch (err) { setError(errorText(err)); void sync(); return false; }
  }
  async function clear() {
    try {
      const { data } = await api.delete<{generation:number}>('/messages',{data:{generation:gen.current,confirmation:'DELETE ALL'}});
      advance(data.generation); return true;
    } catch (err) { setError(errorText(err)); void sync(); return false; }
  }
  return { messages, members, generation, cursor, loading, connected, unread, typing, error, busy,
    setError, loadOlder, send, change, clear, sync, sendTyping: (value:boolean) => socket.current?.emit('typing',value) };
}
