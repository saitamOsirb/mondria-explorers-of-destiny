// Renderer-independent diagnostic contract, never a campaign script.
// Source geometry is the existing corroborated ROM scope, not a second map table.
const terminal=new Map([["station","returned"],["actor:0","halted"],["actor:34","halted"],["actor:53","deleted"],["actor:54","deleted"]]);
const kinds=new Set(["audio-projection","presentation-projection","wait","await-cue","alert-cue","cue-resume","message-observation","message-resume","motion-resume","service-resume","visual-idle-confirmed","conditional-message-selection","save-caller","transfer-function","return-direct","deleted","halted","returned"]);
const key=(id,offset)=>id+":"+offset;
export function buildReunionPresentationPlan(scope,replay){
 const r=replay?.result;
 if(r?.status!=="completed"||r.boundary!==null||r.active!==false||r.coordinator?.pending?.length!==0||
  r.coordinator?.conditional?.length!==0||r.coordinator?.contexts?.length!==0||r.coordinator?.dirty!==false||
  r.actors?.length!==terminal.size||[...terminal].some(([id,status])=>!r.actors.some(a=>a.id===id&&a.status===status&&a.nextOffset===null)))
  throw Error("reunion replay is not terminal");
 const placements=scope.placements;
 if(!Array.isArray(placements)||placements.length!==4||[...terminal.keys()].slice(1).some(id=>!placements.some(p=>p.actionId===id))||
  placements.some(p=>!p.position||![p.position.xTiles,p.position.yTiles,p.position.xFlags,p.position.yFlags,p.directionRaw].every(Number.isInteger)))
  throw Error("missing corroborated placement");
 const references=scope.linkReferences;
 if(!Array.isArray(references)||references.length!==6||references.some(l=>l.matchesReference!==true||!l.axes||
  l.axes.x?.mode!=="fixed"||!Number.isInteger(l.axes.x.pixel)||l.axes.y?.mode!=="current-axis"||l.axes.y.pixel!==null))
  throw Error("unresolved GroundLink geometry");
 const links=new Map(references.map(l=>[key("actor:"+l.actorKind,l.commandOffset),l]));
 if(links.size!==references.length)throw Error("duplicate GroundLink reference");
 const events=[],usedLinks=new Set();
 let lastPhase=-1;
 for(const t of r.trace){
  if(!Number.isInteger(t.phase)||t.phase<lastPhase||t.phase>=r.phases)throw Error("invalid trace order");
  lastPhase=t.phase;
  if(t.kind==="unlock"){
   if(t.discarded.length)throw Error("discarded cue in reunion presentation");
   for(const delivery of t.delivered)events.push({sequence:events.length,phase:t.phase,kind:"cue-delivery",...delivery});
   continue;
  }
  if(!kinds.has(t.kind)||!terminal.has(t.actionId))throw Error("unmapped reunion event: "+t.kind);
  let groundLink=null;
  if(t.operation==="ground-link-walk-request"||t.operation==="ground-link-rotation-request"){
   const k=key(t.actionId,t.offset),l=links.get(k);
   if(!l||l.linkId!==t.groundLinkIdRaw||l.opcode!==t.opcode||usedLinks.has(k))throw Error("GroundLink event does not match reference");
   usedLinks.add(k);
   groundLink={id:l.linkId,axes:l.axes};
  }
  events.push({...t,sequence:events.length,...(groundLink?{groundLink}:{})});
 }
 if(usedLinks.size!==links.size)throw Error("incomplete GroundLink coverage");
 return {version:1,scene:"post-rescue-reunion",nativeMapId:183,group:3,sector:0,active:false,
  timingVerified:false,phaseUnit:"offline-simulation-phase",phases:r.phases,
  placements,events,terminalActors:r.actors.map(a=>({actionId:a.id,status:a.status})),
  note:"Diagnostic projection only. Raw ROM placement is not a rendered pixel anchor. Keep current-axis links dynamic. Event phases and completions are not native timing. No text, sprite/audio playback, inventory mutation or campaign activation."};
}
