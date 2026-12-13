// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// event_flag.c (ScenarioCalc, ScriptVarScenarioBefore/Equal/After),
// include/constants/script_dungeon_id.h. Reference dungeon names are not
// native regional ID certification. This index is NOT a chronological replay.
const DUNGEON_REFERENCE=["SCRIPT_DUNGEON_TINY_WOODS","SCRIPT_DUNGEON_THUNDERWAVE_CAVE","SCRIPT_DUNGEON_MT_STEEL","SCRIPT_DUNGEON_3","SCRIPT_DUNGEON_SINISTER_WOODS","SCRIPT_DUNGEON_5","SCRIPT_DUNGEON_SILENT_CHASM","SCRIPT_DUNGEON_MT_THUNDER","SCRIPT_DUNGEON_MT_THUNDER_PEAK","SCRIPT_DUNGEON_GREAT_CANYON","SCRIPT_DUNGEON_LAPIS_CAVE","SCRIPT_DUNGEON_MT_BLAZE","SCRIPT_DUNGEON_MT_BLAZE_PEAK","SCRIPT_DUNGEON_FROSTY_FOREST","SCRIPT_DUNGEON_FROSTY_GROTTO","SCRIPT_DUNGEON_MT_FREEZE","SCRIPT_DUNGEON_MT_FREEZE_PEAK","SCRIPT_DUNGEON_MAGMA_CAVERN","SCRIPT_DUNGEON_MAGMA_CAVERN_PIT","SCRIPT_DUNGEON_SKY_TOWER","SCRIPT_DUNGEON_SKY_TOWER_SUMMIT","SCRIPT_DUNGEON_DUMMY","SCRIPT_DUNGEON_UPROAR_FOREST","SCRIPT_DUNGEON_HOWLING_FOREST","SCRIPT_DUNGEON_STORMY_SEA","SCRIPT_DUNGEON_SILVER_TRENCH","SCRIPT_DUNGEON_METEOR_CAVE","SCRIPT_DUNGEON_GREAT_CANYON_2","SCRIPT_DUNGEON_FIERY_FIELD","SCRIPT_DUNGEON_LIGHTNING_FIELD","SCRIPT_DUNGEON_NORTHWIND_FIELD","SCRIPT_DUNGEON_MT_FARAWAY","SCRIPT_DUNGEON_WESTERN_CAVE","SCRIPT_DUNGEON_NORTHERN_RANGE","SCRIPT_DUNGEON_PITFALL_VALLEY","SCRIPT_DUNGEON_BURIED_RELIC","SCRIPT_DUNGEON_WISH_CAVE","SCRIPT_DUNGEON_MT_FREEZE_2","SCRIPT_DUNGEON_MT_FREEZE_PEAK_2","SCRIPT_DUNGEON_MURKY_CAVE","SCRIPT_DUNGEON_DESERT_REGION","SCRIPT_DUNGEON_SOUTHERN_CAVERN","SCRIPT_DUNGEON_WYVERN_HILL","SCRIPT_DUNGEON_SOLAR_CAVE","SCRIPT_DUNGEON_DARKNIGHT_RELIC","SCRIPT_DUNGEON_GRAND_SEA","SCRIPT_DUNGEON_WATERFALL_POND","SCRIPT_DUNGEON_UNOWN_RELIC","SCRIPT_DUNGEON_JOYOUS_TOWER","SCRIPT_DUNGEON_FAR_OFF_SEA","SCRIPT_DUNGEON_PURITY_FOREST","SCRIPT_DUNGEON_ODDITY_CAVE","SCRIPT_DUNGEON_REMAINS_ISLAND","SCRIPT_DUNGEON_MARVELOUS_SEA","SCRIPT_DUNGEON_FANTASY_STRAIT","SCRIPT_DUNGEON_NORMAL_MAZE_2","SCRIPT_DUNGEON_FIRE_MAZE","SCRIPT_DUNGEON_WATER_MAZE","SCRIPT_DUNGEON_GRASS_MAZE","SCRIPT_DUNGEON_ELECTRIC_MAZE","SCRIPT_DUNGEON_ICE_MAZE","SCRIPT_DUNGEON_FIGHTING_MAZE","SCRIPT_DUNGEON_GROUND_MAZE","SCRIPT_DUNGEON_FLYING_MAZE","SCRIPT_DUNGEON_PSYCHIC_MAZE","SCRIPT_DUNGEON_POISON_MAZE_2","SCRIPT_DUNGEON_BUG_MAZE","SCRIPT_DUNGEON_ROCK_MAZE","SCRIPT_DUNGEON_GHOST_MAZE","SCRIPT_DUNGEON_DRAGON_MAZE","SCRIPT_DUNGEON_DARK_MAZE","SCRIPT_DUNGEON_STEEL_MAZE","SCRIPT_DUNGEON_TEAM_SHIFTY","SCRIPT_DUNGEON_TEAM_CONSTRICTOR","SCRIPT_DUNGEON_TEAM_HYDRO","SCRIPT_DUNGEON_TEAM_RUMBLEROCK","SCRIPT_DUNGEON_RESCUE_TEAM_2","SCRIPT_DUNGEON_RESCUE_TEAM_MAZE","SCRIPT_DUNGEON_ROCK_PATH","SCRIPT_DUNGEON_SNOW_PATH","SCRIPT_DUNGEON_80","SCRIPT_DUNGEON_81","SCRIPT_DUNGEON_82"];
const TRACK=/^SCENARIO_(SELECT|MAIN|SUB[1-9])$/;
function dungeonReference(id){
  return {idRaw:id,referenceName:DUNGEON_REFERENCE[id]??null,
    verification:"reference-script-dungeon-id-only"};
}
export function buildGroundScenarioIndex(entries,variableTable,functionTable){
  const tracks=new Map(),dungeonRequests=[],dungeonResults=[],unassignedScenarioSites=[];
  const byOffset=new Map();
  for(const row of functionTable?.rows??[]){
    if(!Number.isInteger(row.scriptOffset))continue;
    if(!byOffset.has(row.scriptOffset))byOffset.set(row.scriptOffset,[]);
    byOffset.get(row.scriptOffset).push({id:row.id,name:row.name});
  }
  for(const row of variableTable?.rows??[])if(TRACK.test(row.name)&&row.type===2&&row.arrayLength===2){
    tracks.set(row.name,{name:row.name,nativeId:row.id,states:new Map(),componentDispatches:[],
      advances:[],otherWrites:[],reads:[]});
  }
  for(const e of entries){
    if(e.classification==="reference-debug-event-test")continue;
    const identity={scope:e.scope,scriptOffset:e.scriptOffset,map:e.map??null,
      headerOffset:e.headerOffset??null,group:e.group??null,sector:e.sector??null,
      eventOffset:e.eventOffset??null,refOffset:e.refOffset??null,
      functions:byOffset.get(e.scriptOffset)??[],uses:e.uses??[],source:e.source??null,active:false};
    const site=q=>({...identity,commandOffset:q.commandOffset,opcode:q.opcode,
      argByte:q.argByte,argShort:q.argShort,arg1:q.arg1,arg2:q.arg2,kind:q.kind});
    const trackOf=q=>tracks.get(q.variable?.name);
    const state=(t,chapter,phase)=>{
      const key=chapter+":"+phase;
      if(!t.states.has(key))t.states.set(key,{chapter,phase,phaseWildcard:phase<0,
        assignments:[],conditions:[]});
      return t.states.get(key);
    };
    for(const q of e.effects??[]){
      const t=trackOf(q);
      if(q.opcode===0xa9){
        if(t&&Number.isInteger(q.arg1)&&q.arg1>=0&&q.arg1<=255&&Number.isInteger(q.arg2)&&q.arg2>=0&&q.arg2<=255)
          state(t,q.arg1,q.arg2).assignments.push({...site(q),operation:"scenario-calc",
            semantics:"reference-scenario-calc-may-have-additional-effects"});
        else unassignedScenarioSites.push({...site(q),reason:t?"unsupported-scenario-value":"unverified-scenario-variable"});
      }else if(q.opcode===0xaa){
        if(t)t.advances.push({...site(q),operation:"reference-current-phase-plus-one"});
        else unassignedScenarioSites.push({...site(q),reason:"unverified-scenario-variable"});
      }else if(t)t.otherWrites.push(site(q));
      if(q.opcode===0xab)dungeonResults.push({...site(q),dungeon:dungeonReference(q.arg1),
        resultRaw:q.argShort,meaning:"writes-DUNGEON_ENTER-and-DUNGEON_RESULT-not-proof-of-completion"});
    }
    for(const q of e.predicates??[]){
      const t=trackOf(q);
      if(q.opcode>=0xb8&&q.opcode<=0xba){
        if(t&&Number.isInteger(q.arg1)&&q.arg1>=0&&q.arg1<=255&&Number.isInteger(q.arg2)&&q.arg2<=255)
          state(t,q.arg1,q.arg2).conditions.push({...site(q),comparison:q.kind,
            phaseComparison:q.arg2<0?"chapter-only":"chapter-and-phase",
            debugChapter58Excluded:q.opcode!==0xb9,target:q.target,fallthroughOffset:q.fallthroughOffset});
        else unassignedScenarioSites.push({...site(q),reason:t?"unsupported-scenario-value":"unverified-scenario-variable"});
      }else if(t)t.reads.push(site(q));
    }
    for(const q of e.dispatches??[]){
      const t=trackOf(q);
      if(t)t.componentDispatches.push({...site(q),component:q.component,
        cases:q.cases,fallthroughOffset:q.fallthroughOffset,evaluation:"not-evaluated"});
    }
    for(const q of e.dungeons??[]){
      // Both NEXT_DUNGEON and SELECT_DUNGEON take a ScriptDungeonId;
      // a NEXT_DUNGEON -1 is resolved by runtime DUNGEON_ENTER instead.
      dungeonRequests.push({...site(q),dungeon:q.dungeonSource==="literal"?dungeonReference(q.dungeonIdRaw):null,
        dungeonSource:q.dungeonSource,variable:q.variable??null,mapIdRaw:q.mapIdRaw,floorRaw:q.floorRaw,
        sameScriptScenarioWrites:(e.effects??[]).filter(a=>a.opcode===0xa9&&trackOf(a)).map(a=>({
          commandOffset:a.commandOffset,track:a.variable.name,chapter:a.arg1,phase:a.arg2})),
        association:"same-script-only-not-causal",unlock:"not-evaluated"});
    }
  }
  const scenarioTracks=[...tracks.values()].map(t=>({...t,states:[...t.states.values()].sort((a,b)=>a.chapter-b.chapter||a.phase-b.phase)}));
  const main=scenarioTracks.find(t=>t.name==="SCENARIO_MAIN");
  const count=(key)=>scenarioTracks.reduce((n,t)=>n+t.states.reduce((m,s)=>m+s[key].length,0),0);
  return {status:"static-scenario-index",scenarioTracks,dungeonRequests,dungeonResults,unassignedScenarioSites,
    summary:{storyScenarioTracks:scenarioTracks.length,
      storyScenarioAssignmentSites:count("assignments"),storyScenarioConditionSites:count("conditions"),
      storyScenarioAdvanceSites:scenarioTracks.reduce((n,t)=>n+t.advances.length,0),
      storyMainScenarioStates:main?.states.filter(s=>s.assignments.length>0).length??0,
      storyScenarioUnassignedSites:unassignedScenarioSites.length,
      storyIndexedDungeonRequests:dungeonRequests.length,storyIndexedDungeonResultSites:dungeonResults.length},
    note:"States group literal assignment and comparison operands, not executed chapters. Negative comparison phases mean chapter-only in the reference; before/after exclude debug chapter 58. Function names come from the verified native table. Dungeon names are reference enum labels only, not regional mapping or unlock proof. Same-script references do not establish causal order."};
}
