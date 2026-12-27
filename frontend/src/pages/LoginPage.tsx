import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { login, errorMessage } from '../services/api';
import { useSession } from '../stores/session';
function Illustration() {
  return <svg className="hero-art" viewBox="0 0 520 380" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="cardA" x1="85" y1="75" x2="390" y2="290" gradientUnits="userSpaceOnUse"><stop stopColor="#7774FA"/><stop offset="1" stopColor="#4137AC"/></linearGradient>
      <linearGradient id="cardB" x1="230" y1="150" x2="425" y2="300" gradientUnits="userSpaceOnUse"><stop stopColor="#B7AEFF"/><stop offset="1" stopColor="#7768EA"/></linearGradient>
      <linearGradient id="edge" x1="100" y1="60" x2="390" y2="300" gradientUnits="userSpaceOnUse"><stop stopColor="#C9C5FF" stopOpacity=".9"/><stop offset="1" stopColor="#8178FF" stopOpacity=".18"/></linearGradient>
      <filter id="shadow" x="-40%" y="-50%" width="190%" height="220%"><feGaussianBlur stdDeviation="17"/></filter>
    </defs>
    <circle cx="261" cy="187" r="151" stroke="#A39CFF" strokeOpacity=".14"/>
    <circle cx="261" cy="187" r="119" stroke="#A39CFF" strokeOpacity=".13"/>
    <ellipse cx="260" cy="193" rx="230" ry="83" transform="rotate(-24 260 193)" stroke="#A39CFF" strokeOpacity=".16"/>
    <circle cx="80" cy="212" r="4" fill="#A59CFF"/><circle cx="423" cy="83" r="3" fill="#A59CFF"/>
    <g transform="rotate(-9 220 160)">
      <path d="M109 99h222a20 20 0 0 1 20 20v85a20 20 0 0 1-20 20H180l-35 23v-23h-36a20 20 0 0 1-20-20v-85a20 20 0 0 1 20-20Z" fill="#160F55" opacity=".6" filter="url(#shadow)" transform="translate(0 12)"/>
      <path d="M109 88h222a20 20 0 0 1 20 20v85a20 20 0 0 1-20 20H180l-35 23v-23h-36a20 20 0 0 1-20-20v-85a20 20 0 0 1 20-20Z" fill="url(#cardA)" stroke="url(#edge)" strokeWidth="1.5"/>
      <circle cx="124" cy="119" r="11" fill="#B4ADFF"/><rect x="144" y="113" width="72" height="8" rx="4" fill="#C7C2FF" fillOpacity=".8"/>
      <rect x="115" y="145" width="185" height="9" rx="4.5" fill="#D3CEFF" fillOpacity=".75"/>
      <rect x="115" y="164" width="139" height="9" rx="4.5" fill="#D3CEFF" fillOpacity=".48"/>
    </g>
    <g transform="rotate(8 334 235)">
      <path d="M250 177h139a17 17 0 0 1 17 17v59a17 17 0 0 1-17 17h-15v20l-29-20h-95a17 17 0 0 1-17-17v-59a17 17 0 0 1 17-17Z" fill="#160F55" opacity=".6" filter="url(#shadow)" transform="translate(0 10)"/>
      <path d="M250 166h139a17 17 0 0 1 17 17v59a17 17 0 0 1-17 17h-15v20l-29-20h-95a17 17 0 0 1-17-17v-59a17 17 0 0 1 17-17Z" fill="url(#cardB)" stroke="#D0C8FF" strokeWidth="1.5"/>
      <circle cx="281" cy="212" r="7" fill="#F0EBFF"/><circle cx="317" cy="212" r="7" fill="#F0EBFF"/><circle cx="353" cy="212" r="7" fill="#F0EBFF"/>
    </g>
    <path d="M421 133v16m-8-8h16M100 280v12m-6-6h12" stroke="#B5ACFF" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}
export function LoginPage() {
  const session=useSession(s=>s.session);
  const [loginId,setLoginId]=useState('');
  const [password,setPassword]=useState('');
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if (session) return <Navigate to="/" replace/>;
  async function submit(e:FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(loginId.trim(),password); }
    catch (err) { setError(errorMessage(err,'Unable to sign in. Check your connection and try again.')); }
    finally { setBusy(false); }
  }
  return <main className="login-shell">
    <section className="login-story">
      <Brand/>
      <div className="story-center">
        <Illustration/>
        <div className="story-copy"><span className="eyebrow light-eyebrow"><span/> PRIVATE WORKSPACE</span>
          <h1>Good conversations<br/>start here.</h1>
          <p>A focused space for your team to stay connected, share updates, and keep the conversation moving.</p>
        </div>
      </div>
      <div className="story-footer"><span className="footer-line"/> Commons workspace</div>
    </section>
    <section className="login-form-side">
      <div className="mobile-brand"><Brand/></div>
      <div className="login-form-wrap">
        <div className="login-icon"><LockKeyhole size={23}/></div>
        <div className="eyebrow">WORKSPACE ACCESS</div>
        <h2>Welcome back</h2>
        <p className="form-intro">Sign in to join your group conversation.</p>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="login">Username or email</label>
          <div className="field-wrap"><Mail size={18}/><input id="login" autoComplete="username" required maxLength={254} placeholder="Enter your username or email" value={loginId} onChange={e=>setLoginId(e.target.value)}/></div>
          <label htmlFor="password">Password</label>
          <div className="field-wrap"><LockKeyhole size={18}/><input id="password" type={visible?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/>
            <button type="button" className="icon-button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button login-submit" disabled={busy}>{busy?'Signing in…':'Sign in'} <ArrowRight size={18}/></button>
        </form>
        <div className="login-help"><ShieldCheck size={19}/><p>This is a private workspace. Contact your administrator if you need access.</p></div>
      </div>
      <div className="login-bottom">Secure workspace access</div>
    </section>
  </main>;
}

