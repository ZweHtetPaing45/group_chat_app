import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { ChatPage } from './pages/ChatPage';
import { AdminPage } from './pages/AdminPage';
import { Toasts } from './components/Toast';
import { useSession } from './stores/session';
import { enableAudio } from './features/notifications/notifications';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import './styles.css';
function App() {
  const {session,ready,initialize}=useSession();
  useEffect(()=>{initialize();return enableAudio();},[initialize]);
  if(!ready) return <div className="boot-screen"><span className="spinner"/> Loading workspace…</div>;
  return <BrowserRouter><Routes>
    <Route path="/login" element={<LoginPage/>}/>
    <Route path="/" element={session?<ChatPage/>:<Navigate to="/login" replace/>}/>
    <Route path="/admin" element={session?.user.role==='admin'?<AdminPage/>:<Navigate to="/" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes><Toasts/></BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);

