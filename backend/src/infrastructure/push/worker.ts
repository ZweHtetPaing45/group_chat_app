import { randomUUID } from 'node:crypto';
import { db } from '../database/prisma.js';
import { pushCrypto } from '../security/push-crypto.js';
type Ticket={status:'ok'|'error';id?:string;details?:{error?:string}};
const delay=(ms:number)=>new Date(Date.now()+ms);
export class PushWorker {
  private running=false;
  private timer?:ReturnType<typeof setInterval>;
  private crypto:ReturnType<typeof pushCrypto>;
  constructor(secret:string,private accessToken?:string) {this.crypto=pushCrypto(secret);}
  start() {
    this.timer=setInterval(()=>void this.tick(),5000);this.timer.unref();void this.tick();
  }
  stop() {if(this.timer)clearInterval(this.timer);}
  private async request(path:string,body:unknown) {
    const response=await fetch('https://exp.host/--/api/v2/push/'+path,{
      method:'POST',headers:{'Content-Type':'application/json',...(this.accessToken?{Authorization:'Bearer '+this.accessToken}:{})},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)
    });
    if(!response.ok) throw new Error('Push provider unavailable');
    return await response.json() as {data:unknown};
  }
  private async retry(id:string,attempts:number,owner:string) {
    if(attempts>=5) {await db.pushDelivery.deleteMany({where:{id,leaseOwner:owner}});return;}
    await db.pushDelivery.updateMany({where:{id,leaseOwner:owner},data:{attempts:{increment:1},leaseOwner:null,leaseUntil:null,
      nextAttemptAt:delay(Math.min(900000,5000*2**attempts))}});
  }
  async tick() {
    if(this.running)return;
    this.running=true;
    try {
      const now=new Date(), owner=randomUUID();
      const available={nextAttemptAt:{lte:now},OR:[{leaseUntil:null},{leaseUntil:{lt:now}}]};
      const candidates=await db.pushDelivery.findMany({where:available,select:{id:true},take:100,orderBy:{nextAttemptAt:'asc'}});
      if(!candidates.length)return;
      await db.pushDelivery.updateMany({where:{id:{in:candidates.map(x=>x.id)},...available},
        data:{leaseOwner:owner,leaseUntil:delay(60000)}});
      const jobs=await db.pushDelivery.findMany({where:{leaseOwner:owner},include:{
        message:{select:{id:true,deletedAt:true}},
        device:{include:{session:{include:{user:{select:{isActive:true}}}}}}
      }});
      const pending:typeof jobs=[], receipts:typeof jobs=[];
      const tokens=new Map<string,string>();
      for(const job of jobs) {
        const session=job.device.session;
        if(job.message.deletedAt || session.revokedAt || session.expiresAt<=now || !session.user.isActive ||
          (job.state==='pending' && job.device.foregroundUntil && job.device.foregroundUntil>now)) {
          await db.pushDelivery.deleteMany({where:{id:job.id}});continue;
        }
        if(job.state==='receipt' && job.ticketId) receipts.push(job);
        else if(job.state==='pending') {
          try {tokens.set(job.id,this.crypto.reveal(job.device.tokenCipher));pending.push(job);}
          catch {await db.pushDevice.deleteMany({where:{id:job.deviceId}});}
        } else await db.pushDelivery.deleteMany({where:{id:job.id}});
      }
      if(pending.length) {
        try {
          const response=await this.request('send',pending.map(j=>({to:tokens.get(j.id),title:'Commons',
            body:'New group message',sound:'default',channelId:'commons',data:{messageId:j.messageId}})));
          const tickets=response.data as Ticket[];
          if(!Array.isArray(tickets) || tickets.length!==pending.length) throw new Error('Invalid push response');
          for(let i=0;i<pending.length;i++) {
            const j=pending[i], t=tickets[i];
            if(t.status==='ok' && t.id) await db.pushDelivery.updateMany({where:{id:j.id,leaseOwner:owner},
              data:{state:'receipt',ticketId:t.id,attempts:0,leaseOwner:null,leaseUntil:null,nextAttemptAt:delay(900000)}});
            else if(t.details?.error==='DeviceNotRegistered') await db.pushDevice.deleteMany({where:{id:j.deviceId,tokenCipher:j.device.tokenCipher}});
            else await this.retry(j.id,j.attempts,owner);
          }
        } catch {for(const j of pending) await this.retry(j.id,j.attempts,owner);}
      }
      if(receipts.length) {
        try {
          const response=await this.request('getReceipts',{ids:receipts.map(j=>j.ticketId)});
          const data=response.data as Record<string,Ticket>;
          for(const j of receipts) {
            const receipt=data?.[j.ticketId!];
            if(receipt?.details?.error==='DeviceNotRegistered') await db.pushDevice.deleteMany({where:{id:j.deviceId,tokenCipher:j.device.tokenCipher}});
            else if(receipt?.status==='ok' || receipt?.status==='error') await db.pushDelivery.deleteMany({where:{id:j.id}});
            else await this.retry(j.id,j.attempts,owner);
          }
        } catch {for(const j of receipts) await this.retry(j.id,j.attempts,owner);}
      }
    } catch {console.error('Push delivery worker failed; will retry.');}
    finally {this.running=false;}
  }
}
