import { useEffect, useState } from 'react';
import { ChevronRight, LogOut, Menu, MessageCircle, MessagesSquare, PanelRight, Settings2, ShieldCheck, Trash2, Users, UserCog } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';
import { ClearChatDialog } from '../components/ClearChatDialog';
import { ChatComposer } from '../components/ChatComposer';
import { MessageList } from '../components/MessageList';
import { toast } from '../components/Toast';
import { SettingsModal } from '../features/settings/SettingsModal';
import { ChangePasswordModal } from '../features/settings/ChangePasswordModal';
import { useChat } from '../features/chat/useChat';
import { api, errorMessage, logout } from '../services/api';
import { useSession } from '../stores/session';
import type { Member, Preferences } from '../types';

function MemberList({members}:{members:Member[]}) {
  const online=members.filter(m=>m.online), offline=members.filter(m=>!m.online);
  return <div className="member-list">
    {([['Online',online],['Offline',offline]] as const).map(([label,people])=><section key={label}>
      <div className="section-label">{label} <span>{people.length}</span></div>
      {people.map(m=><div className="member" key={m.id}><Avatar person={m} online={m.online}/>
        <div><strong>{m.displayName}</strong><span>{m.online?'Online':'Offline'}</span></div></div>)}
      {!people.length && <p className="member-empty">No {label.toLowerCase()} members</p>}
    </section>)}
  </div>;
}
export function ChatPage() {
  const session=useSession(s=>s.session)!;
  const [preferences,setPreferences]=useState<Preferences|null>(null);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [passwordOpen,setPasswordOpen]=useState(false);
  const [drawer,setDrawer]=useState<'workspace'|'members'|null>(null);
  const [panel,setPanel]=useState(true);
  const [signingOut,setSigningOut]=useState(false);
  const [clearGeneration,setClearGeneration]=useState<number|null>(null);
  const chat=useChat(preferences);
  useEffect(()=>{
    let active=true;
    api.get<Preferences>('/settings').then(({data})=>{if(active)setPreferences(data);}).catch(err=>toast(errorMessage(err,'Unable to load preferences.'),'error'));
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>document.documentElement.classList.toggle('dark',preferences?.theme==='dark' || ((!preferences || preferences.theme==='system') && media.matches));
    apply();media.addEventListener('change',apply);return ()=>media.removeEventListener('change',apply);
  },[preferences?.theme]);
  useEffect(()=>{
    document.title=chat.unread?'('+chat.unread+') '+chat.group.name:'Commons';
    return ()=>{document.title='Commons';};
  },[chat.unread,chat.group.name]);
  async function signOut() {
    setSigningOut(true);
    try {await logout();}
    catch(err) {toast(errorMessage(err,'Could not sign out. Check your connection and try again.'),'error');}
    finally {setSigningOut(false);}
  }
  function openSettings() {
    setDrawer(null);
    if (preferences) setSettingsOpen(true);
    else void api.get<Preferences>('/settings').then(({data})=>{setPreferences(data);setSettingsOpen(true);}).catch(err=>toast(errorMessage(err),'error'));
  }
  const latest=chat.messages.at(-1);
  const workspace=<>
    <div className="sidebar-brand"><Brand/></div>
    <div className="sidebar-main">
      <div className="sidebar-label">WORKSPACE</div>
      <div className="group-nav"><span className="nav-icon"><MessagesSquare size={19}/></span><span className="nav-text"><strong>{chat.group.name}</strong><small>Group chat</small></span>
        {chat.unread>0 && <span className="unread-badge">{chat.unread>99?'99+':chat.unread}</span>}</div>
      <div className="sidebar-divider"/>
      <div className="sidebar-label">GROUP DETAILS</div>
      <div className="detail-line"><Users size={17}/><span>{chat.group.memberCount} members</span></div>
      <div className="detail-line"><ShieldCheck size={17}/><span>Private workspace</span></div>
      {latest && <div className="latest-card"><span>Latest message</span><strong>{latest.sender.id===session.user.id?'You':latest.sender.displayName}</strong><p>{latest.deletedAt?'This message was deleted':latest.content}</p></div>}
    </div>
    <div className="sidebar-bottom">
      {session.user.role==='admin' && <Link className="sidebar-action" to="/admin"><UserCog size={18}/> User management</Link>}
      <button className="sidebar-action" onClick={openSettings}><Settings2 size={18}/> Preferences</button>
      <div className="profile-block"><Avatar person={session.user}/><div><strong>{session.user.displayName}</strong><span>@{session.user.username}</span></div>
        <button className="icon-button" onClick={()=>void signOut()} disabled={signingOut} aria-label="Sign out" title="Sign out"><LogOut size={18}/></button>
      </div>
    </div>
  </>;
  return <div className={'app-shell '+(!panel?'panel-hidden':'')}>
    <aside className="sidebar">{workspace}</aside>
    <main className="chat-main">
      <header className="chat-header">
        <button className="icon-button mobile-menu" aria-label="Open workspace menu" onClick={()=>setDrawer('workspace')}><Menu size={21}/></button>
        <div className="header-group-icon"><MessageCircle size={21}/></div>
        <div className="header-title"><div className="breadcrumb">Workspace <ChevronRight size={12}/> Group chat</div><h1>{chat.group.name}</h1></div>
        <div className="header-actions"><span className={'connection '+(chat.connected?'is-connected':'')}><i/>{chat.connected?'Connected':'Connecting'}</span>
          <button className="clear-chat-button" aria-label="Delete all messages" title="Delete all messages" disabled={chat.generation<0 || chat.loading}
            onClick={()=>setClearGeneration(chat.generation)}><Trash2 size={18}/><span>Delete all</span></button>
          <button className="member-button" onClick={()=>{if(window.matchMedia('(max-width: 1050px)').matches)setDrawer('members');else setPanel(!panel);}} aria-label="Toggle member panel" title="Members"><Users size={18}/><span>{chat.group.memberCount}</span></button>
          <button className="icon-button desktop-panel-toggle" onClick={()=>setPanel(!panel)} aria-label="Toggle member panel"><PanelRight size={19}/></button>
        </div>
      </header>
      {chat.error && chat.messages.length>0 && <div className="error-banner" role="alert">{chat.error} <button onClick={()=>void chat.sync()}>Retry</button></div>}
      <MessageList messages={chat.messages} userId={session.user.id} canModerate={session.user.role==='admin'} pending={chat.pending} loading={chat.loading} error={chat.error}
        cursor={chat.cursor} olderLoading={chat.olderLoading} atBottom={chat.atBottom} setAtBottom={chat.setAtBottom} loadOlder={chat.loadOlder}
        retry={chat.retry} discard={chat.discard} sync={chat.sync} group={chat.group.name} onChange={chat.changeMessage}/>
      <div className="typing-line" aria-live="polite">{Object.values(chat.typing).length>0 && <><span className="typing-dots">•••</span> {Object.values(chat.typing).join(', ')} {Object.values(chat.typing).length===1?'is':'are'} typing</>}</div>
      <ChatComposer onSend={chat.send} onTyping={chat.sendTyping} disabled={chat.loading} group={chat.group.name}/>
    </main>
    <aside className="members-panel"><div className="members-header"><div><span className="eyebrow">WORKSPACE</span><h2>Members</h2></div><span className="members-icon"><Users size={19}/></span></div>
      <MemberList members={chat.members}/>
      <div className="members-foot"><ShieldCheck size={16}/> Private group</div>
    </aside>
    {drawer==='members' && <Modal drawer title="Members" onClose={()=>setDrawer(null)}><MemberList members={chat.members}/></Modal>}
    {drawer==='workspace' && <Modal drawer title="Workspace" onClose={()=>setDrawer(null)}><div className="drawer-workspace">{workspace}</div></Modal>}
    {settingsOpen && preferences && <SettingsModal preferences={preferences} onChange={setPreferences} onClose={()=>setSettingsOpen(false)}
      onPassword={()=>{setSettingsOpen(false);setPasswordOpen(true);}}/>}
    {passwordOpen && <ChangePasswordModal onClose={()=>setPasswordOpen(false)}/>}
    {clearGeneration!==null && <ClearChatDialog generation={clearGeneration} onClose={()=>setClearGeneration(null)} onClear={chat.clearMessages}/>}
  </div>;
}

