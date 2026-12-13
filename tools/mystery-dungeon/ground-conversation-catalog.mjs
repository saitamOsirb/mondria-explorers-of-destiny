// Static conversation ownership and call graph; this is not a script interpreter.
// A placement is keyed by its native header, group, sector and record offset,
// never by species or logical map alias. References are not runtime reachability.
function groupByOffset(items){
  const index=new Map();
  for(const item of items??[]){
    if(!index.has(item.scriptOffset))index.set(item.scriptOffset,[]);
    index.get(item.scriptOffset).push(item);
  }
  return index;
}
export function buildGroundConversationCatalog(maps,actorScripts,actorInteractions,functions){
  const nodes=new Map();
  const functionByName=new Map((functions.table?.rows??[]).map(r=>[r.name,r]));
  function addNodes(inventory,interactions,calls,scope){
    const entries=new Map((interactions.entries??[]).map(e=>[e.scriptOffset,e]));
    const messages=groupByOffset(interactions.messages),choices=groupByOffset(interactions.choices),
      scenarios=groupByOffset(interactions.scenarios),callIndex=groupByOffset(calls),
      menus=groupByOffset(interactions.menus),services=groupByOffset(interactions.services);
    for(const script of inventory??[]){
      const offset=script.scriptOffset,entry=entries.get(offset),key=scope+":"+offset;
      const refs=items=>(items.get(offset)??[]).map(e=>({
        commandOffset:e.commandOffset,instruction:e.instruction,
        localized:e.localized?.status==="validated-five-language-block",
        spanishOffset:e.localized?.translations?.find(t=>t.language==="es")?.offset??null,
        speakerIdRaw:e.speakerIdRaw??null,labelRaw:e.labelRaw??null,kind:e.kind??null
      }));
      nodes.set(key,{key,scope,scriptOffset:offset,source:entry?.source??null,
        classification:entry?.classification??"unclassified",
        status:entry?"analyzed-candidate":script.spanCandidate?.status??script.status,
        functionIds:script.functionIds??[],uses:script.uses??[],
        messages:refs(messages),choices:refs(choices),
        menus:menus.get(offset)??[],services:services.get(offset)??[],
        scenarios:(scenarios.get(offset)??[]).map(e=>({commandOffset:e.commandOffset,instruction:e.instruction,
          argByte:e.argByte,argShort:e.argShort,arg1:e.arg1,arg2:e.arg2})),
        calls:(callIndex.get(offset)??[]).map(e=>({commandOffset:e.commandOffset,instruction:e.instruction,
          functionId:e.functionIdRaw,resolution:e.resolution,
          target:e.target?.scriptOffset!=null?"function:"+e.target.scriptOffset:null})),
        active:false});
    }
  }
  addNodes(actorScripts.scripts,actorInteractions,functions.callSites,"actor");
  addNodes(functions.scripts,functions.interactions??{},functions.sharedCallSites,"function");
  // Closure is deliberately a graph of references, not a sequence of spoken lines.
  // Stop on debug nodes and unverified spans; cycles and repeated targets terminate.
  const closures=new Map();
  function closure(root){
    if(closures.has(root))return closures.get(root);
    const seen=new Set(),missing=new Set(),debug=new Set(),pending=[root];
    let messages=0,choices=0,scenarioSites=0,unresolvedCalls=0,menuSites=0,serviceSites=0;
    const serviceKinds=new Set();
    while(pending.length){
      const key=pending.pop();if(seen.has(key))continue;seen.add(key);
      const node=nodes.get(key);
      if(!node||!node.source){missing.add(key);continue;}
      if(node.classification==="reference-debug-event-test"){debug.add(key);continue;}
      messages+=node.messages.filter(e=>e.localized).length;
      choices+=node.choices.filter(e=>e.localized).length;
      scenarioSites+=node.scenarios.length;
      menuSites+=node.menus.filter(m=>m.options.length).length;
      serviceSites+=node.services.length;
      for(const s of node.services)serviceKinds.add(s.serviceId);
      for(const call of node.calls){
        if(call.resolution==="verified-native-function-reference"&&call.target)pending.push(call.target);
        else unresolvedCalls++;
      }
    }
    const result={referencedNodes:[...seen].sort(),unavailableNodes:[...missing].sort(),
      excludedDebugNodes:[...debug].sort(),localizedMessageSites:messages,localizedChoiceSites:choices,
      scenarioSites,unresolvedCalls,menuSites,serviceSites,serviceKinds:[...serviceKinds].sort((a,b)=>a-b),reachability:"not-evaluated",active:false};
    closures.set(root,result);return result;
  }
  const placements=[];
  for(const map of maps)for(const group of map.groups)for(const sector of group.sectors)for(const live of sector.lives??[]){
    const slot=live.actorScripts?.find(s=>s.role==="conversation");
    let root=null,rootKind="unresolved-conversation",defaultFunctionId=null;
    if(slot?.status==="direct-script-reference"){
      root="actor:"+slot.scriptOffset;rootKind="direct-conversation";
    }else if(slot?.status==="reference-default-routine"){
      rootKind="native-default-conversation";
      const row=functionByName.get(slot.defaultRoutine);
      if(row?.scriptOffset!=null){root="function:"+row.scriptOffset;defaultFunctionId=row.id;}
    }
    const node=nodes.get(root),debug=node?.classification==="reference-debug-event-test";
    const references=root?closure(root):null;
    placements.push({placementKey:[map.headerOffset,group.group,sector.sector,live.offset].join(":"),
      map:map.id,headerOffset:map.headerOffset,group:group.group,sector:sector.sector,
      actorId:live.kind,sourceOffset:live.offset,actor:live.actor??null,position:live.position??null,
      selectionSiteCount:live.actorScenario?.selectionSiteCount??null,
      rootKind,root,defaultFunctionId,rootStatus:node?.status??"unavailable",
      classification:node?.classification??"unclassified",
      excludedFromNarrativeCandidates:debug, // normalized below
      references,active:false,activation:"not-evaluated"});
  }
  for(const p of placements)p.excludedFromNarrativeCandidates=Boolean(p.excludedFromNarrativeCandidates);
  const count=fn=>placements.filter(fn).length;
  return {status:"static-conversation-ownership",nodes:[...nodes.values()],placements,
    summary:{conversationPlacements:placements.length,
      conversationDirectRoots:count(p=>p.rootKind==="direct-conversation"),
      conversationDefaultRoots:count(p=>p.rootKind==="native-default-conversation"),
      conversationAnalyzedRoots:count(p=>p.rootStatus==="analyzed-candidate"),
      conversationUnavailableRoots:count(p=>p.rootStatus!=="analyzed-candidate"),
      conversationDebugPlacements:count(p=>p.excludedFromNarrativeCandidates),
      conversationDirectWithOwnMessages:count(p=>p.rootKind==="direct-conversation"&&!p.excludedFromNarrativeCandidates&&nodes.get(p.root)?.messages.some(m=>m.localized)),
      conversationDirectWithReferencedMessages:count(p=>p.rootKind==="direct-conversation"&&!p.excludedFromNarrativeCandidates&&p.references?.localizedMessageSites>0),
      conversationDirectWithReferencedChoices:count(p=>p.rootKind==="direct-conversation"&&!p.excludedFromNarrativeCandidates&&p.references?.localizedChoiceSites>0),
      conversationDirectWithReferencedMenus:count(p=>p.rootKind==="direct-conversation"&&!p.excludedFromNarrativeCandidates&&p.references?.menuSites>0),
      conversationDirectWithReferencedServices:count(p=>p.rootKind==="direct-conversation"&&!p.excludedFromNarrativeCandidates&&p.references?.serviceSites>0),
      conversationPlacementsWithMissingReferences:count(p=>p.references?.unavailableNodes.length>0||p.references?.unresolvedCalls>0),
      conversationGraphNodes:nodes.size,conversationGraphAnalyzedNodes:[...nodes.values()].filter(n=>n.source).length},
    note:"References point to private actor-interactions.json (actor scope) or actor-functions.json interactions (function scope). Counts are placement occurrences or distinct command sites within each reference closure, not unique dialogue strings or executed lines. Default INCOMPLETE_TALK is not a custom NPC conversation. Debug fingerprint is excluded from closure, unclassified does not imply safe narrative. No branches, speaker identities or activation are evaluated."};
}
