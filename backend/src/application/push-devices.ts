import type { PushDevices } from '../domain/repositories.js';
export class PushDeviceService {
  constructor(private devices:PushDevices,private protect:(token:string)=>{hash:string;cipher:string}) {}
  register(userId:string,sessionId:string,token:string,foreground:boolean) {
    const protectedToken=this.protect(token);
    return this.devices.register(userId,sessionId,protectedToken.hash,protectedToken.cipher,foreground);
  }
  foreground(userId:string,sessionId:string,active:boolean) {return this.devices.foreground(userId,sessionId,active);}
  remove(userId:string,sessionId:string) {return this.devices.remove(userId,sessionId);}
}
