import { createGroundCueCoordinator } from "./ground-cue-coordinator.mjs";
import { createGroundConcurrentState } from "./ground-concurrent-state.mjs";
import { resolveConcurrentMap } from "./ground-concurrent-map.mjs";
import { resolveConcurrentEntitySelection } from "./ground-concurrent-scene.mjs";

// Offline subset of pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
// ground_script.c HandleAction, ExecuteScriptCommand, ResolveJump, FindLabel;
// ground_main.c map -> lives -> objects -> effects -> unlock.
// No rendering, services or map mutation. Optional isolated scalar writes. State-5 entry is
// limited to the same map action on an explicitly bound, unadjusted map.
// E6/E8 save exactly one caller; nested calls overwrite that caller.
const order=["map","lives","objects","effects"];
const blank=c=>c.argByte===0&&c.arg1===0&&c.arg2===0&&c.trailingZero===true;
const validCue=c=>Number.isInteger(c)&&c>=1&&c<=127;
const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const done=a=>["returned","halted","deleted"].includes(a.status);
const mapId=n=>Number.isInteger(n)&&n>=0&&n<=32767;
const groupId=n=>Number.isInteger(n)&&n>=0&&n<=32767;
const sectorId=n=>Number.isInteger(n)&&n>=0&&n<=127;
const adjustedMaps=new Set([3,10,13]); // B24P pond and team base aliases.
const stationKey=(map,group,sector)=>[map,group,sector].join(":");
// Restricted ordinary berry reward subset of SPECIAL_TEXT_UNK_2C.
// Reference: textbox.c, code_801B60C.c, constants/item.h.
const berryReward=(id,mode)=>[55,66,63].includes(id)&&[0,1].includes(mode);
const isBerryReward=c=>c.op===0x3c&&c.argByte===44&&c.argShort===0&&c.trailingZero&&berryReward(c.arg1,c.arg2);

function prepare(program){
  const {id,category,commands}=program;
  if(typeof id!=="string"||!id||!order.includes(category)||!Array.isArray(commands)||!commands.length||
    commands.length>2048)throw new TypeError("invalid action program");
  const first=commands[0].offset;
  if(!Number.isInteger(first)||first<0||!commands.every((c,i)=>
    c.offset===first+i*24&&byte(c.op)&&c.op<=0xf6&&byte(c.argByte)&&
    Number.isInteger(c.argShort)&&c.argShort>=-32768&&c.argShort<=32767&&
    Number.isInteger(c.arg1)&&Number.isInteger(c.arg2)&&typeof c.trailingZero==="boolean"))
    throw new TypeError("invalid native command records");
  const records=commands.map(c=>({...c})),labels=new Map();
  for(const [i,c] of records.entries()){
    if(c.op!==0xf4)continue;
    if(i===0||!blank(c)||c.argShort<0||labels.has(c.argShort))
      throw new Error("invalid or duplicate local label");
    labels.set(c.argShort,i+1);
  }
  const context=program.groundContext??null;
  if(context!==null&&(category!=="map"||context.state!==2||!mapId(context.currentMapId)||
    !mapId(context.scriptMapId)||!(context.group===-1||groupId(context.group))||
    !(context.sector===-1||sectorId(context.sector))))throw new TypeError("invalid ground context");
  const scriptScope=program.scriptScope??null;
  if(scriptScope!==null&&(!groupId(scriptScope.group)||!sectorId(scriptScope.sector)))throw new TypeError("invalid script selection scope");
  return {id,category,commands:records,labels,pc:0,status:"running",remaining:0,functionId:null,scriptScope:scriptScope===null?null:{...scriptScope},
    savedCaller:null,groundContext:context===null?null:{...context},secondary:null};
}

export function validateGroundConcurrentProgram(program){
  try{
    prepare(program);
    return {valid:true,reason:null};
  }catch(e){
    return {valid:false,reason:String(e.message??e)};
  }
}

