// Offline reference model: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
// ground_script.c GroundScriptCheckLockCondition, GroundScriptLockJumpZero,
// GroundScriptNotify, GroundScript_Unlock; ground_main.c action/update order.
// Scope: E3/E4/E5 cues 1..127. Cue 0, other notification producers
// and secondary restoration are not simulated. E5 uses a separate waiting
// namespace (native cue | 0x80); E4 does not clear the conditional flag.
const slots=new Set(["primary","secondary"]);
const validCue=cue=>Number.isInteger(cue)&&cue>=1&&cue<=127;
const assertCue=cue=>{if(!validCue(cue))throw new RangeError("unsupported native cue");};
const assertId=id=>{if(typeof id!=="string"||!id.length)throw new TypeError("action id required");};
const assertSlot=slot=>{if(!slots.has(slot))throw new RangeError("unknown script context");};

export function createGroundCueCoordinator(){
  const actions=new Map(),pending=new Set(),conditional=new Set(),labels=new Map();
  let phase=0,dirty=false;
  function context(id,slot){
    assertId(id);assertSlot(slot);
    const c=actions.get(id)?.get(slot);
    if(!c)throw new Error("unregistered script context");
    return c;
  }
  function attach(id,slot="primary"){
    assertId(id);assertSlot(slot);
    if(!actions.has(id))actions.set(id,new Map());
    const action=actions.get(id);
    if(action.has(slot))throw new Error("duplicate script context");
    action.set(slot,{waiting:null,ready:null});
  }
  function detach(id,slot="primary"){
    context(id,slot);
    const action=actions.get(id);
    action.delete(slot);
    if(!action.size)actions.delete(id);
  }
  function requireRunning(id,slot){
    const c=context(id,slot);
    if(c.waiting!==null||c.ready!==null)throw new Error("script context is suspended");
    return c;
  }
  function awaitCue(id,cue,slot="primary"){
    assertCue(cue);
    requireRunning(id,slot).waiting=cue;
    dirty=true;
  }
  function awaitConditionalCue(id,cue,result,slot="primary"){
    assertCue(cue);
    if(!Number.isInteger(result)||result<0||result>255)throw new RangeError("invalid conditional result");
    const c=requireRunning(id,slot);
    c.waiting=cue|0x80;
    labels.set(cue,result);
    conditional.add(cue);
    pending.add(cue);
    dirty=true;
  }
  function alertCue(id,cue,slot="primary"){
    assertCue(cue);
    if(slot!=="primary")throw new Error("secondary context cannot emit while suspended");
    requireRunning(id,slot);
    pending.add(cue); // E4 sets a flag, not a count or a permanent event.
    labels.set(cue,0);
    dirty=true;
  }
  function unlock(){
    const delivered=[],discarded=[];
    function notify(cue,encoded){
      let matches=0;
      for(const [id,action] of actions)for(const [slot,c] of action){
        if(c.waiting!==encoded)continue;
        c.waiting=null;
        c.ready={cue,result:labels.get(cue)??0,phase};
        delivered.push({actionId:id,slot,...c.ready});
        matches++;
      }
      return matches;
    }
    if(dirty){
      dirty=false;
      for(const cue of [...pending].sort((a,b)=>a-b)){
        const matches=notify(cue,cue);
        if(conditional.has(cue)){
          // The native pass only releases E5 when an ordinary E3 was
          // notified. Otherwise both flags survive, without a busy loop.
          if(!matches)continue;
          notify(cue,cue|0x80);
          conditional.delete(cue);
        }else if(!matches)discarded.push(cue);
        pending.delete(cue);
      }
    }
    return {phase:phase++,delivered,discarded,active:false};
  }
  function consume(id,slot="primary"){
    const c=context(id,slot);
    if(slot!=="primary")throw new Error("secondary restoration is not modeled");
    const result=c.ready;
    c.ready=null;
    // ResolveJump reads the shared label when the script resumes, not
    // when the unlock pass clears its wait. Later writes can replace it.
    return result===null?null:{...result,result:labels.get(result.cue)??0};
  }
  function snapshot(){
    return {phase,pending:[...pending].sort((a,b)=>a-b),
      conditional:[...conditional].sort((a,b)=>a-b),dirty,
      labels:Object.fromEntries(labels),
      contexts:[...actions].flatMap(([actionId,action])=>[...action].map(([slot,c])=>({
        actionId,slot,waiting:c.waiting,ready:c.ready===null?null:{...c.ready,result:labels.get(c.ready.cue)??0}
      }))),active:false};
  }
  return {attach,detach,awaitCue,awaitConditionalCue,alertCue,unlock,consume,snapshot};
}
