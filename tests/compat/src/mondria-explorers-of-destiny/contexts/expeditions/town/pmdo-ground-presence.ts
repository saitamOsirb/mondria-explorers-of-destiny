import {PmdoGroundWorld, type PmdoGroundDefinition, type PmdoGroundPlayer} from './pmdo-ground-world.js';
import type {PmdoStep} from './pmdo-ground-runtime.js';
import {nearestPmdoGroundObject,groundObjectResponse} from './pmdo-ground-interactions.js';
import {visiblePmdoNpcs} from './pmdo-ground-npc-policy.js';
import {pmdoNpcDialogue} from './pmdo-ground-dialogue.js';
import { rescueStoryAdmission } from '../../../../shared/rescue-story-admission.js';

import type { PmdoPresenceSocket } from "../../../../shared/dungeon-town-wire.js";

interface Visitor {
  readonly socket:PmdoPresenceSocket;
  readonly name:string;
  readonly species:number;
  readonly level?:number;
  flags:ReadonlySet<string>;
  expires:number;
  nextMove:number;
  nextInteract:number;
}
const STEPS=new Set<PmdoStep>(['n','e','s','w']);
const LEASE_MS=25_000;

/** Opt-in, authenticated, server-authoritative PMDO scene transport. */
export class PmdoGroundPresence {
  readonly world:PmdoGroundWorld;
  private readonly now:()=>number;
  private readonly npcFlags:(playerId:number)=>ReadonlySet<string>;
  private readonly visitors=new Map<number,Visitor>();
  private readonly pending=new Map<number,{readonly socket:PmdoPresenceSocket}>();

  constructor(definitions:readonly PmdoGroundDefinition[],now:()=>number=Date.now,
    npcFlags:(playerId:number)=>ReadonlySet<string>=()=>new Set()){
    this.world=new PmdoGroundWorld(definitions);
    this.now=now;this.npcFlags=npcFlags;
  }

  public hasSession(owner:object,playerId:number):boolean {
    const visitor=this.visitors.get(playerId);
    return visitor?.socket.owner===owner && visitor.socket.live();
  }

  public revokePlayer(playerId:number):void {
    this.pending.delete(playerId);
    const visitor=this.visitors.get(playerId);
    if(visitor)this.remove(visitor);
  }

