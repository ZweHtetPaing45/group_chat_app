import { useState } from 'react';
type Person={displayName:string;avatar:string|null;id:string};
export function Avatar({person,size='md',online=false}:{person:Person;size?:'sm'|'md'|'lg';online?:boolean}) {
  const [failed,setFailed]=useState(false);
  const initials=person.displayName.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('');
  let hash=0; for (const c of person.id) hash=(hash*31+c.charCodeAt(0))|0;
  const tone=Math.abs(hash)%6;
  return <span className={`avatar avatar-${size} tone-${tone}`} aria-label={person.displayName}>
    {person.avatar && !failed ? <img src={person.avatar} alt="" onError={()=>setFailed(true)} referrerPolicy="no-referrer"/> : initials}
    {online && <span className="avatar-online"/>}
  </span>;
}

