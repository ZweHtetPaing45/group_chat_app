import type { Message } from '../types';
export function mergeMessages(old:Message[],incoming:Message[]) {
  const map=new Map(old.map(m=>[m.id,m]));
  for(const m of incoming) if(!map.has(m.id) || m.revision>=map.get(m.id)!.revision) map.set(m.id,m);
  return [...map.values()].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
}