  accept(raw:string,socket:PmdoPresenceSocket):boolean {
    if(raw.length>384)return false;
    let command:Record<string,unknown>;
    try{command=JSON.parse(raw);}catch{return false;}
    if(!command||command.kind!=='pmdo-ground')return false;
    if(command.version!==1||!socket.live())return true;
    const {action,direction,portalId,objectId,npcId}=command;
    const extra=action==='move'?'direction':action==='interact'?'portalId':action==='inspect'?'objectId':action==='talk'?'npcId':null;
    if(Object.keys(command).some(key=>!['kind','version','action',extra].includes(key)))return true;
    const now=this.now();this.sweep(now);
    const visitor=this.visitors.get(socket.playerId);
    const joined=visitor?.socket.owner===socket.owner?visitor:null;
    if(action==='join'){
      if(joined){joined.expires=now+LEASE_MS;this.welcome(joined);}
      else void this.join(socket,now);
    }else if(action==='leave'){
      if(this.pending.get(socket.playerId)?.socket.owner===socket.owner)this.pending.delete(socket.playerId);
      if(joined)this.remove(joined);
    }else if(action==='ping'){
      if(joined)joined.expires=now+LEASE_MS;
      socket.send({action:joined?'pong':'reset'});
    }else if(joined&&action==='move'&&typeof direction==='string'&&STEPS.has(direction as PmdoStep)&&now>=joined.nextMove){
      joined.nextMove=now+138;joined.expires=now+LEASE_MS;
      const previous=this.world.join(socket.playerId,'base_camp');
      const moved=this.world.move(socket.playerId,direction as PmdoStep);
      if(previous&&moved){
        const crossed=previous.x!==moved.x||previous.y!==moved.y;
        const arrived=crossed?this.world.enterOnStep(socket.playerId):null;
        if(arrived&&arrived.mapId!==previous.mapId){
          this.broadcast(previous.mapId,{action:'leave',id:socket.playerId});
          this.welcome(joined);
          this.broadcast(arrived.mapId,{action:'avatar',avatar:this.snapshot(arrived,joined)},socket.playerId);
        }else this.broadcast(moved.mapId,{action:'avatar',avatar:this.snapshot(moved,joined)});
      }
    }else if(joined&&action==='inspect'&&typeof objectId==='string'&&now>=joined.nextInteract){
      joined.nextInteract=now+400;
      const player=this.world.join(socket.playerId,'base_camp');
      const object=player?nearestPmdoGroundObject(player,objectId):null;
      if(object){
        if(object.interaction==='storage'&&socket.loadInventory)
          void this.inspectInventory(joined,object.id);
        else socket.send(groundObjectResponse(object,joined.flags));
        if(object.mapId==='base_camp'&&object.id==='Sign'&&!joined.flags.has('base.exposition'))
          void this.unlockExposition(joined);
      }
    }else if(joined&&action==='talk'&&typeof npcId==='string'&&now>=joined.nextInteract){
      joined.nextInteract=now+400;
      const player=this.world.join(socket.playerId,'base_camp');
      const dialogue=player?pmdoNpcDialogue(player,npcId,joined.flags):null;
      if(dialogue)socket.send(dialogue);
    }else if(joined&&action==='interact'&&typeof portalId==='string'&&portalId.length<=48&&now>=joined.nextInteract){
      joined.nextInteract=now+400;
      const previous=this.world.join(socket.playerId,'base_camp');
      const moved=this.world.interact(socket.playerId,portalId);
      if(previous&&moved&&previous.mapId!==moved.mapId){
        this.broadcast(previous.mapId,{action:'leave',id:socket.playerId});
        this.welcome(joined);
        this.broadcast(moved.mapId,{action:'avatar',avatar:this.snapshot(moved,joined)},socket.playerId);
      }
    }
    return true;
  }

  private async join(socket:PmdoPresenceSocket,at:number):Promise<void>{
    if(this.pending.has(socket.playerId)||this.visitors.size>=48)return;
    // Every admission has its own identity, even when the same socket leaves
    // and immediately retries. A stale database response cannot consume it.
    const pending={socket};
    this.pending.set(socket.playerId,pending);
    const current=()=>this.pending.get(socket.playerId)===pending&&socket.live();
    try{
      let avatar:Awaited<ReturnType<PmdoPresenceSocket['loadAvatar']>>;
      try{avatar=await socket.loadAvatar();}catch{avatar=null;}
      if(!current())return;
      let flags:ReadonlySet<string>=this.npcFlags(socket.playerId);
      let persistedFlags:ReadonlySet<string>|null=null;
      if(socket.loadNpcFlags){
        try{persistedFlags=await socket.loadNpcFlags();flags=persistedFlags;}catch{flags=new Set();}
        if(!current())return;
      }
      if(socket.loadStoryProgress){
        let progress:number|null=null;
        try{progress=await socket.loadStoryProgress();}catch{progress=null;}
        if(!current())return;
        const admission=rescueStoryAdmission(progress,persistedFlags);
        if(admission!=="allowed"){
          socket.send(admission==="fugitive-required" || admission==="unavailable" ? {action:"unavailable"} : admission==="base-arrival-required"
            ? {action:'story-prerequisite',sceneId:'base-camp-arrival'}
            : {action:'story-prerequisite',stageId:'tiny-woods'});
          return;
        }
      }
      if(!current()||!avatar||!avatar.name||avatar.name.length>64||
        !Number.isSafeInteger(avatar.species)||avatar.species<=0)return;
      const old=this.visitors.get(socket.playerId);
      if(old&&old.socket.owner!==socket.owner)this.remove(old);
      const player=this.world.join(socket.playerId,socket.entryMapId??'base_camp');
      if(!player)return;
      const visitor:Visitor={socket,name:avatar.name,species:avatar.species,
        ...(Number.isSafeInteger(avatar.level)&&avatar.level!==undefined&&avatar.level>=1&&avatar.level<=100?{level:avatar.level}:{}),flags,
        expires:Math.max(at,this.now())+LEASE_MS,nextMove:0,nextInteract:0};
      this.visitors.set(socket.playerId,visitor);
      this.welcome(visitor);
      this.broadcast(player.mapId,{action:'avatar',avatar:this.snapshot(player,visitor)},socket.playerId);
    }finally{
      if(this.pending.get(socket.playerId)===pending)this.pending.delete(socket.playerId);
    }
  }

