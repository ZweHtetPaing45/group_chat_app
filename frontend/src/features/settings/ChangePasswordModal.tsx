import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { toast } from '../../components/Toast';
import { api, errorMessage } from '../../services/api';
import { useSession } from '../../stores/session';
export function ChangePasswordModal({onClose}:{onClose:()=>void}) {
  const [current,setCurrent]=useState(''), [next,setNext]=useState(''), [confirm,setConfirm]=useState('');
  const [visible,setVisible]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState('');
  async function submit(e:FormEvent) {
    e.preventDefault();setError('');
    if(next!==confirm || next.length<12 || new TextEncoder().encode(next).length>72 || next===current) {
      setError('Use a different password of 12–72 UTF-8 bytes and confirm it exactly.');return;
    }
    setBusy(true);
    try {
      await api.post('/account/password',{currentPassword:current,newPassword:next,confirmation:confirm});
      useSession.getState().clear();toast('Password changed. Please sign in again.');onClose();
    } catch(err) {setError(errorMessage(err,'Unable to change your password.'));}
    finally {setBusy(false);}
  }
  return <Modal title="Change password" onClose={()=>{if(!busy)onClose();}}>
    <p className="modal-description">Changing your password signs you out on every device.</p>
    <form className="admin-form" onSubmit={submit}>
      {([['Current password',current,setCurrent,'current-password'],['New password',next,setNext,'new-password'],
        ['Confirm new password',confirm,setConfirm,'new-password']] as const).map(([label,value,update,auto],i)=><div className="password-field" key={label}>
        <label htmlFor={'change-password-'+i}>{label}</label>
        <div className="admin-password"><input id={'change-password-'+i} type={visible?'text':'password'} autoComplete={auto} required value={value} onChange={e=>update(e.target.value)}/></div>
      </div>)}
      <button type="button" className="secondary-button password-visibility" onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>} {visible?'Hide passwords':'Show passwords'}</button>
      <p className="admin-hint">Use at least 12 characters and no more than 72 UTF-8 bytes.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="primary-button" disabled={busy}>{busy?'Changing…':'Change password'}</button></div>
    </form>
  </Modal>;
}
