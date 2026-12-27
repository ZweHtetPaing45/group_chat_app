import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { Brand } from '../components/Brand';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';
import { toast } from '../components/Toast';
import { api, errorMessage } from '../services/api';
import { useSession } from '../stores/session';
import type { ManagedUser } from '../types';

type Action={kind:'create'}|{kind:'edit'|'password'|'delete'|'status';user:ManagedUser};
function AccountDialog({action,onClose,onDone}:{action:Action;onClose:()=>void;onDone:(user?:ManagedUser)=>void}) {
  const user=action.kind==='create'?null:action.user;
  const [form,setForm]=useState({displayName:user?.displayName??'',username:user?.username??'',email:user?.email??'',password:''});
  const [visible,setVisible]=useState(false);
  const [confirmation,setConfirmation]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const kind=action.kind;
  const title=kind==='create'?'Create user account':kind==='edit'?'Edit account':kind==='password'?'Reset password':kind==='delete'?'Delete account?':user?.isActive?'Deactivate account?':'Activate account?';
  async function submit(e:FormEvent) {
    e.preventDefault();
    if(busy)return;
    if((kind==='create'||kind==='password') && new TextEncoder().encode(form.password).length>72) {setError('Password must be at most 72 UTF-8 bytes.');return;}
    setBusy(true);setError('');
    try {
      let result:ManagedUser|undefined;
      if(kind==='create') result=(await api.post<ManagedUser>('/admin/users',form)).data;
      else if(user && kind==='edit') result=(await api.patch<ManagedUser>('/admin/users/'+user.id,{displayName:form.displayName,username:form.username,email:form.email})).data;
      else if(user && kind==='password') await api.post('/admin/users/'+user.id+'/password',{password:form.password});
      else if(user && kind==='delete') result=(await api.delete<ManagedUser>('/admin/users/'+user.id)).data;
      else if(user && kind==='status') result=(await api.patch<ManagedUser>('/admin/users/'+user.id,{isActive:!user.isActive})).data;
      toast(kind==='create'?'Account created.':kind==='delete'?'Account deleted.':kind==='password'?'Password reset.':'Account updated.');
      onDone(result);onClose();
    } catch(err) {setError(errorMessage(err,'Unable to update the account.'));}
    finally {setBusy(false);}
  }
  return <Modal title={title} onClose={()=>{if(!busy)onClose();}}>
    <form className="admin-form" onSubmit={submit}>
      {(kind==='create'||kind==='edit') && <>
        <label htmlFor="account-name">Display name</label>
        <input id="account-name" required maxLength={80} value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})}/>
        <label htmlFor="account-username">Username</label>
        <input id="account-username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9_]+" value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/>
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" required type="email" maxLength={254} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
      </>}
      {(kind==='create'||kind==='password') && <>
        {kind==='password' && <p className="modal-description">Reset the password for {user?.username}. Existing sessions will be revoked.</p>}
        <label htmlFor="account-password">New password</label>
        <div className="admin-password"><input id="account-password" required type={visible?'text':'password'} minLength={12} autoComplete="new-password" placeholder="At least 12 characters" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
          <button type="button" className="icon-button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
      </>}
      {kind==='delete' && <>
        <p className="modal-description">Delete <strong>{user?.username}</strong> ({user?.email})? Their account and sessions will be removed. Existing messages will remain attributed to Deleted user.</p>
        <label htmlFor="delete-confirm">Type the username to confirm</label>
        <input id="delete-confirm" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/>
      </>}
      {kind==='status' && <p className="modal-description">{user?.isActive?'Deactivate':'Activate'} <strong>{user?.username}</strong>? {user?.isActive?'Their active sessions will be revoked.':'They will be able to sign in again.'}</p>}
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className={kind==='delete'?'danger-button':'primary-button'} disabled={busy || (kind==='delete' && confirmation!==user?.username)}>
          {busy?'Saving…':kind==='create'?'Create account':kind==='delete'?'Delete account':kind==='password'?'Reset password':kind==='status'?(user?.isActive?'Deactivate':'Activate'):'Save changes'}
        </button></div>
    </form>
  </Modal>;
}
export function AdminPage() {
  const current=useSession(s=>s.session?.user);
  const [users,setUsers]=useState<ManagedUser[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [action,setAction]=useState<Action|null>(null);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('all');
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try {setUsers((await api.get<ManagedUser[]>('/admin/users')).data);}
    catch(err){setError(errorMessage(err,'Unable to load accounts.'));}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const filtered=useMemo(()=>users.filter(u=>
    [u.displayName,u.username,u.email].some(v=>v.toLowerCase().includes(search.toLowerCase().trim())) &&
    (filter==='all'||(filter==='deleted'?!!u.deletedAt:!u.deletedAt && (filter==='active'?u.isActive:!u.isActive)))
  ),[users,search,filter]);
  function done(user?:ManagedUser) {
    if(user) {
      setUsers(old=>[user,...old.filter(u=>u.id!==user.id)]);
      if(user.id===current?.id) useSession.setState(s=>({session:s.session?{...s.session,user:{
        id:user.id,username:user.username,displayName:user.displayName,email:user.email,avatar:user.avatar,role:user.role
      }}:null}));
    } else if(action?.kind==='password' && action.user.id===current?.id) useSession.getState().clear();
  }
  return <main className="admin-page">
    <header className="admin-top"><Brand/><Link className="secondary-button back-link" to="/"><ArrowLeft size={16}/> Back to chat</Link></header>
    <div className="admin-content">
      <div className="admin-heading"><div><span className="eyebrow">WORKSPACE ADMINISTRATION</span><h1>User management</h1><p>Manage access to your private group chat.</p></div>
        <button className="primary-button" onClick={()=>setAction({kind:'create'})}><UserPlus size={18}/> Create account</button></div>
      <section className="admin-card">
        <div className="admin-card-head"><div className="admin-card-title"><span className="members-icon"><Users size={19}/></span><div><h2>Workspace accounts</h2><p>{users.length} accounts</p></div></div>
          <div className="admin-filter"><div className="admin-search"><Search size={17}/><input aria-label="Search accounts" placeholder="Search accounts" value={search} onChange={e=>setSearch(e.target.value)}/></div>
            <select aria-label="Filter account status" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="deleted">Deleted</option>
            </select></div></div>
        {loading ? <p className="admin-state" role="status">Loading accounts…</p> : error ? <div className="admin-state" role="alert">{error} <button className="secondary-button" onClick={()=>void load()}>Retry</button></div> :
          !filtered.length ? <p className="admin-state">No matching accounts.</p> :
          <div className="admin-users">{filtered.map(u=><div className="admin-user" key={u.id}>
            <div className="admin-user-main"><Avatar person={u}/><div className="admin-user-info"><strong>{u.displayName}{u.id===current?.id?' (you)':''}</strong><span>@{u.username} · {u.email}</span>
              <span>Created {new Date(u.createdAt).toLocaleDateString()}</span></div>
              <span className={'role-badge '+(u.role==='admin'?'role-admin':'')}>{u.role==='admin' && <ShieldCheck size={13}/>} {u.role==='admin'?'Admin':'Member'}</span>
              <span className={'account-status '+(u.isActive?'active':'')}>{u.deletedAt?'Deleted':u.isActive?'Active':'Inactive'}</span></div>
            {!u.deletedAt && <div className="admin-user-actions">
              <button onClick={()=>setAction({kind:'edit',user:u})}>Edit</button>
              <button onClick={()=>setAction({kind:'password',user:u})}>Reset password</button>
              <button disabled={u.id===current?.id} onClick={()=>setAction({kind:'status',user:u})}>{u.isActive?'Deactivate':'Activate'}</button>
              <button className="text-danger" disabled={u.id===current?.id} onClick={()=>setAction({kind:'delete',user:u})}>Delete</button>
            </div>}
          </div>)}</div>}
      </section>
    </div>
    {action && <AccountDialog key={action.kind+('user' in action?action.user.id:'')} action={action} onClose={()=>setAction(null)} onDone={done}/>}
  </main>;
}
