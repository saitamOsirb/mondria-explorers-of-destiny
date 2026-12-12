/** Original frozen-class pair and Ingrain: pret/pmd-red@69fd3c1.
 * Stable reciprocal actor IDs replace the cartridge's shared wrap token.
 * The victim owns the timer; the source never independently expires it.
 */
import type {RedStatusState,DungeonEvent} from "./types.js";
import type {RedSeedActor} from "./red-linked-effects.js";
export function redClearFrozenLinks(state:RedStatusState):RedStatusState{
 return {...(state.wrap!==undefined?{wrap:null}:{}),...(state.ingrain!==undefined?{ingrain:null}:{})};
}
export function redFrozenFields(state:RedStatusState):RedStatusState{
 return {...(state.wrap!==undefined?{wrap:state.wrap}:{}),...(state.ingrain!==undefined?{ingrain:state.ingrain}:{})};
}
export function redFrozenClassPatch(state:RedStatusState):RedStatusState{
 return {...redClearFrozenLinks(state),frozenTurns:0,immobilizedTurns:0,constrictionTurns:0,constrictionCountdown:0};
}
type Peer={readonly id:string;readonly hp:number;readonly wrap?:RedStatusState["wrap"]};
export function redWrapLocked(id:string,state:RedStatusState|undefined,peers:readonly Peer[]){
 const link=state?.wrap;
 return !!link&&peers.some(p=>p.id===link.peerId&&p.hp>0&&p.id!==id&&!!p.wrap&&p.wrap.peerId===id&&p.wrap.role!==link.role);
}
export function redWrapPair(source:RedStatusState,target:RedStatusState,sourceId:string,targetId:string,roll:()=>number){
 if(!sourceId||!targetId||sourceId===targetId||source.wrap||target.wrap)return;
 const n=roll();if(!Number.isInteger(n)||n<0||n>=3)throw Error("invalid-red-wrap-duration");
 const turns=3+n;
 return {source:{...redFrozenClassPatch(source),wrap:{peerId:targetId,role:"source" as const,turns:127,countdown:0}},
 target:{...redFrozenClassPatch(target),wrap:{peerId:sourceId,role:"target" as const,turns,countdown:0}},turns};
}
export function redApplyIngrain(state:RedStatusState,roll:()=>number):RedStatusState|undefined{
 if(state.ingrain)return;
 const n=roll();if(!Number.isInteger(n)||n<0||n>=15)throw Error("invalid-red-ingrain-duration");
 return {...redFrozenClassPatch(state),ingrain:{turns:16+n,countdown:0}};
}
/** End of phase, only eligible actors advance timers. Orphans release even
 * without an opportunity. No residual KO is eligible for combat experience. */
export function redFrozenPhase(actors:readonly RedSeedActor[]){
 if(new Set(actors.map(a=>a.id)).size!==actors.length)throw Error("duplicate-red-frozen-actor");
 const next=actors.map(a=>({...a})),events:DungeonEvent[]=[];
 const release=(actor:typeof next[number])=>{
  if(!actor.state.wrap)return;
  actor.state={...actor.state,wrap:null};events.push({type:"status-ended",entityId:actor.id,status:"wrap"});
 };
 const cleanup=()=>{
  const peers=next.map(a=>({id:a.id,hp:a.hp,wrap:a.state.wrap}));
  for(const actor of next)if(actor.state.wrap&&(!actor.hp||!redWrapLocked(actor.id,actor.state,peers)))release(actor);
 };
 cleanup();
 for(const actor of next){
  const link=actor.state.wrap;
  if(link?.role==="target"&&actor.active&&actor.hp>0){
   if(!Number.isInteger(link.turns)||link.turns<1||link.turns>5||!Number.isInteger(link.countdown)||link.countdown<0||link.countdown>2)throw Error("invalid-red-wrap-state");
   const peer=next.find(a=>a.id===link.peerId)!;
   if(link.turns===1){release(actor);release(peer);}
   else{
    const tick=link.countdown<=1;
    actor.state={...actor.state,wrap:{...link,turns:link.turns-1,countdown:tick?2:link.countdown-1}};
    if(tick){
     const damage=Math.min(actor.hp,6);actor.hp-=damage;
     events.push({type:"residual-damage",entityId:actor.id,status:"wrap",amount:damage});
     if(actor.hp===0){release(actor);release(peer);}
    }
   }
  }
  const root=actor.state.ingrain;
  if(!root||!actor.active||actor.hp<=0)continue;
  if(!Number.isInteger(root.turns)||root.turns<1||root.turns>30||!Number.isInteger(root.countdown)||root.countdown<0||root.countdown>5)throw Error("invalid-red-ingrain-state");
  if(root.turns===1){actor.state={...actor.state,ingrain:null};events.push({type:"status-ended",entityId:actor.id,status:"ingrain"});continue;}
  const tick=root.countdown<=1;
  actor.state={...actor.state,ingrain:{turns:root.turns-1,countdown:tick?5:root.countdown-1}};
  if(tick){const amount=Math.min(actor.maxHp-actor.hp,10);actor.hp+=amount;if(amount>0)events.push({type:"move-heal",entityId:actor.id,moveId:233,amount});}
 }
 cleanup();
 return {actors:next,events};
}
