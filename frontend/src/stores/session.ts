import { create } from 'zustand';
import type { Session } from '../types';
import { refreshSession, setSessionHandler, setToken } from '../services/api';
interface SessionState { session:Session|null; ready:boolean; initialize:()=>void; clear:()=>void }
let initialized=false;
export const useSession=create<SessionState>((set)=>({
  session:null,ready:false,
  clear:()=>{setToken(null);set({session:null,ready:true});},
  initialize:()=>{
    if (initialized) return;
    initialized=true;
    setSessionHandler(session=>set({session,ready:true}));
    void refreshSession().catch(()=>set({session:null,ready:true}));
  }
}));

