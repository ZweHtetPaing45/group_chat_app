import { createCipheriv,createDecipheriv,createHash,randomBytes } from 'node:crypto';
export function pushCrypto(secret:string) {
  const key=createHash('sha256').update('commons-push-v1:'+secret).digest();
  return {
    protect(token:string) {
      const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
      const encrypted=Buffer.concat([cipher.update(token,'utf8'),cipher.final()]);
      return {hash:createHash('sha256').update(token).digest('hex'),cipher:Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64')};
    },
    reveal(value:string) {
      const data=Buffer.from(value,'base64'), decipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
      decipher.setAuthTag(data.subarray(12,28));
      return Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString('utf8');
    }
  };
}
