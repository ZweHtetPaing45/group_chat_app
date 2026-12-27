import { toast } from '../../components/Toast';
let context:AudioContext|null=null;
export function enableAudio() {
  const unlock=()=>{
    try {
      context ??= new AudioContext();
      if (context.state==='suspended') void context.resume().catch(()=>{});
    } catch { /* Audio is optional. */ }
  };
  window.addEventListener('pointerdown',unlock);
  window.addEventListener('keydown',unlock);
  return ()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);};
}
function chime() {
  if (!context || context.state!=='running') return;
  const now=context.currentTime;
  const oscillator=context.createOscillator(); const gain=context.createGain();
  oscillator.type='sine'; oscillator.frequency.setValueAtTime(660,now);
  oscillator.frequency.exponentialRampToValueAtTime(880,now+0.09);
  gain.gain.setValueAtTime(0.0001,now); gain.gain.exponentialRampToValueAtTime(0.075,now+0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001,now+0.22);
  oscillator.connect(gain); gain.connect(context.destination); oscillator.start(now); oscillator.stop(now+0.23);
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
export function notifyMessage(name:string,content:string,preferences:{soundEnabled:boolean;desktopEnabled:boolean}) {
  toast('New message from '+name);
  if (preferences.soundEnabled) chime();
  if (preferences.desktopEnabled && 'Notification' in window && Notification.permission==='granted' && !document.hasFocus()) {
    void desktopAlert(name,content);
  }
}
async function desktopAlert(name:string,content:string) {
  const options={body:content.slice(0,160),tag:'commons-message'};
  try {
    if ('serviceWorker' in navigator) {
      const registration=await navigator.serviceWorker.register('/notification-worker.js');
      const ready=await navigator.serviceWorker.ready;
      await (ready || registration).showNotification(name,options);
    } else new Notification(name,options);
  } catch { /* Browser support and OS settings can suppress notifications. */ }
}
export async function requestDesktopPermission() {
  if (!('Notification' in window) || !window.isSecureContext) return false;
  return (await Notification.requestPermission())==='granted';
}

