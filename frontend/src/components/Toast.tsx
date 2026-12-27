import { create } from 'zustand';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
type Toast={id:number;message:string;kind:'success'|'error'};
const useToasts=create<{items:Toast[];add:(message:string,kind?:Toast['kind'])=>void;remove:(id:number)=>void}>((set,get)=>({
  items:[],add:(message,kind='success')=>{
    const id=Date.now()+Math.random(); set({items:[...get().items.slice(-3),{id,message,kind}]});
    window.setTimeout(()=>get().remove(id),5000);
  },remove:id=>set({items:get().items.filter(x=>x.id!==id)})
}));
export const toast=(message:string,kind:Toast['kind']='success')=>useToasts.getState().add(message,kind);
export function Toasts() {
  const {items,remove}=useToasts();
  return <div className="toasts" aria-live="polite">{items.map(t=><div className="toast" key={t.id}>
    {t.kind==='success'?<CheckCircle2 size={18}/>:<AlertCircle size={18}/>}<span>{t.message}</span>
    <button className="icon-button" aria-label="Dismiss notification" onClick={()=>remove(t.id)}><X size={15}/></button>
  </div>)}</div>;
}

