import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { Message } from '../types';
import { Modal } from './Modal';

export function MessageItem({message:m,own,canModerate=false,time,onChange}:{message:Message;own:boolean;canModerate?:boolean;time:string;onChange:(m:Message,content:string|null)=>Promise<boolean>}) {
  const [editing,setEditing]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  async function save(e:FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    try {if(await onChange(m,draft.trim())) setEditing(false);}
    finally {setBusy(false);}
  }
  async function remove() {
    if(busy)return;
    setBusy(true);
    try {if(await onChange(m,null)) setConfirm(false);}
    finally {setBusy(false);}
  }
  return <div className="message-body">
    <div className="message-meta"><strong>{own?'You':m.sender.displayName}</strong><time dateTime={m.createdAt}>{time}</time>
      {m.editedAt && !m.deletedAt && <span>Edited</span>}</div>
    {editing && !m.deletedAt ? <form className="message-edit" onSubmit={save}>
      <textarea aria-label="Edit message" autoFocus maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy}/>
      <div><button type="button" className="secondary-button" disabled={busy} onClick={()=>setEditing(false)}>Cancel</button>
        <button className="primary-button" disabled={busy || !draft.trim()}>{busy?'Saving…':'Save'}</button></div>
    </form> : <div className={'bubble '+(m.deletedAt?'deleted-message':'')}>{m.deletedAt?'This message was deleted':m.content}</div>}
    {(own || canModerate) && !m.deletedAt && !editing && <div className="message-actions">
      <button onClick={()=>{setDraft(m.content);setEditing(true);}}><Pencil size={13}/> Edit</button>
      <button onClick={()=>setConfirm(true)}><Trash2 size={13}/> Delete</button>
    </div>}
    {confirm && <Modal title="Delete message?" onClose={()=>{if(!busy)setConfirm(false);}}>
      <p className="modal-description">This will remove the message content for everyone. This action cannot be undone.</p>
      <div className="admin-form-actions"><button className="secondary-button" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button>
        <button className="danger-button" disabled={busy} onClick={()=>void remove()}>{busy?'Deleting…':'Delete message'}</button></div>
    </Modal>}
  </div>;
}