  private snapshot(position:PmdoGroundPlayer,visitor:Visitor){
    return {...position,name:visitor.name,species:visitor.species,
      ...(visitor.level!==undefined?{level:visitor.level}:{})};
  }
  private async inspectInventory(visitor:Visitor,objectId:string):Promise<void>{
    if(!visitor.socket.loadInventory)return;
    let contents:Awaited<ReturnType<NonNullable<PmdoPresenceSocket['loadInventory']>>>;
    try{contents=await visitor.socket.loadInventory();}catch{
      if(this.visitors.get(visitor.socket.playerId)===visitor&&visitor.socket.live())
        visitor.socket.send({action:'interaction',objectId,interaction:'storage',status:'unavailable'});
      return;
    }
    if(this.visitors.get(visitor.socket.playerId)!==visitor||!visitor.socket.live())return;
    const player=this.world.join(visitor.socket.playerId,'base_camp');
    if(!player||nearestPmdoGroundObject(player,objectId)?.interaction!=='storage')return;
    visitor.socket.send({action:'storage',objectId,mode:'read-only',
      items:contents.items,truncated:contents.truncated});
  }
  private async unlockExposition(visitor:Visitor):Promise<void>{
    if(!visitor.socket.grantStoryFlag)return;
    let granted=false;
    try{granted=await visitor.socket.grantStoryFlag('base.exposition');}catch{return;}
    if(!granted){
      if(!visitor.socket.loadNpcFlags)return;
      try{
        const persisted=await visitor.socket.loadNpcFlags();
        if(!persisted.has('base.exposition'))return;
      }catch{return;}
    }
    if(this.visitors.get(visitor.socket.playerId)!==visitor||!visitor.socket.live())return;
    const player=this.world.join(visitor.socket.playerId,'base_camp');
    if(!player||!nearestPmdoGroundObject(player,'Sign'))return;
    // The repository may have already granted the flag in an earlier session.
    // Never project a new story state unless persistence was confirmed.
    visitor.flags=new Set([...visitor.flags,'base.exposition']);
    visitor.socket.send({action:'npcs',mapId:player.mapId,
      npcs:visiblePmdoNpcs(player.mapId,visitor.flags)});
  }
  private welcome(visitor:Visitor):void{
    const player=this.world.join(visitor.socket.playerId,'base_camp');
    if(!player)return;
    const avatars=this.world.occupants(player.mapId).map(p=>this.snapshot(p,this.visitors.get(p.id)!));
    visitor.socket.send({action:'welcome',self:player.id,mapId:player.mapId,
      x:player.x,y:player.y,avatars,npcs:visiblePmdoNpcs(player.mapId,visitor.flags)});
  }
  private broadcast(mapId:string,event:Record<string,unknown>,except?:number){
    for(const visitor of this.visitors.values()){
      if(visitor.socket.playerId===except||!visitor.socket.live())continue;
      const player=this.world.join(visitor.socket.playerId,'base_camp');
      if(player?.mapId===mapId)visitor.socket.send(event);
    }
  }
  private remove(visitor:Visitor):void{
    const player=this.world.join(visitor.socket.playerId,'base_camp');
    this.visitors.delete(visitor.socket.playerId);
    this.world.leave(visitor.socket.playerId);
    if(player)this.broadcast(player.mapId,{action:'leave',id:player.id});
  }
  private sweep(now:number){
    for(const [id,pending] of this.pending)
      if(!pending.socket.live())this.pending.delete(id);
    for(const visitor of this.visitors.values())
      if(visitor.expires<now||!visitor.socket.live())this.remove(visitor);
  }
}
