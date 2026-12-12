import { PMDO_TOWN_MAIL_FLAGS } from './pmdo-town-mail-flags.js';

export interface PmdoTownMailSocket {
  readonly live:()=>boolean;
  readonly loadFlags:()=>Promise<ReadonlySet<string>>;
  readonly markRead:(flag:string)=>Promise<boolean>;
  readonly send:(value:Record<string,unknown>)=>void;
}

/** One bounded authenticated bridge for cosmetic mail reads. No item or stage rewards. */
export function acceptPmdoTownMail(raw:string,socket:PmdoTownMailSocket):boolean {
  if(raw.length>256)return false;
  let command:Record<string,unknown>;
  try{command=JSON.parse(raw);}catch{return false;}
  if(!command||command.kind!=='town-mail')return false;
  if(command.version!==1||!socket.live())return true;
  if(command.action==='state'&&Object.keys(command).every(k=>
    ['kind','version','action'].includes(k))){
    void (async()=>{
      try{
        const flags=await socket.loadFlags();
        if(!socket.live())return;
        const readIds=[...PMDO_TOWN_MAIL_FLAGS].filter(([,flag])=>flags.has(flag)).map(([id])=>id);
        socket.send({action:'state',readIds});
      }catch{/* Never fabricate previously read mail when persistence is unavailable. */}
    })();
  }else if(command.action==='read'&&typeof command.id==='string'&&
      Object.keys(command).every(k=>['kind','version','action','id'].includes(k))){
    const flag=PMDO_TOWN_MAIL_FLAGS.get(command.id);
    if(!flag)return true;
    void (async()=>{
      try{
        await socket.markRead(flag);
        const persisted=await socket.loadFlags();
        if(socket.live()&&persisted.has(flag))socket.send({action:'read',id:command.id});
      }catch{/* Failed writes are not acknowledged. */}
    })();
  }
  return true;
}
