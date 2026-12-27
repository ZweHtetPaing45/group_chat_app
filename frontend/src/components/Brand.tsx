export function Brand({compact=false}:{compact?:boolean}) {
  return <div className="brand"><span className="brand-mark" aria-hidden="true">
    <svg viewBox="0 0 40 40" fill="none"><path d="M10 10.5h14.5a7 7 0 0 1 7 7v4a7 7 0 0 1-7 7H17l-6.5 4v-6.2A7 7 0 0 1 8 21v-5a5.5 5.5 0 0 1 2-5.5Z" fill="white" fillOpacity=".96"/><path d="M15 16h11M15 21h7" stroke="#6558E8" strokeWidth="2.6" strokeLinecap="round"/></svg>
  </span>{!compact && <span>Commons</span>}</div>;
}

