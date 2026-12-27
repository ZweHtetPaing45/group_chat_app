import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { Brand } from '../components/Brand';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';
import { toast } from '../components/Toast';
import { api, errorMessage } from '../services/api';
import type { ManagedUser } from '../types';

function CreateUser({onClose,onCreated}:{onClose:()=>void;onCreated:(user:ManagedUser)=>void}) {
  const [form,setForm]=useState({displayName:'',username:'',email:'',password:''});
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(e:FormEvent) {
    e.preventDefault();setError('');
    if(new TextEncoder().encode(form.password).length>72) {setError('Password must be at most 72 UTF-8 bytes.');return;}
    setBusy(true);
    try {
      const {data}=await api.post<ManagedUser>('/admin/users',form);
      onCreated(data);toast('Account created successfully.');onClose();
    } catch(err) {setError(errorMessage(err,'Unable to create the account.'));}
    finally {setBusy(false);}
  }
  return <Modal title="Create user account" onClose={()=>{if(!busy)onClose();}}>
    <p className="modal-description">Add a member to your private workspace.</p>
    <form className="admin-form" onSubmit={submit}>
      <label htmlFor="new-name">Display name</label>
      <input id="new-name" required maxLength={80} autoComplete="off" placeholder="e.g. Alex Morgan" value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})}/>
      <label htmlFor="new-username">Username</label>
      <input id="new-username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9_]+" autoComplete="off" placeholder="e.g. alex_morgan" value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/>
      <label htmlFor="new-email">Email address</label>
      <input id="new-email" required type="email" maxLength={254} autoComplete="off" placeholder="alex@example.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
      <label htmlFor="new-password">Password</label>
      <div className="admin-password"><input id="new-password" required type={visible?'text':'password'} minLength={12} autoComplete="new-password" placeholder="At least 12 characters" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
        <button type="button" className="icon-button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
      </div>
      <p className="admin-hint">Use a unique password. It will be hashed before storage.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="primary-button" disabled={busy}><UserPlus size={17}/>{busy?'Creating…':'Create account'}</button></div>
    </form>
  </Modal>;
}
export function AdminPage() {
  const [users,setUsers]=useState<ManagedUser[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [creating,setCreating]=useState(false);
  const [search,setSearch]=useState('');
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try {const {data}=await api.get<ManagedUser[]>('/admin/users');setUsers(data);}
    catch(err){setError(errorMessage(err,'Unable to load accounts.'));}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const filtered=useMemo(()=>users.filter(u=>[u.displayName,u.username,u.email].some(v=>v.toLowerCase().includes(search.toLowerCase().trim()))),[users,search]);
  return <main className="admin-page">
    <header className="admin-top"><Brand/><Link className="secondary-button back-link" to="/"><ArrowLeft size={16}/> Back to chat</Link></header>
    <div className="admin-content">
      <div className="admin-heading"><div><span className="eyebrow">WORKSPACE ADMINISTRATION</span><h1>User management</h1><p>Manage access to your private group chat.</p></div>
        <button className="primary-button" onClick={()=>setCreating(true)}><UserPlus size={18}/> Create account</button>
      </div>
      <section className="admin-card">
        <div className="admin-card-head"><div className="admin-card-title"><span className="members-icon"><Users size={19}/></span><div><h2>Workspace accounts</h2><p>{users.length} accounts</p></div></div>
          <div className="admin-search"><Search size={17}/><input aria-label="Search accounts" placeholder="Search accounts" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
        {loading ? <p className="admin-state">Loading accounts…</p> : error ? <div className="admin-state" role="alert">{error} <button className="secondary-button" onClick={()=>void load()}>Retry</button></div> :
          !filtered.length ? <p className="admin-state">No matching accounts.</p> :
          <div className="admin-users">{filtered.map(u=><div className="admin-user" key={u.id}>
            <Avatar person={u}/><div className="admin-user-info"><strong>{u.displayName}</strong><span>@{u.username} · {u.email}</span></div>
            <span className={'role-badge '+(u.role==='admin'?'role-admin':'')}>{u.role==='admin' && <ShieldCheck size={13}/>} {u.role==='admin'?'Admin':'Member'}</span>
            <span className={'account-status '+(u.isActive?'active':'')}>{u.isActive?'Active':'Inactive'}</span>
          </div>)}</div>}
      </section>
    </div>
    {creating && <CreateUser onClose={()=>setCreating(false)} onCreated={u=>setUsers(old=>[u,...old])}/>}
  </main>;
}