export function simulateGroundConcurrentScripts(programs,{maxPhases=128,maxInstructionsPerAction=512,maxTotalInstructions=100000,functions=[],stations=[],projectAudio=false,variableTable=null,initialState={},presentation=null,mapCatalog=null,postgame=null,sceneCatalog=null,initializationReplay=null,projectSubstationSelections=false}={}){
  if(!Array.isArray(programs)||!programs.length||programs.length>128||
    !Number.isInteger(maxPhases)||maxPhases<1||maxPhases>4096||
    !Number.isInteger(maxInstructionsPerAction)||maxInstructionsPerAction<1||maxInstructionsPerAction>4096||
    !Number.isInteger(maxTotalInstructions)||maxTotalInstructions<1||maxTotalInstructions>1000000)
    throw new RangeError("invalid simulation budget");
  if(!Array.isArray(functions)||functions.length>1024)throw new RangeError("invalid function registry");
  const registry=new Map();
  let registryCommands=0;
  for(const f of functions){
    if(!Number.isInteger(f.functionId)||f.functionId<0||f.functionId>32767||registry.has(f.functionId))
      throw new Error("invalid or duplicate function id");
    const p=prepare({id:"function:"+f.functionId,category:"map",commands:f.commands});
    registryCommands+=p.commands.length;
    if(registryCommands>100000)throw new RangeError("function registry command budget exceeded");
    registry.set(f.functionId,p);
  }
  if(!Array.isArray(stations)||stations.length>1024)throw new RangeError("invalid station registry");
  const stationRegistry=new Map();
  for(const t of stations){
    const key=stationKey(t.mapId,t.group,t.sector);
    if(!mapId(t.mapId)||!groupId(t.group)||!sectorId(t.sector)||stationRegistry.has(key))
      throw new Error("invalid or duplicate station binding");
    const p=prepare({id:"station:"+key,category:"map",commands:t.commands});
    registryCommands+=p.commands.length;
    if(registryCommands>100000)throw new RangeError("combined registry command budget exceeded");
    stationRegistry.set(key,p);
  }
  if(typeof projectSubstationSelections!=="boolean")throw new TypeError("invalid substation selection option");
  if(typeof projectAudio!=="boolean")throw new TypeError("invalid audio projection option");
  const visualSamples=presentation?.visualIdleByPhase??[];
  const actorDirections=presentation?.actorDirections??{};
  const useFreshPlacementDirection=presentation?.useFreshPlacementDirection??false;
  if(typeof useFreshPlacementDirection!=="boolean")throw new TypeError("invalid fresh placement direction option");
  const effectResults=presentation?.effectResults??[];
  if(!Array.isArray(effectResults)||effectResults.length>4096||effectResults.some(m=>!m||typeof m.actionId!=="string"||
    !Number.isInteger(m.offset)||m.offset<0||!Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||
    !Number.isInteger(m.actorIndex)||m.actorIndex<0||m.actorIndex>32767||![1,2,3].includes(m.referenceType)||
    !Number.isInteger(m.idlePhase)||m.idlePhase<m.phase||m.idlePhase>=4096))
    throw new TypeError("invalid effect observations");
  const effectKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  const effectSamples=new Map(effectResults.map(m=>[effectKey(m),{...m}]));
  if(effectSamples.size!==effectResults.length)throw new TypeError("duplicate effect observation");
  const serviceResults=presentation?.serviceResults??[];
  const serviceKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  if(!Array.isArray(serviceResults)||serviceResults.length>4096||serviceResults.some(m=>
    !m||typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||
    !Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||!Number.isInteger(m.completedPhase)||
    m.completedPhase<m.phase||m.completedPhase>=4096||
    (m.opcode===0x3b?(![1,9].includes(m.serviceId)||!Number.isInteger(m.result)||
      m.result<0||m.result>(m.serviceId===1?0:1)):
      m.opcode===0x3c&&m.serviceId===34?(typeof m.found!=="boolean"||
        m.found&&(!Number.isInteger(m.selectedPhase)||m.selectedPhase<0||m.selectedPhase>=8||
        typeof m.clientPresent!=="boolean"||typeof m.targetPresent!=="boolean")):
      m.opcode===0x3c&&m.serviceId===44?(!berryReward(m.itemId,m.receiptMode)||m.result!==0||
        m.completedPhase<=m.phase||!["inventory","storage","discarded"].includes(m.destination)):true)))
    throw new TypeError("invalid native service observations");
  const serviceSamples=new Map(serviceResults.map(m=>[serviceKey(m),{...m}]));
  if(serviceSamples.size!==serviceResults.length)throw new TypeError("duplicate native service observation");
  const projectRescueFlow=presentation?.projectRescueFlow??false;
  if(typeof projectRescueFlow!=="boolean")throw new TypeError("invalid rescue flow option");
  const rescueSelectionResults=presentation?.rescueSelectionResults??[];
  if(!Array.isArray(rescueSelectionResults)||rescueSelectionResults.length>4096||rescueSelectionResults.some(m=>!m||
    typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||
    !Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||!Number.isInteger(m.dungeonId)||m.dungeonId<0||m.dungeonId>=96||
    typeof m.eventEligible!=="boolean"||![m.firstVisitFunction,m.repeatVisitFunction].every(x=>Number.isInteger(x)&&x>=-1&&x<=32767)))
    throw new TypeError("invalid rescue selection observations");
  const rescueKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  const rescueSamples=new Map(rescueSelectionResults.map(m=>[rescueKey(m),{...m}]));
  if(rescueSamples.size!==rescueSelectionResults.length)throw new TypeError("duplicate rescue selection observation");
  const questResults=presentation?.questResults??{};
  if(!questResults||typeof questResults!=="object"||Array.isArray(questResults)||
    Object.entries(questResults).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>32767||typeof v!=="boolean"))
    throw new TypeError("invalid quest observations");
  const motionResults=presentation?.motionResults??[];
  if(!Array.isArray(motionResults)||motionResults.length>4096||motionResults.some(m=>!m||typeof m.actionId!=="string"||
    !Number.isInteger(m.offset)||m.offset<0||!Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||
    !Number.isInteger(m.completedPhase)||m.completedPhase<m.phase||m.completedPhase>=4096||
    !["target-reached","movement-stopped","rotation-finished","sprite-idle","height-reached","direction-sprite-idle"].includes(m.outcome)))
    throw new TypeError("invalid motion observations");
  const soundResults=presentation?.soundResults??[];
  const soundKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  if(!Array.isArray(soundResults)||soundResults.length>4096||soundResults.some(m=>!m||
    typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||
    !Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||!Number.isInteger(m.soundId)||
    m.soundId<0||m.soundId>32767||!Number.isInteger(m.completedPhase)||
    m.completedPhase<m.phase||m.completedPhase-m.phase>3600||m.completedPhase>=4096))
    throw new TypeError("invalid sound observations");
  const soundSamples=new Map(soundResults.map(m=>[soundKey(m),{...m}]));
  if(soundSamples.size!==soundResults.length)throw new TypeError("duplicate sound observation");
  const motionKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  const motionSamples=new Map(motionResults.map(m=>[motionKey(m),{...m}]));
  if(motionSamples.size!==motionResults.length)throw new TypeError("duplicate motion observation");
  const actorSelectionResults=presentation?.actorSelectionResults??[];
  const actorSelectionKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  if(!Array.isArray(actorSelectionResults)||actorSelectionResults.length>4096||
    actorSelectionResults.some(m=>!m||typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||
      !Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||!Number.isInteger(m.headerOffset)||m.headerOffset<0||
      !groupId(m.group)||!sectorId(m.sector)||m.preservesModeledActors!==true))
    throw new TypeError("invalid actor selection observations");
  const actorSelectionSamples=new Map(actorSelectionResults.map(m=>[actorSelectionKey(m),{...m}]));
  if(actorSelectionSamples.size!==actorSelectionResults.length)throw new TypeError("duplicate actor selection observation");
  const starterResults=presentation?.starterReferenceResults??[];
  if(!Array.isArray(starterResults)||starterResults.length>4096||starterResults.some(m=>!m||typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||!Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||typeof m.isStarterReference!=="boolean"))throw new TypeError("invalid starter reference observations");
  const starterKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  const starterSamples=new Map(starterResults.map(m=>[starterKey(m),m.isStarterReference]));
  if(starterSamples.size!==starterResults.length)throw new TypeError("duplicate starter reference observation");
  const messageResults=presentation?.messageResults??[];
  if(!Array.isArray(messageResults)||messageResults.length>4096||messageResults.some(m=>!m||typeof m.actionId!=="string"||!Number.isInteger(m.offset)||m.offset<0||!Number.isInteger(m.phase)||m.phase<0||m.phase>=4096||typeof m.printed!=="boolean"||typeof m.textboxOpen!=="boolean"||m.closeNotifiedPhase!==undefined&&(!Number.isInteger(m.closeNotifiedPhase)||m.closeNotifiedPhase<m.phase||m.closeNotifiedPhase>=4096)))throw new TypeError("invalid message observations");
  const messageKey=m=>JSON.stringify([m.actionId,m.offset,m.phase]);
  const messageSamples=new Map(messageResults.map(m=>[messageKey(m),{...m}]));
  if(messageSamples.size!==messageResults.length)throw new TypeError("duplicate message observation");
  if(presentation!==null&&(typeof presentation!=="object"||Array.isArray(presentation)||
    !Array.isArray(visualSamples)||visualSamples.length>4096||
    visualSamples.some(v=>typeof v!=="boolean")||!actorDirections||typeof actorDirections!=="object"||
    Array.isArray(actorDirections)||Object.values(actorDirections).some(v=>!Number.isInteger(v)||v<0||v>7)))
    throw new TypeError("invalid presentation inputs");
  if(mapCatalog!==null&&(!Array.isArray(mapCatalog)||mapCatalog.length>106||new Set(mapCatalog.map(r=>r.mapId)).size!==mapCatalog.length||mapCatalog.some(r=>!mapId(r.mapId)||r.mapId>105||!mapId(r.placeId)||!Number.isInteger(r.headerOffset)||r.headerOffset<0)))throw new TypeError("invalid map catalog");
  if(sceneCatalog!==null&&(!Array.isArray(sceneCatalog)||sceneCatalog.length>106||new Set(sceneCatalog.map(h=>h.headerOffset)).size!==sceneCatalog.length||sceneCatalog.some(h=>!Number.isInteger(h.headerOffset)||h.headerOffset<0||!Array.isArray(h.sectors))))throw new TypeError("invalid scene catalog");
  if(postgame!==null&&typeof postgame!=="boolean")throw new TypeError("invalid postgame observation");
  const actors=programs.map(prepare).sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category));
  if(new Set(actors.map(a=>a.id)).size!==actors.length)throw new Error("duplicate action id");
  const replayEntries=[],replayAdmissions=[];
  const groupedReplay=Array.isArray(initializationReplay);
  // A nested replay is explicitly scoped to one registered state-5 station.
  const replayStationOffset=groupedReplay?initializationReplay[0]?.stationOffset:initializationReplay?.stationOffset;
  const nestedReplay=initializationReplay!==null&&projectSubstationSelections&&actors.length===1&&
    actors[0].groundContext?.state===2&&replayStationOffset!==actors[0].commands[0].offset&&
    [...stationRegistry.values()].some(t=>t.commands[0].offset===replayStationOffset);
  let nestedReplayEntered=false,nestedReplayRestored=false;
  if(initializationReplay!==null){
    const bindings=groupedReplay?initializationReplay:[initializationReplay];
    if(!bindings.length||bindings.length>127)throw new TypeError("invalid initialization replay group");
    const actionIds=new Set([actors[0].id]),bindingIds=new Set(),placementIds=new Set();
    for(const b of bindings){
      if(!b||actors.length!==1||actors[0].category!=="map"||sceneCatalog===null||mapCatalog===null||
        b.stationOffset!==(nestedReplay?replayStationOffset:actors[0].commands[0].offset)||!["map-default","explicit-entities"].includes(b.selectionKind)||
        !["lives","objects","effects"].includes(b.category)||!groupId(b.group)||!sectorId(b.sector)||
        !Number.isInteger(b.selectionOffset)||!Number.isInteger(b.actorOffset)||
        b.program?.category!==b.category||b.program?.commands?.[0]?.offset!==b.scriptOffset||
        typeof b.id!=="string"||!b.id||bindingIds.has(b.id))
        throw new TypeError("invalid initialization replay binding");
      const actor=prepare(b.program),placement=[b.headerOffset,b.category,b.actorOffset].join(":");
      if(actionIds.has(actor.id)||placementIds.has(placement)||actor.groundContext!==null||
        actor.scriptScope?.group!==b.group||actor.scriptScope?.sector!==b.sector)
        throw new TypeError("invalid initialization replay actor");
      actionIds.add(actor.id);bindingIds.add(b.id);placementIds.add(placement);
      replayEntries.push({binding:b,actor,admission:null});
    }
  }
  const q=createGroundCueCoordinator(),trace=[],audioProjections=[],presentationProjections=[];
  const narrative=variableTable===null?null:createGroundConcurrentState(variableTable,initialState);
  if(narrative===null&&Object.keys(initialState).length)throw new Error("initial state requires verified variable table");
  for(const a of actors)q.attach(a.id);
  let phases=0,boundary=null,instructions=0;
  let waitingTextbox=null,waitingEffect=null,waitingService=null;
  function stop(a,reason,c=a.commands[a.pc]){
    a.status="blocked";
    boundary={actionId:a.id,reason,offset:c?.offset??null,opcode:c?.op??null,phase:phases};
  }
  function resolve(a,value){
    let i=a.pc,target=null;
    while(a.commands[i]?.op===0xcc||a.commands[i]?.op===0xcd&&narrative&&[2,6].includes(a.commands[i].argByte)){
      const c=a.commands[i];
      if((c.op===0xcc&&c.argByte!==0)||c.arg2!==0||!c.trailingZero||!a.labels.has(c.argShort)){
        stop(a,"invalid-cue-branch",c);return false;
      }
      if(c.op===0xcd&&c.argByte===6?value<=c.arg1:c.arg1===value){target=a.labels.get(c.argShort);break;}
      i++;
    }
    if(target===null&&[0xcd,0xce].includes(a.commands[i]?.op)){
      stop(a,"unsupported-cue-branch",a.commands[i]);return false;
    }
    a.pc=target??i;
    return true;
  }
  function project(a,c,kind,extra={}){
    const event={phase:phases,actionId:a.id,offset:c.offset,opcode:c.op,kind,...extra,active:false};
    presentationProjections.push(event);
    trace.push({...event,kind:"presentation-projection",operation:kind});
  }
  // Native SELECT_MAP recreates the ground entities and background but
  // GroundMap_Select itself does not replace the map action. Only project
  // same-map state-5 selections with no simulated entity actions.
  function isolatedSubstation(a){
    const g=a.groundContext,p=a.secondary?.groundContext;
    return projectSubstationSelections&&a.category==="map"&&
      (actors.length===1&&initializationReplay===null||nestedReplay&&nestedReplayEntered&&!nestedReplayRestored)&&g?.state===5&&p?.state===2&&
      g.currentMapId===p.currentMapId&&g.scriptMapId===p.scriptMapId&&
      waitingTextbox===null&&waitingEffect===null&&waitingService===null;
  }
  function admitInitialization(a,c,selectionKind,selection,headerOffset){
    if(initializationReplay===null)return true;
    if(nestedReplay&&(!nestedReplayEntered||nestedReplayRestored||a.groundContext?.state!==5)){
      stop(a,"requires-substation-replay-context",c);return false;
    }
    const pending=[];
    for(const entry of replayEntries){
      const b=entry.binding,records=selection?.entities?.[b.category]??[];
      if(entry.admission!==null){
        if(records.some(e=>e.offset===b.actorOffset||e.kind===b.actorKindRaw)){
          stop(a,"requires-actor-replacement-runtime",c);return false;
        }
        continue;
      }
      if(c.offset!==b.selectionOffset||selectionKind!==b.selectionKind)continue;
      const recordIndex=records.findIndex(e=>e.offset===b.actorOffset),record=records[recordIndex];
      if(headerOffset!==b.headerOffset||selection?.group!==b.group||selection?.sector!==b.sector||
        !record||record.kind!==b.actorKindRaw||record.scriptOffsets?.[0]!==b.scriptOffset){
        stop(a,"initialization-replay-selection-mismatch",c);return false;
      }
      if(groupedReplay&&records.filter(e=>e.kind===record.kind).length!==1){
        stop(a,"requires-actor-replacement-runtime",c);return false;
      }
      pending.push({entry,record,recordIndex});
    }
    // Admission is atomic per selection. Placement order approximates fresh allocation.
    pending.sort((x,y)=>order.indexOf(x.entry.binding.category)-order.indexOf(y.entry.binding.category)||x.recordIndex-y.recordIndex);
    for(const {entry,record} of pending){
      const b=entry.binding,actor=entry.actor;
      const admission={bindingId:b.id,actorId:actor.id,phase:phases,selectionOffset:c.offset,
        actorOffset:b.actorOffset,scriptOffset:b.scriptOffset,active:false};
      entry.admission=admission;actor.initializationAdmissionPhase=phases;
      replayAdmissions.push(admission);
      if(useFreshPlacementDirection&&b.category==="lives"&&record.directionRaw===b.directionRaw&&
        Number.isInteger(record.directionRaw)&&record.directionRaw>=0&&record.directionRaw<=7)
        actor.freshPlacementDirection=record.directionRaw;
      actors.push(actor);q.attach(actor.id);
      trace.push({kind:"initialization-replay-admitted",...admission});
    }
    // Only the map action admits actors, before any other category executes.
    actors.sort((x,y)=>order.indexOf(x.category)-order.indexOf(y.category));
    return true;
  }
  function checkVisual(a,c){
    if(!Object.hasOwn(visualSamples,phases)){
      stop(a,"missing-visual-idle-sample",c);return false;
    }
    if(!visualSamples[phases]){
      a.status="waiting-visual";a.visualCommand=c;return false;
    }
    trace.push({phase:phases,actionId:a.id,kind:"visual-idle-confirmed",offset:c.offset,source:"explicit-offline-sample"});
    a.status="running";a.visualCommand=null;
    return true;
  }
  function finishService(a,m){
    let result=m.sample.result,changes=[];
    if(m.command.op===0x3c&&m.command.argByte===34){
      const effect=narrative.rescueRequestResult(m.sample,m.command.offset);
      if(effect.kind==="blocked"){
        stop(a,effect.reason,m.command);
        Object.assign(boundary,{variable:effect.variable,variableId:effect.variableId});return false;
      }
      result=effect.result;changes=effect.changes;
    }
    trace.push({phase:phases,actionId:a.id,kind:"service-resume",offset:m.command.offset,
      opcode:m.command.op,serviceId:m.command.argByte,result,changes,
      ...(isBerryReward(m.command)?{itemId:m.sample.itemId,receiptMode:m.sample.receiptMode,
        destination:m.sample.destination,quantity:1,inventoryMutation:false}:{}),
      externalSideEffectsUnmodeled:true,active:false});
    a.serviceWait=null;waitingService=null;a.status="running";
    return resolve(a,result);
  }
  function run(a){
    if(done(a))return;
    if(a.status==="waiting-service"){
      if(phases<a.serviceWait.sample.completedPhase)return;
      if(!finishService(a,a.serviceWait))return;
    }
    if(a.status==="waiting-sound"){
      const m=a.soundWait;
      if(phases<m.completedPhase)return;
      trace.push({phase:phases,actionId:a.id,kind:"sound-resume",offset:m.command.offset,soundId:m.soundId,active:false});
      a.soundWait=null;a.status="running";
    }
    if(a.status==="waiting-motion"){
      const m=a.motionWait;
      if(phases<m.completedPhase)return;
      trace.push({phase:phases,actionId:a.id,kind:"motion-resume",offset:m.command.offset,outcome:m.outcome,active:false});
      a.motionWait=null;a.status="running";
    }
    if(a.status==="waiting-effect"){
      const m=a.effectWait;
      if(phases<m.idlePhase)return;
      trace.push({phase:phases,actionId:a.id,kind:"effect-resume",offset:m.command.offset,source:"explicit-native-effect-idle-observation",active:false});
      a.effectWait=null;waitingEffect=null;a.status="running";
    }
    if(a.status==="waiting-message"){
      const m=a.messageWait;
      // Cue 0 notification is an externally observed textbox event, not an
      // ordinary E4 emission. Resume only after its delivery phase.
      if(phases<=m.closeNotifiedPhase)return;
      if(m.command.op===0x39){
        if(!Object.hasOwn(visualSamples,phases)){stop(a,"missing-visual-idle-sample",m.command);return;}
        if(!visualSamples[phases])return;
      }
      trace.push({phase:phases,actionId:a.id,kind:"message-resume",offset:m.command.offset,source:m.command.op===0x39?"explicit-textbox-notification-and-visual-idle":"explicit-textbox-notification"});
      a.messageWait=null;waitingTextbox=null;a.status="running";
    }
    if(a.status==="waiting-visual"&&!checkVisual(a,a.visualCommand))return;
    if(a.status==="waiting-cue"){
      const result=q.consume(a.id);
      if(!result)return;
      trace.push({phase:phases,actionId:a.id,kind:"cue-resume",...{cue:result.cue,result:result.result}});
      if(!resolve(a,result.result))return;
      a.status="running";
    }
    if(a.status==="waiting-ticks"){
      if(a.remaining>0){a.remaining--;return;}
      a.status="running";
    }
    for(let n=0;n<maxInstructionsPerAction;n++){
      const c=a.commands[a.pc];
      if(instructions>=maxTotalInstructions){stop(a,"total-instruction-budget-exhausted");return;}
      instructions++;
      if(!c){stop(a,"script-fell-out-of-bounds");return;}
      const advance=()=>{a.pc++;};
      if(c.op===0xf2&&a.pc===0&&c.referenceDebugMarker===true){
        trace.push({phase:phases,actionId:a.id,kind:"verified-debug-marker",offset:c.offset});
        advance();continue;
      }
      if(projectAudio&&c.trailingZero&&c.argByte===0&&c.arg2===0&&c.arg1>=0&&c.arg1<=65535&&
        [0x49,0x4a,0x4b,0x4c,0x4d,0x4e].includes(c.op)&&([0x4b,0x4e].includes(c.op)||c.argShort===0)){
        const fade=[0x4b,0x4e].includes(c.op),play=[0x49,0x4c].includes(c.op);
        const event={phase:phases,actionId:a.id,offset:c.offset,kind:play?"play-sound":fade?"fade-out-sound":"stop-sound",
          soundId:c.arg1,...(play?{volumeNative:256}:fade?{durationNative:c.argShort<0?30:c.argShort}:{}),active:false};
        audioProjections.push(event);trace.push({...event,kind:"audio-projection",operation:event.kind});
        advance();continue;
      }
      if(projectAudio&&c.op===0x44&&c.trailingZero&&c.argShort===0&&c.arg2===0&&c.arg1>=0&&c.arg1<=65535){
        const event={phase:phases,actionId:a.id,offset:c.offset,kind:"switch-bgm-request",requestedId:c.arg1,
          storyPolicy:c.argByte===0,requiresRuntimeResolution:c.argByte===0,active:false};
        audioProjections.push(event);trace.push({...event,kind:"audio-projection",operation:event.kind});
        advance();continue;
      }
      if(projectAudio&&blank(c)&&((c.op===0x47&&c.argShort===0)||c.op===0x48)){
        const event={phase:phases,actionId:a.id,offset:c.offset,kind:c.op===0x47?"stop-bgm":"fade-out-bgm",
          ...(c.op===0x48?{durationRaw:c.argShort,durationNative:c.argShort<0?30:c.argShort}:{}),active:false};
        audioProjections.push(event);
        trace.push({...event,kind:"audio-projection",operation:event.kind});
        advance();continue;
      }
      if(c.op===0xf4&&blank(c)||c.op===0xf6){
        advance();continue;
      }
      if(presentation!==null&&c.trailingZero&&[0x22,0x23,0x24,0x25,0x26].includes(c.op)&&
        (c.op===0x24||c.arg1===0&&c.arg2===0)){
        project(a,c,"native-visual-transition",{handler:({34:"sub_80999E8",35:"sub_80999FC",36:"sub_8099A10",37:"sub_8099A34",38:"sub_8099A48"})[c.op],
          durationRaw:c.argShort,arg1:c.arg1,arg2:c.arg2,blocking:c.argByte!==0});
        if(c.argByte!==0){
          if(!checkVisual(a,c)){
            if(!boundary)advance();
            return;
          }
        }
        advance();continue;
      }
      if(presentation!==null&&c.op===0xdf&&blank(c)&&c.argShort===0){
        project(a,c,"visual-wait",{blocking:true});
        if(!checkVisual(a,c)){
          if(!boundary)advance();
          return;
        }
        advance();continue;
      }
      if(presentation!==null&&c.op===0x54&&blank(c)&&c.argShort>=0&&["lives","objects"].includes(a.category)){
        const supplied=Object.hasOwn(actorDirections,a.id);
        const atFreshEntry=a.initializationAdmissionPhase!==undefined&&a.pc===0&&a.functionId===null&&phases===a.initializationAdmissionPhase;
        const direction=supplied?actorDirections[a.id]:atFreshEntry?a.freshPlacementDirection:undefined;
        if(direction===undefined){
          stop(a,"missing-actor-direction");return;
        }
        // At fresh lives allocation the native direction is copied from the
        // placement. Permit that hypothesis only on the first instruction.
        a.actorContext={storedDirection:direction,savedEventIndex:c.argShort!==0?c.argShort:a.actorContext?.savedEventIndex??null,
          eventIndex:c.argShort};
        project(a,c,"actor-event-context",{...a.actorContext,directionSource:supplied?"explicit-offline-direction":"hypothetical-fresh-native-placement"});
        advance();continue;
      }
      if(mapCatalog!==null&&[0x08,0xec].includes(c.op)&&c.trailingZero&&c.argByte===0&&c.arg2===0){
        if(!narrative){stop(a,"requires-map-variable-state");return;}
        if(a.category!=="map"){stop(a,"requires-map-action-context");return;}
        if(c.op===0x08&&c.argShort!==0||c.op===0xec&&c.arg1!==0){
          stop(a,"invalid-map-operands");return;
        }
        const input=c.op===0xec?narrative.readScalar(c.argShort):{kind:"value",value:c.arg1};
        if(input.kind==="blocked"){
          stop(a,input.reason);Object.assign(boundary,{variable:input.variable,variableId:input.variableId});return;
        }
        const target=resolveConcurrentMap(input.value,mapCatalog,narrative,postgame);
        if(target.reason){
          stop(a,target.reason);Object.assign(boundary,target);return;
        }
        if(c.op===0xec){
          project(a,c,"map-entry-request",{...target,variable:input.variable,requiresEntityCancellation:true});
          stop(a,"requires-map-entry-runtime");Object.assign(boundary,target);return;
        }
        // Never carry live entity actions across a reset. The opt-in
        // state-5 subset keeps both map contexts intact and projects only
        // the reset of the very same verified raw and adjusted map.
        const nested=isolatedSubstation(a)&&target.rawMapId===a.groundContext.currentMapId&&
          target.adjustedMapId===a.groundContext.scriptMapId&&
          sceneCatalog?.some(h=>h.headerOffset===target.headerOffset&&h.sectors.some(s=>s.group===0&&s.sector===0));
        if(actors.length!==1||!nested&&(a.secondary!==null||a.groundContext!==null)){
          stop(a,"requires-map-selection-runtime");return;
        }
        const change=narrative.selectMap(target.rawMapId,target.placeId,c.offset);
        if(change.kind==="blocked"){stop(a,change.reason);return;}
        project(a,c,"map-selection",{...target,initialSelection:{group:0,sector:0,categories:["lives","objects"]},
          requiresEntityReset:true,changes:change.changes,...(nested?{substationProjection:true,entitiesNotExecuted:!nestedReplay,partialActorReplay:nestedReplay}: {})});
        a.projectedMap=target;
        if(replayEntries.some(e=>e.binding.selectionKind==="map-default"&&e.binding.selectionOffset===c.offset)){
          const header=sceneCatalog.find(h=>h.headerOffset===target.headerOffset);
          const sector=header?.sectors.find(s=>s.group===0&&s.sector===0);
          const selection=sector?{group:0,sector:0,entities:{lives:sector.entities.lives,objects:sector.entities.objects}}:null;
          if(!admitInitialization(a,c,"map-default",selection,target.headerOffset))return;
        }
        advance();continue;
      }
      if(sceneCatalog!==null&&c.op>=0x0c&&c.op<=0x10){
        // Native entity SELECT is not restricted to the map action. Only
        // permit an admitted actor to project another sector under an explicit
        // non-replacement hypothesis. New entities are not allocated or run.
        if(a.category!=="map"){
          const entry=replayEntries.find(e=>e.actor===a&&e.admission!==null);
          const parent=actors.find(x=>x.category==="map");
          const selected=parent?.projectedMap;
          if(!entry||!selected||entry.binding.headerOffset!==selected.headerOffset||
            nestedReplay&&(!nestedReplayEntered||nestedReplayRestored)){
            stop(a,"requires-entity-selection-runtime");return;
          }
          const header=sceneCatalog.find(h=>h.headerOffset===selected.headerOffset);
          const selection=resolveConcurrentEntitySelection(c,header,a.scriptScope);
          if(selection.reason){stop(a,selection.reason);Object.assign(boundary,selection);return;}
          const conflicts=replayEntries.filter(e=>e.admission!==null&&e.actor.status!=="deleted"&&
            (selection.entities[e.binding.category]??[]).some(record=>
              record.offset===e.binding.actorOffset||record.kind===e.binding.actorKindRaw)).map(e=>e.actor.id);
          const evidence={headerOffset:selected.headerOffset,mapId:selected.adjustedMapId,
            group:selection.group,sector:selection.sector,entities:selection.entities,conflictingActors:conflicts};
          if(conflicts.length){
            stop(a,"requires-actor-replacement-runtime");Object.assign(boundary,evidence);return;
          }
          const key=actorSelectionKey({actionId:a.id,offset:c.offset,phase:phases});
          const sample=actorSelectionSamples.get(key);
          if(!sample){stop(a,"requires-actor-selection-observation");Object.assign(boundary,evidence);return;}
          if(sample.headerOffset!==selected.headerOffset||sample.group!==selection.group||sample.sector!==selection.sector){
            stop(a,"actor-selection-observation-mismatch");Object.assign(boundary,evidence);return;
          }
          actorSelectionSamples.delete(key);
          project(a,c,"actor-entity-selection",{...selection,headerOffset:selected.headerOffset,
            mapId:selected.adjustedMapId,requiresEntityCreation:true,entitiesNotExecuted:true,
            preservesModeledActorsHypothesis:true,nativeAllocationUnverified:true});
          advance();continue;
        }
        const nested=isolatedSubstation(a)&&a.projectedMap?.rawMapId===a.groundContext.currentMapId&&
          a.projectedMap?.adjustedMapId===a.groundContext.scriptMapId;
        if(a.category!=="map"||actors.length!==1&&initializationReplay===null||!nested&&(a.secondary!==null||a.groundContext!==null)){
          stop(a,"requires-entity-selection-runtime");return;
        }
        if(!a.projectedMap){stop(a,"missing-selected-map");return;}
        const header=sceneCatalog.find(h=>h.headerOffset===a.projectedMap.headerOffset);
        const selection=resolveConcurrentEntitySelection(c,header,a.scriptScope);
        if(selection.reason){stop(a,selection.reason);Object.assign(boundary,selection);return;}
        project(a,c,"entity-selection",{...selection,headerOffset:a.projectedMap.headerOffset,
          mapId:a.projectedMap.adjustedMapId,requiresEntityCreation:true,...(nested?{substationProjection:true,entitiesNotExecuted:!nestedReplay,partialActorReplay:nestedReplay}:{})});
        if(!admitInitialization(a,c,"explicit-entities",selection,a.projectedMap.headerOffset))return;
        advance();continue;
      }
      if(presentation!==null&&c.op===0x2d&&c.trailingZero&&c.arg2===0&&
        [7,9].includes(c.argByte)&&c.argShort>=0&&c.argShort<10&&
        (c.argByte===7?c.arg1===0&&a.category==="lives":c.arg1>=0&&c.arg1<=32767)){
        // Mode 7 formats the action's primary lives reference; mode 9
        // resolves an actor kind, falling back to the species argument.
        // The actual formatted value depends on runtime actor data.
        project(a,c,"text-format-context",{slot:c.argShort,mode:c.argByte,
          source:c.argByte===7?"primary-action-lives-reference":"actor-kind-or-species-fallback",
          ...(c.argByte===9?{actorKindRaw:c.arg1}:{}),requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0x2e&&c.trailingZero&&c.argShort>=0&&c.argShort<10&&c.arg1>=-128&&c.arg1<=127&&c.arg2===0){
        project(a,c,"portrait-info",{slot:c.argShort,expressionRaw:c.arg1,flagsRaw:c.argByte,requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0x2f&&c.trailingZero&&c.argByte===0&&c.argShort>=0&&c.argShort<10&&
        c.arg1>=-32768&&c.arg1<=32767&&c.arg2>=-32768&&c.arg2<=32767){
        if(waitingTextbox!==null||waitingService!==null){stop(a,"requires-shared-textbox-runtime");return;}
        project(a,c,"portrait-position-delta",{slot:c.argShort,deltaXRaw:c.arg1,deltaYRaw:c.arg2,
          handler:"ScriptSetPortraitPosDelta",requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&[0x30,0x31].includes(c.op)&&blank(c)&&c.argShort===0){
        if(waitingTextbox!==null||waitingService!==null){stop(a,"requires-shared-textbox-runtime");return;}
        project(a,c,"clear-textbox",{variant:c.op===0x30?"ScriptClearTextbox":"ScriptClearTextbox2",requiresTextboxRuntime:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0xcf&&c.trailingZero&&c.arg2===0){
        if(!narrative){stop(a,"requires-conditional-message-state");return;}
        const v=narrative.readScalar(c.argShort);
        if(v.kind==="blocked"){stop(a,v.reason);Object.assign(boundary,{variable:v.variable,variableId:v.variableId});return;}
        if(v.value<0){stop(a,"unsupported-negative-message-discriminant");return;}
        let i=a.pc+1;
        const matched=[],fallback=[];
        for(;a.commands[i]?.op===0xd0;i++)if(a.commands[i].argShort===v.value)matched.push(i);
        for(;a.commands[i]?.op===0xd1;i++)fallback.push(i);
        if(a.commands[i]?.op===0xd0){stop(a,"invalid-conditional-message-chain");return;}
        const selected=matched.length?matched:fallback;
        trace.push({phase:phases,actionId:a.id,kind:"conditional-message-selection",offset:c.offset,
          variable:v.variable,discriminant:v.value,selectedOffsets:selected.map(j=>a.commands[j].offset),
          fallback:matched.length===0&&fallback.length>0,active:false});
        if(!selected.length){a.pc=i;continue;}
        a.conditionalMessage={owner:c,indices:selected,end:i,index:0};
        a.pc=selected[0];continue;
      }
      const conditional=a.conditionalMessage&&[0xd0,0xd1].includes(c.op)&&
        a.conditionalMessage.indices[a.conditionalMessage.index]===a.pc?a.conditionalMessage:null;
      if(presentation!==null&&(conditional||c.op>=0x32&&c.op<=0x39&&c.argByte===0&&c.arg1===0&&c.arg2===0)){
        const message=c.backgroundMessage;
        if(!["validated-five-language-block","validated-five-language-structural-block"].includes(message?.status)||
          conditional&&message.conditionalOwner!==conditional.owner.offset){
          stop(a,c.op===0x39?"unverified-background-message":"unverified-native-message");return;
        }
        const mayWait=c.op!==0x39||c.argShort>=0;
        const messageType=conditional?"conditional":["instant","quiet","npc","letter","overheard","background-press","background-press-2","background-auto"][c.op-0x32];
        project(a,c,c.op===0x39?"background-message":"native-message",{...message,argumentRaw:conditional?conditional.owner.arg1:c.argShort,
          ...(conditional?{formatModeRaw:conditional.owner.argByte,discriminantCase:c.op===0xd0?c.argShort:null}:{}),
          messageType,requiresTextboxRuntime:true,mayWaitForTextboxClose:mayWait});
        if(waitingTextbox!==null||waitingService!==null){stop(a,"requires-shared-textbox-runtime");return;}
        const key=messageKey({actionId:a.id,offset:c.offset,phase:phases});
        const sample=messageSamples.get(key);
        if(!sample){stop(a,"requires-message-runtime");return;}
        const waits=sample.printed&&mayWait&&sample.textboxOpen;
        if(waits&&sample.closeNotifiedPhase===undefined){
          stop(a,"missing-textbox-close-notification");return;
        }
        messageSamples.delete(key);
        trace.push({phase:phases,actionId:a.id,kind:"message-observation",offset:c.offset,
          printed:sample.printed,textboxOpen:sample.textboxOpen,source:"explicit-offline-sample"});
        if(conditional){
          conditional.index++;
          a.pc=conditional.indices[conditional.index]??conditional.end;
          if(conditional.index===conditional.indices.length)a.conditionalMessage=null;
        }else advance();
        if(!conditional&&sample.printed&&mayWait&&!sample.textboxOpen){
          if(!resolve(a,0))return;
        }
        if(waits){
          waitingTextbox=a.id;a.status="waiting-message";
          a.messageWait={command:c,closeNotifiedPhase:sample.closeNotifiedPhase};
          return;
        }
        continue;
      }
      if(presentation!==null&&(isBerryReward(c)||c.trailingZero&&c.argShort===0&&c.arg1===0&&c.arg2===0&&
        (c.op===0x3b&&[1,9].includes(c.argByte)||c.op===0x3c&&c.argByte===34))){
        if(waitingService!==null||waitingTextbox!==null){stop(a,"requires-shared-service-runtime");return;}
        if(c.op===0x3c&&c.argByte===34&&!narrative){stop(a,"requires-service-narrative-state");return;}
        const key=serviceKey({actionId:a.id,offset:c.offset,phase:phases}),sample=serviceSamples.get(key);
        if(!sample){
          stop(a,"missing-native-service-observation");
          if(isBerryReward(c))Object.assign(boundary,{serviceId:44,itemId:c.arg1,receiptMode:c.arg2});
          return;
        }
        if(sample.opcode!==c.op||sample.serviceId!==c.argByte||
          isBerryReward(c)&&(sample.itemId!==c.arg1||sample.receiptMode!==c.arg2)){
          stop(a,"service-observation-kind-mismatch");return;
        }
        serviceSamples.delete(key);
        project(a,c,"native-service-request",{serviceId:c.argByte,
          handler:c.op===0x3b?"sub_80A14E8":"ScriptSpecialTextHandler",
          completedPhase:sample.completedPhase,
          ...(isBerryReward(c)?{operationNative:"receive-item",itemId:c.arg1,receiptMode:c.arg2,quantity:1,
            destination:sample.destination,inventoryMutation:false}:{}),
          externalSideEffectsUnmodeled:true,requiresRuntimeResolution:true});
        const m={command:c,sample};advance();
        if(sample.completedPhase>phases){waitingService=a.id;a.status="waiting-service";a.serviceWait=m;return;}
        if(!finishService(a,m))return;
        continue;
      }
      if(presentation!==null&&c.op===0x56&&c.trailingZero&&c.argByte===0&&c.arg2===0&&
        c.arg1>=-32768&&c.arg1<=32767&&["lives","objects","effects"].includes(a.category)){
        project(a,c,"sprite-parameter-request",{handler:"func38",parameterRaw:c.arg1,
          parameterNative:c.arg1===0?448:c.arg1,secondaryRaw:c.argShort,
          secondaryUsed:a.category==="lives",requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0x97&&c.trailingZero&&c.argByte===0&&c.argShort>=0){
        if(waitingEffect!==null){stop(a,"requires-shared-effect-runtime");return;}
        project(a,c,"effect-parameter-request",{handler:"sub_809D124",parameterRaw:c.argShort,
          arg1:c.arg1,arg2:c.arg2,requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0xbb&&c.trailingZero&&c.argShort>=0&&c.arg1===0&&c.arg2===0){
        if(!Object.hasOwn(questResults,String(c.argShort))){stop(a,"missing-quest-observation");return;}
        const taken=questResults[c.argShort];
        if(taken&&!a.labels.has(c.argByte)){stop(a,"missing-local-label");return;}
        trace.push({phase:phases,actionId:a.id,kind:"quest-predicate",offset:c.offset,questId:c.argShort,
          taken,label:c.argByte,source:"explicit-offline-quest-observation",active:false});
        if(taken)a.pc=a.labels.get(c.argByte);else advance();
        continue;
      }
      if(presentation!==null&&c.op===0x99&&blank(c)&&c.argShort===0&&["lives","objects","effects"].includes(a.category)){
        if(waitingEffect!==null){stop(a,"requires-shared-effect-runtime");return;}
        project(a,c,"effect-position-request",{handler:"sub_809D158",referenceType:{lives:1,objects:2,effects:3}[a.category],
          requiresRuntimeResolution:true});
        advance();continue;
      }
      if(presentation!==null&&c.op===0xe2&&blank(c)&&c.argShort>=0){
        const key=soundKey({actionId:a.id,offset:c.offset,phase:phases}),sample=soundSamples.get(key);
        if(!sample){stop(a,"missing-native-sound-observation");return;}
        if(sample.soundId!==c.argShort){stop(a,"sound-observation-id-mismatch");return;}
        soundSamples.delete(key);
        project(a,c,"sound-completion-wait",{soundId:c.argShort,completedPhase:sample.completedPhase,
          nativePollLimit:3600,requiresRuntimeResolution:true});
        advance();
        if(sample.completedPhase>phases){a.status="waiting-sound";a.soundWait={command:c,...sample};return;}
        trace.push({phase:phases,actionId:a.id,kind:"sound-resume",offset:c.offset,soundId:c.argShort,active:false});
        continue;
      }
      if(presentation!==null&&c.op===0x70&&c.trailingZero&&c.argByte===0&&c.arg2===0&&
        c.argShort>0&&c.arg1>=-8388608&&c.arg1<=8388607&&["lives","objects"].includes(a.category)){
        const key=motionKey({actionId:a.id,offset:c.offset,phase:phases}),sample=motionSamples.get(key);
        if(!sample){stop(a,"missing-native-motion-observation");return;}
        if(sample.outcome!=="height-reached"){stop(a,"motion-observation-kind-mismatch");return;}
        motionSamples.delete(key);
        project(a,c,"height-motion-request",{targetHeightRaw:c.arg1,targetHeightFixed:c.arg1*256,
          speedFixed:c.argShort,completedPhase:sample.completedPhase,outcome:sample.outcome,requiresRuntimeResolution:true});
        advance();
        if(sample.completedPhase>phases){a.status="waiting-motion";a.motionWait={command:c,completedPhase:sample.completedPhase,outcome:sample.outcome};return;}
        trace.push({phase:phases,actionId:a.id,kind:"motion-resume",offset:c.offset,outcome:sample.outcome,active:false});
        continue;
      }
      if(presentation!==null&&[0xdd,0xde].includes(c.op)&&blank(c)&&c.argShort===0&&["lives","objects","effects"].includes(a.category)){
        const sample=motionSamples.get(motionKey({actionId:a.id,offset:c.offset,phase:phases}));
        if(!sample){stop(a,"missing-native-motion-observation");return;}
        const directionCheck=c.op===0xdd;
        if(sample.outcome!==(directionCheck?"direction-sprite-idle":"sprite-idle")){stop(a,"motion-observation-kind-mismatch");return;}
        motionSamples.delete(motionKey(sample));
        project(a,c,directionCheck?"direction-sprite-idle-wait":"sprite-idle-wait",{handler:directionCheck?"func4C_spriteRelatedCheck":"func50_spriteRelated",completedPhase:sample.completedPhase,
          outcome:sample.outcome,requiresRuntimeResolution:true});
        advance();
        if(sample.completedPhase>phases){
          a.status="waiting-motion";a.motionWait={command:c,completedPhase:sample.completedPhase,outcome:sample.outcome};return;
        }
        trace.push({phase:phases,actionId:a.id,kind:"motion-resume",offset:c.offset,outcome:sample.outcome,active:false});
        continue;
      }
      if(presentation!==null&&c.trailingZero&&["lives","objects"].includes(a.category)&&
        ([0x62,0x6a].includes(c.op)&&c.argByte===0&&c.argShort>0&&Math.abs(c.arg1)<=32767&&Math.abs(c.arg2)<=32767||
         c.op===0x6b&&c.argByte===0&&c.argShort>0&&c.arg1>=0&&c.arg1<=32767&&c.arg2===0||
         c.op===0x91&&c.argShort>=0&&c.argShort<=255&&c.arg1>=0&&c.arg1<=7&&c.arg2===0||
         c.op===0x92&&c.argShort>=0&&c.argShort<=255&&c.arg1>=0&&c.arg1<=255&&c.arg2===0||
         [0x93,0x95].includes(c.op)&&c.argShort>=0&&c.argShort<=255&&c.arg1>=0&&c.arg1<=32767&&c.arg2===0)){
        const sample=motionSamples.get(motionKey({actionId:a.id,offset:c.offset,phase:phases}));
        if(!sample){stop(a,"missing-native-motion-observation");return;}
        const moving=[0x62,0x6a,0x6b].includes(c.op);
        if(moving?!["target-reached","movement-stopped"].includes(sample.outcome):sample.outcome!=="rotation-finished"){
          stop(a,"motion-observation-kind-mismatch");return;
        }
        motionSamples.delete(motionKey(sample));
        project(a,c,c.op===0x62?"relative-motion-request":c.op===0x6a?"relative-walk-request":c.op===0x6b?"ground-link-walk-request":c.op===0x95?"ground-link-rotation-request":c.op===0x93?"target-rotation-request":c.op===0x91?"absolute-rotation-request":"rotation-request",{
          ...([0x62,0x6a].includes(c.op)?{deltaX:c.arg1,deltaY:c.arg2,speedRaw:c.argShort}:c.op===0x6b?{groundLinkIdRaw:c.arg1,speedRaw:c.argShort,requiresGroundLink:true}:c.op===0x95?{groundLinkIdRaw:c.arg1,stepRaw:c.argShort,waitRaw:c.argByte,requiresGroundLink:true}:c.op===0x93?{targetKindRaw:c.arg1,stepRaw:c.argShort,waitRaw:c.argByte,usesTargetHitbox:true}:c.op===0x91?{targetDirectionRaw:c.arg1,stepRaw:c.argShort,waitRaw:c.argByte}:{rotationRaw:c.arg1,stepRaw:c.argShort,waitRaw:c.argByte}),
          completedPhase:sample.completedPhase,outcome:sample.outcome,requiresRuntimeResolution:true});
        advance();
        if(sample.completedPhase>phases){
          a.status="waiting-motion";a.motionWait={command:c,completedPhase:sample.completedPhase,outcome:sample.outcome};return;
        }
        trace.push({phase:phases,actionId:a.id,kind:"motion-resume",offset:c.offset,outcome:sample.outcome,active:false});
        continue;
      }
      if(presentation!==null&&c.op===0xbe&&c.trailingZero&&c.argShort===0&&c.arg1===0&&c.arg2===0){
        const key=starterKey({actionId:a.id,offset:c.offset,phase:phases});
        if(!starterSamples.has(key)){stop(a,"missing-starter-reference-observation");return;}
        const taken=starterSamples.get(key);
        if(taken&&!a.labels.has(c.argByte)){stop(a,"missing-local-label");return;}
        starterSamples.delete(key);
        trace.push({phase:phases,actionId:a.id,kind:"starter-reference-predicate",offset:c.offset,
          taken,label:c.argByte,source:"explicit-offline-primary-reference-observation",active:false});
        if(taken)a.pc=a.labels.get(c.argByte);else advance();
        continue;
      }
      if(presentation!==null&&c.op===0x9b&&blank(c)&&c.argShort>=0&&["lives","objects","effects"].includes(a.category)){
        if(waitingEffect!==null){stop(a,"requires-shared-effect-runtime");return;}
        const key=effectKey({actionId:a.id,offset:c.offset,phase:phases});
        const sample=effectSamples.get(key);
        if(!sample){stop(a,"missing-native-effect-observation");return;}
        const type={lives:1,objects:2,effects:3}[a.category];
        if(sample.referenceType!==type){stop(a,"effect-reference-category-mismatch");return;}
        effectSamples.delete(key);
        project(a,c,"native-effect-request",{handler:"sub_809D1A8",idleHandler:"sub_809D234",
          parameterRaw:c.argShort,actorIndex:sample.actorIndex,referenceType:sample.referenceType,
          idlePhase:sample.idlePhase,source:"explicit-offline-effect-observation",requiresRuntimeResolution:true});
        advance();
        if(sample.idlePhase>phases){
          waitingEffect=a.id;a.status="waiting-effect";a.effectWait={command:c,idlePhase:sample.idlePhase};
          return;
        }
        trace.push({phase:phases,actionId:a.id,kind:"effect-resume",offset:c.offset,source:"explicit-native-effect-idle-observation",active:false});
        continue;
      }
      const effect=narrative?.apply(c);
      if(effect){
        if(effect.kind==="blocked"){
          stop(a,effect.reason);
          Object.assign(boundary,{variable:effect.variable,variableId:effect.variableId});
          return;
        }
        trace.push({phase:phases,actionId:a.id,kind:"narrative-"+effect.kind,offset:c.offset,
          ...Object.fromEntries(Object.entries(effect).filter(([k])=>k!=="kind"))});
        if(effect.kind==="dispatch"){
          advance();
          if(!resolve(a,effect.value))return;
        }else if(effect.kind==="predicate"&&effect.taken){
          if(!a.labels.has(effect.label)){stop(a,"missing-local-label");return;}
          a.pc=a.labels.get(effect.label);
        }else advance();
        continue;
      }
      if(projectRescueFlow&&c.op===0x07&&c.trailingZero&&c.argByte===0&&c.argShort>=0&&c.arg2===0&&c.arg1>=-1&&c.arg1<96){
        if(a.category!=="map"||!narrative){stop(a,"requires-rescue-narrative-context");return;}
        if(waitingTextbox!==null||waitingService!==null){stop(a,"requires-shared-service-runtime");return;}
        const selected=c.arg1===-1?narrative.readNamedScalar("DUNGEON_ENTER"):{kind:"value",value:c.arg1};
        if(selected.kind==="blocked"){
          stop(a,selected.reason);Object.assign(boundary,{variable:selected.variable,variableId:selected.variableId});return;
        }
        const dungeonId=selected.value;
        if(dungeonId<-1||dungeonId>=96){stop(a,"invalid-rescue-dungeon-id");return;}
        if(c.arg1!==-1||dungeonId===-1){
          const write=narrative.writeNamedScalar("DUNGEON_ENTER",dungeonId,c.offset);
          if(write.kind==="blocked"){stop(a,write.reason);Object.assign(boundary,{variable:write.variable});return;}
          trace.push({phase:phases,actionId:a.id,kind:"narrative-write",offset:c.offset,changes:write.changes,active:false});
        }
        if(dungeonId===-1){
          // Native cancellation resets the dungeon setup separately and
          // resolves -1. Only the script variable and branch are projected.
          project(a,c,"dungeon-entry-cancelled",{dungeonId,result:-1,requiresDungeonSetupReset:true,requiresRuntimeResolution:true});
          advance();if(!resolve(a,-1))return;continue;
        }
        project(a,c,"dungeon-requirements-request",{dungeonId,transitionRaw:c.argShort,requiresRuntimeResolution:true});
        stop(a,"requires-dungeon-requirements-runtime");Object.assign(boundary,{dungeonId});return;
      }
      if(projectRescueFlow&&c.op===0x1f&&blank(c)&&c.argShort===0){
        if(a.category!=="map"||!narrative){stop(a,"requires-rescue-narrative-context");return;}
        const selected=narrative.readNamedScalar("DUNGEON_ENTER");
        if(selected.kind==="blocked"){stop(a,selected.reason);Object.assign(boundary,{variable:selected.variable});return;}
        const dungeonId=selected.value;
        if(dungeonId<0||dungeonId>=96){stop(a,"invalid-rescue-dungeon-id");Object.assign(boundary,{dungeonId});return;}
        const visited=narrative.readNamedBit("DUNGEON_ENTER_LIST",dungeonId);
        if(visited.kind==="blocked"){stop(a,visited.reason);Object.assign(boundary,{variable:visited.variable,variableId:visited.variableId,dungeonId});return;}
        const visit=visited.value===0?"first":"repeat";
        const key=rescueKey({actionId:a.id,offset:c.offset,phase:phases}),sample=rescueSamples.get(key);
        if(!sample){stop(a,"missing-native-rescue-selection-observation");Object.assign(boundary,{dungeonId,visit});return;}
        if(sample.dungeonId!==dungeonId){stop(a,"rescue-selection-dungeon-mismatch");return;}
        rescueSamples.delete(key);
        const selectedFunction=visit==="first"?sample.firstVisitFunction:sample.repeatVisitFunction;
        const scheduled=sample.eventEligible&&selectedFunction!==-1;
        // The dungeon metadata and eligibility are caller observations,
        // not yet a verified B24P dungeon table. Do not execute either
        // the external rescue request or the observed function.
        project(a,c,scheduled?"rescue-event-request":"rescue-dungeon-request",{dungeonId,visit,selectedFunction,
          eventEligible:sample.eventEligible,source:"explicit-offline-rescue-selection-observation",
          requiresRuntimeResolution:true});
        stop(a,scheduled?"requires-rescue-event-runtime":"requires-dungeon-rescue-runtime");
        Object.assign(boundary,{dungeonId,visit,selectedFunction});return;
      }
      if(c.op===0x1b&&blank(c)&&c.argShort>=0){
        const g=a.groundContext;
        // GroundMap_ExecuteEvent(FALSE) installs a state-2 function, not
        // a call. This subset excludes backup restoration and other actors.
        if(a.category!=="map"||!g||actors.length!==1||initializationReplay!==null&&(!nestedReplay||nestedReplayEntered)){
          stop(a,"requires-scheduled-map-action-context");return;
        }
        if(g.state!==2||a.secondary!==null){stop(a,"invalid-scheduled-event-context-state");return;}
        const target=registry.get(c.argShort);
        if(!target){stop(a,"missing-scheduled-function-target");return;}
        trace.push({phase:phases,actionId:a.id,kind:"scheduled-function-replacement",offset:c.offset,
          target:c.argShort,discardedCaller:a.savedCaller!==null,active:false});
        a.commands=target.commands;a.labels=target.labels;a.pc=0;a.functionId=c.argShort;
        a.savedCaller=null;a.scriptScope=null;a.groundContext={...g,group:-1,sector:-1};
        continue;
      }
      if(c.op===0x1e&&c.arg2===0&&c.trailingZero){
        const g=a.groundContext;
        if(a.category!=="map"||!g){stop(a,"requires-map-action-context");return;}
        if(g.state!==2||a.secondary!==null){stop(a,"invalid-substation-context-state");return;}
        const map=c.arg1===-1?g.currentMapId:c.arg1;
        const group=c.argShort<0?g.group:c.argShort;
        const rawSector=(c.argByte<<24)>>24;
        const sector=rawSector<0?g.sector:rawSector;
        if(!mapId(map)||!groupId(group)||!sectorId(sector)){
          stop(a,"unresolved-substation-operands");return;
        }
        let adjusted=map;
        if(mapCatalog!==null&&narrative!==null){
          const binding=resolveConcurrentMap(map,mapCatalog,narrative,postgame);
          if(binding.reason){stop(a,binding.reason);Object.assign(boundary,binding);return;}
          adjusted=binding.adjustedMapId;
        }else if(adjustedMaps.has(map)){
          stop(a,"requires-map-adjustment-or-transition");return;
        }
        if(map!==g.currentMapId||adjusted!==g.scriptMapId){
          stop(a,"requires-map-adjustment-or-transition");return;
        }
        const target=stationRegistry.get(stationKey(adjusted,group,sector));
        if(!target){stop(a,"missing-substation-target");return;}
        if(nestedReplay){
          if(nestedReplayEntered||target.commands[0].offset!==replayStationOffset){
            stop(a,"requires-requested-substation-replay");return;
          }
          nestedReplayEntered=true;
        }
        a.secondary={commands:a.commands,labels:a.labels,pc:a.pc+1,functionId:a.functionId,
          savedCaller:a.savedCaller,groundContext:g,scriptScope:a.scriptScope};
        q.attach(a.id,"secondary");
        a.commands=target.commands;a.labels=target.labels;a.pc=0;a.functionId=null;
        a.savedCaller=null;a.groundContext={...g,state:5,group,sector};a.scriptScope={group,sector};
        trace.push({phase:phases,actionId:a.id,kind:"enter-substation",offset:c.offset,
          map,adjustedMap:adjusted,group,sector,continuationOffset:a.secondary.commands[a.secondary.pc]?.offset??null});
        continue;
      }
      if([0xe6,0xe7,0xe8,0xe9].includes(c.op)&&blank(c)&&c.argShort>=0){
        const local=c.op===0xe6||c.op===0xe7;
        const call=c.op===0xe6||c.op===0xe8;
        const destination=local?a.labels.get(c.argShort):registry.get(c.argShort);
        if(destination===undefined){stop(a,local?"missing-local-label":"missing-function-target");return;}
        if(call){
          const overwritten=a.savedCaller!==null;
          a.savedCaller={commands:a.commands,labels:a.labels,pc:a.pc+1,functionId:a.functionId};
          trace.push({phase:phases,actionId:a.id,kind:"save-caller",offset:c.offset,overwritten});
        }
        trace.push({phase:phases,actionId:a.id,kind:local?"transfer-label":"transfer-function",
          offset:c.offset,target:c.argShort,call});
        if(local)a.pc=destination;
        else {
          a.commands=destination.commands;a.labels=destination.labels;
          a.functionId=c.argShort;a.pc=0;
        }
        continue;
      }
      if(c.op===0xed&&blank(c)&&c.argShort===0){
        a.savedCaller=null;
        trace.push({phase:phases,actionId:a.id,kind:"reset-caller",offset:c.offset});
        advance();continue;
      }
      if(c.op===0xee&&blank(c)&&c.argShort===0&&a.savedCaller!==null){
        const saved=a.savedCaller;
        a.savedCaller=null;
        Object.assign(a,saved);
        trace.push({phase:phases,actionId:a.id,kind:"return-direct",offset:c.offset,
          continuationOffset:a.commands[a.pc]?.offset??null,functionId:a.functionId});
        continue;
      }
      if(presentation!==null&&c.op===0x8b&&c.trailingZero&&c.arg1===0&&c.arg2===0&&
        c.argShort>=0&&c.argShort<=7&&["lives","objects"].includes(a.category)){
        a.actorContext={...a.actorContext,storedDirection:c.argShort};
        project(a,c,"set-direction-wait",{direction:c.argShort,ticks:c.argByte,requiresRuntimeResolution:true});
        advance();
        if(c.argByte>0){a.remaining=c.argByte-1;a.status="waiting-ticks";return;}
        continue;
      }
      if(c.op===0xdb&&blank(c)&&c.argShort>=0){
        trace.push({phase:phases,actionId:a.id,kind:"wait",offset:c.offset,ticks:c.argShort});
        advance();
        // HandleAction processes ESC_RET_02 immediately after DB. A
        // positive counter consumes its first decrement in this phase.
        if(c.argShort>0){a.remaining=c.argShort-1;a.status="waiting-ticks";return;}
        continue;
      }
      if([0xe3,0xe4,0xe5].includes(c.op)&&validCue(c.argShort)&&
        c.arg1===0&&c.arg2===0&&c.trailingZero&&(c.op===0xe5||c.argByte===0)){
        const kind=c.op===0xe3?"await-cue":c.op===0xe4?"alert-cue":"conditional-cue";
        trace.push({phase:phases,actionId:a.id,kind,offset:c.offset,cue:c.argShort,
          ...(c.op===0xe5?{result:c.argByte}:{})});
        advance();
        if(c.op===0xe4){q.alertCue(a.id,c.argShort);continue;}
        if(c.op===0xe3)q.awaitCue(a.id,c.argShort);
        else q.awaitConditionalCue(a.id,c.argShort,c.argByte);
        a.status="waiting-cue";return;
      }
      if([0xee,0xef].includes(c.op)&&blank(c)&&c.argShort===0&&a.secondary!==null){
        const saved=a.secondary;
        if(nestedReplay)nestedReplayRestored=true;
        a.secondary=null;
        Object.assign(a,saved);
        q.detach(a.id,"secondary");
        trace.push({phase:phases,actionId:a.id,kind:"restore-secondary",offset:c.offset,
          continuationOffset:a.commands[a.pc]?.offset??null,state:a.groundContext.state,
          resumesNextPhase:true});
        return;
      }
      if(c.op===0xf1&&blank(c)&&c.argShort===0&&["lives","objects","effects"].includes(a.category)){
        // Native END_DELETE yields ESC_RET_04; the owning entity loop
        // deletes the action. Global pending cue flags survive deletion.
        a.status="deleted";
        a.savedCaller=null;
        if(a.secondary!==null){q.detach(a.id,"secondary");a.secondary=null;}
        trace.push({phase:phases,actionId:a.id,kind:"deleted",offset:c.offset,active:false});
        advance();q.detach(a.id);return;
      }
      if([0xee,0xef,0xf0].includes(c.op)&&blank(c)&&c.argShort===0){
        a.status=c.op===0xf0?"halted":"returned";
        a.savedCaller=null;
        trace.push({phase:phases,actionId:a.id,kind:a.status,offset:c.offset});
        advance();q.detach(a.id);return;
      }
      stop(a,"unsupported-native-instruction");return;
    }
    stop(a,"instruction-budget-exhausted");
  }
  let status="phase-budget-exhausted";
  for(;phases<maxPhases;){
    for(const a of actors){run(a);if(boundary)break;}
    if(boundary){status="blocked";break;}
    const delivery=q.unlock();
    trace.push({phase:phases,kind:"unlock",delivered:delivery.delivered,discarded:delivery.discarded});
    phases++;
    if(actors.every(done)){
      status=actors.some(a=>a.secondary!==null)?"halted-with-secondary-context":"completed";break;
    }
    const snapshot=q.snapshot();
    if(actors.every(a=>done(a)||a.status==="waiting-cue")&&
      !snapshot.contexts.some(c=>c.ready!==null)){
      status="unresolved-cue-wait";break;
    }
  }
  return {status,active:false,phases,instructions,boundary,trace,audioProjections,presentationProjections,
    actors:actors.map(a=>({id:a.id,category:a.category,status:a.status,pc:a.pc,
      nextOffset:a.commands[a.pc]?.offset??null,remaining:a.remaining,functionId:a.functionId,
      groundContext:a.groundContext,actorContext:a.actorContext??null,projectedMap:a.projectedMap??null,scriptScope:a.scriptScope,secondary:a.secondary===null?null:{
        state:a.secondary.groundContext.state,continuationOffset:a.secondary.commands[a.secondary.pc]?.offset??null},
      savedCaller:a.savedCaller===null?null:{functionId:a.savedCaller.functionId,
        continuationOffset:a.savedCaller.commands[a.savedCaller.pc]?.offset??null}})),
    coordinator:q.snapshot(),narrativeState:narrative?.snapshot()??null,
    initializationReplay:initializationReplay===null?null:{admission:groupedReplay?null:replayAdmissions[0]??null,
      admissions:replayAdmissions,requestedBindings:replayEntries.length,allAdmitted:replayAdmissions.length===replayEntries.length,
      nestedSubstation:nestedReplay?{stationOffset:replayStationOffset,entered:nestedReplayEntered,restored:nestedReplayRestored}:null,
      completeScene:false,active:false},
    note:"Offline caller-supplied action order within each category; function and station targets supplied explicitly by caller; same-map B24P state-2/state-5 subset only. Optional isolated narrative state and presentation intent projections; visual waits require explicit phase samples, actor context requires supplied direction or the explicit fresh-placement hypothesis at entry; optional initialization replay groups use projected placement order and remain partial-scene hypotheses, not native allocation; no audio playback, real actor spawning, external completion, actual map transitions, restoration callbacks or runtime activation."};
}
