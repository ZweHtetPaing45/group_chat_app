import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
export function ClearChatDialog({generation,onClose,onClear}:{generation:number;onClose:()=>void;onClear:(generation:number)=>Promise<boolean>}) {
  const [confirmation,setConfirmation]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent) {
    e.preventDefault();
    if(confirmation!=='DELETE ALL' || busy)return;
    setBusy(true);
    try {if(await onClear(generation)) onClose();}
    finally {setBusy(false);}
  }
  return <Modal title="Delete all messages?" onClose={()=>{if(!busy)onClose();}}>
    <p className="modal-description">This permanently deletes the entire group history for every member, including messages sent by other people. It cannot be undone.</p>
    <form className="admin-form" onSubmit={submit}>
      <label htmlFor="clear-confirmation">Type DELETE ALL to confirm</label>
      <input id="clear-confirmation" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/>
      <div className="admin-form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="danger-button" disabled={busy || confirmation!=='DELETE ALL'}>{busy?'Deleting…':'Delete all messages'}</button></div>
    </form>
  </Modal>;
}
