export function utf8Bytes(value:string) {
  let bytes=0;
  for(const char of value) {
    const code=char.codePointAt(0)!;
    bytes+=code<=0x7f?1:code<=0x7ff?2:code<=0xffff?3:4;
  }
  return bytes;
}
export function validPassword(current:string,next:string,confirmation:string) {
  return !!current && next!==current && next.length>=12 && utf8Bytes(next)<=72 && next===confirmation;
}
