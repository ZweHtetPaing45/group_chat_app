import { useState } from 'react';
import { Bell, KeyRound, Monitor, Palette, Volume2 } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { api, errorMessage } from '../../services/api';
import { requestDesktopPermission } from '../notifications/notifications';
import { toast } from '../../components/Toast';
import type { Preferences } from '../../types';
function Toggle({checked,onChange,label,disabled}:{checked:boolean;onChange:()=>void;label:string;disabled:boolean}) {
  return <button type="button" className={'toggle '+(checked?'on':'')} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onChange}><span/></button>;
}
export function SettingsModal({preferences,onChange,onClose,onPassword}:{preferences:Preferences;onChange:(p:Preferences)=>void;onClose:()=>void;onPassword:()=>void}) {
  const [busy,setBusy]=useState(false);
  async function save(patch:Partial<Preferences>) {
    setBusy(true);
    try {
      if (patch.desktopEnabled && !await requestDesktopPermission()) {
        toast('Desktop notifications require browser permission and a secure connection.','error'); return;
      }
      const {data}=await api.patch<Preferences>('/settings',patch);onChange(data);
    } catch(err) {toast(errorMessage(err),'error');}
    finally {setBusy(false);}
  }
  return <Modal title="Preferences" onClose={onClose}>
    <p className="modal-description">Personalize your workspace experience.</p>
    <button className="secondary-button password-visibility" onClick={onPassword}><KeyRound size={17}/> Change password</button>
    <div className="setting-row"><span className="setting-icon"><Volume2 size={19}/></span><div><strong>Notification sounds</strong><p>Play a sound when you’re away from the chat.</p></div>
      <Toggle label="Notification sounds" checked={preferences.soundEnabled} disabled={busy} onChange={()=>void save({soundEnabled:!preferences.soundEnabled})}/></div>
    <div className="setting-row"><span className="setting-icon"><Bell size={19}/></span><div><strong>Desktop notifications</strong><p>Show browser alerts when you’re away.</p></div>
      <Toggle label="Desktop notifications" checked={preferences.desktopEnabled} disabled={busy} onChange={()=>void save({desktopEnabled:!preferences.desktopEnabled})}/></div>
    <div className="setting-row"><span className="setting-icon"><Palette size={19}/></span><div><strong>Appearance</strong><p>Choose your color theme.</p></div>
      <select aria-label="Color theme" value={preferences.theme} disabled={busy} onChange={e=>void save({theme:e.target.value as Preferences['theme']})}>
        <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
      </select></div>
    <div className="settings-note"><Monitor size={16}/> Browser notifications depend on your browser’s permission settings.</div>
  </Modal>;
}

