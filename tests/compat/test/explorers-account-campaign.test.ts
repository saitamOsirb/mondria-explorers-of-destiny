import test from "node:test";import assert from "node:assert/strict";
import {validCampaignIdentity} from "../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-store.js";
const id="11111111-1111-4111-8111-111111111111";
test("new identities accept diverse quiz results and valid companions",()=>{
 for(const hero of [1,4,7,25,52,54,66,104,133,152,155,158,252,255,258,300]){
  const partner=[4,155,255].includes(hero)?7:4;
  assert.ok(validCampaignIdentity({id,hero,partner,heroName:"Héroe",partnerName:"Amigo"}),String(hero));
 }
});
test("identity rejects shared types, arbitrary species, owner injection and invalid name",()=>{
 const x={id,hero:25,partner:4,heroName:"Pika",partnerName:"Char"};
 assert.ok(validCampaignIdentity(x));assert.ok(!validCampaignIdentity({...x,partner:25}));assert.ok(!validCampaignIdentity({...x,hero:999}));assert.ok(!validCampaignIdentity({...x,accountId:123}));assert.ok(!validCampaignIdentity({...x,heroName:""}));
});

test("campaign socket is registered even when database configuration is missing",async()=>{
 const {readFile}=await import("node:fs/promises");
 const source=await readFile(new URL("../src/mondria-explorers-of-destiny/bootstrap/compute-service.ts",import.meta.url),"utf8");
 assert.ok(source.includes("createAccountCampaignGateway(campaignPool ? new AccountCampaignStore(campaignPool) : null)"));
 const gateway=await readFile(new URL("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-gateway.ts",import.meta.url),"utf8");
 assert.ok(gateway.includes('socket.close(1013,"campaign-database-unavailable")'));
});

test("campaign expedition uses saved identity, authoritative revision and filtered view",async()=>{
 const {beginCampaignExpedition,applyCampaignExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const run=beginCampaignExpedition(save,123,id);
 assert.equal(run.hero.speciesId,1);assert.equal(run.hero.individualId,id);assert.equal(run.dungeonId,"tiny-woods");
 const next=applyCampaignExpedition(run,{version:1,kind:"expedition",requestId:"test",action:"turn",turn:{type:"wait",expectedRevision:0}});
 assert.equal(next.run.revision,1);
 const stale=applyCampaignExpedition(next.run,{version:1,kind:"expedition",requestId:"test",action:"turn",turn:{type:"wait",expectedRevision:0}});
 assert.equal(stale.run,next.run);
 const view=applyCampaignExpedition(run,{version:1,kind:"expedition",requestId:"test",action:"state"}).event;
 assert.ok(!JSON.stringify(view).includes('"seed"'));
 assert.ok(!JSON.stringify(view).includes('"traps"'));
});

test("independent expedition consumes one belly per ten turns, preserves fractional debt and regenerates HP",async()=>{
 const {beginCampaignExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {stepSkyDungeon}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const initial=beginCampaignExpedition(save,123,id);
 let run={...initial,enemies:[],hero:{...initial.hero,hp:10}} as typeof initial;
 const wait=()=>{const result=stepSkyDungeon(run,{type:"wait",expectedRevision:run.revision},{rescueTeamRules:true});assert.ok(result.accepted);run=result.run;};
 for(let i=0;i<9;i++)wait();
 assert.equal(run.belly,100);assert.equal(run.bellyDebtTenths,9);assert.equal(run.hero.hp,10);
 wait();assert.equal(run.belly,99);assert.equal(run.bellyDebtTenths,0);assert.equal(run.hero.hp,11);
 run={...run,belly:1,bellyDebtTenths:9,recoveryCarry:199};
 wait();assert.equal(run.belly,0);assert.equal(run.hero.hp,10);assert.equal(run.recoveryCarry,0);
 const legacy=stepSkyDungeon({...initial,enemies:[]},{type:"wait",expectedRevision:0});
 assert.equal(legacy.run.belly,99);
});

test("story partner earns shared expedition EXP without invented HP",async()=>{
 const {beginCampaignExpedition,campaignExpeditionView}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {withStoryCompanion,shareStoryExperience}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-team-progress.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const run=beginCampaignExpedition(save,123,id);
 assert.deepEqual(run.companionProgress,{speciesId:4,dungeonLevel:0,dungeonExperience:0});
 const step=shareStoryExperience(run,{accepted:true,run:{...run,hero:{...run.hero,dungeonExperience:10,dungeonLevel:1}},events:[]});
 assert.deepEqual(step.run.companionProgress,{speciesId:4,dungeonLevel:1,dungeonExperience:10});
 const old={...run,companionProgress:undefined,hero:{...run.hero,dungeonLevel:2,dungeonExperience:25}};
 const restored=withStoryCompanion(old,4);
 assert.equal(restored.companionProgress?.dungeonExperience,25);
 assert.equal(withStoryCompanion(restored,4),restored);
 assert.throws(()=>withStoryCompanion(restored,7));
 assert.deepEqual(campaignExpeditionView(step.run).teamProgress,[{role:"companion",speciesId:4,dungeonLevel:1,dungeonExperience:10}]);
 const rejected={accepted:false as const,reason:"stale" as const,run};
 assert.equal(shareStoryExperience(run,rejected),rejected);
});

test("independent post-rescue story requires an owned cleared run and acknowledges only the current shot",async()=>{
 const {beginCampaignExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {accountRescueStoryStep,ACCOUNT_RESCUE_STEPS}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-rescue-story.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const run=beginCampaignExpedition(save,123,id);
 assert.equal(ACCOUNT_RESCUE_STEPS,11);
 assert.equal(accountRescueStoryStep(run,id,0),null);
 assert.equal(accountRescueStoryStep(undefined,id,0),null);
 const cleared={...run,status:"cleared" as const};
 assert.equal(accountRescueStoryStep(cleared,"another-save",0),null);
 assert.equal(accountRescueStoryStep(cleared,id,0),0);
 assert.equal(accountRescueStoryStep(cleared,id,0,2),0);
 assert.equal(accountRescueStoryStep(cleared,id,1,0),1);
 assert.equal(accountRescueStoryStep(cleared,id,0,11),null);
 assert.equal(accountRescueStoryStep(cleared,id,6,6),7);
 assert.equal(accountRescueStoryStep(cleared,id,7,6),7);
 assert.equal(accountRescueStoryStep(cleared,id,7,7),8);
 let step=0;
 while(step<ACCOUNT_RESCUE_STEPS)step=accountRescueStoryStep(cleared,id,step,step)!;
 assert.equal(step,11);
 assert.equal(accountRescueStoryStep(cleared,id,step),11);
 assert.equal(accountRescueStoryStep(cleared,id,step,10),11);
});

test("deletion confirmation is bound to exact save, token and expiry",async()=>{
 const {matchesCampaignDeletion}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-gateway.js");
 const token="22222222-2222-4222-8222-222222222222";
 const other="33333333-3333-4333-8333-333333333333";
 const challenge={id,token,expiresAt:1000};
 const command={kind:"confirm-delete",requestId:other,id,token};
 assert.equal(matchesCampaignDeletion(challenge,command,999),true);
 assert.equal(matchesCampaignDeletion(challenge,command,1000),false);
 assert.equal(matchesCampaignDeletion(null,command,999),false);
 assert.equal(matchesCampaignDeletion(challenge,{...command,id:other},999),false);
 assert.equal(matchesCampaignDeletion(challenge,{...command,token:other},999),false);
 assert.equal(matchesCampaignDeletion(challenge,{...command,accountId:7},999),false);
});
test("deletion targets only the owned campaign row and rejects invalid identifiers",async()=>{
 const {AccountCampaignStore}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-store.js");
 const calls:{sql:string;args:unknown[]}[]=[];
 let exists=true;
 const pool={query:async(sql:string,args:unknown[])=>{
  calls.push({sql,args});const owned=exists&&args[0]===7&&args[1]===id;if(owned)exists=false;
  return {rowCount:owned?1:0};
 }};
 const store=new AccountCampaignStore(pool as unknown as import("pg").Pool);
 assert.equal(await store.deleteSave(7,"invalid"),false);
 assert.equal(await store.deleteSave(0,id),false);
 assert.equal(calls.length,0);
 assert.equal(await store.deleteSave(8,id),false);
 assert.equal(await store.deleteSave(7,id),true);
 assert.equal(await store.deleteSave(7,id),false);
 assert.equal(calls.length,3);
 for(const call of calls)assert.equal(call.sql,"DELETE FROM mondria_explorers_campaigns WHERE account_id=$1 AND id=$2 RETURNING id");
 const {readFile}=await import("node:fs/promises");
 const source=await readFile(new URL("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-store.ts",import.meta.url),"utf8");
 assert.match(source,/REFERENCES mondria_explorers_campaigns\(id\) ON DELETE CASCADE/);
});


test("new independent Tiny Woods has three exploration floors and a quiet fourth rescue chamber",async()=>{
 const {beginCampaignExpedition,campaignExpeditionView}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {stepSkyDungeon,beginSkyDungeon}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js");
 const {dungeonRescueTarget}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 let run=beginCampaignExpedition(save,123,id);assert.equal(run.totalFloors,4);
 const legacy=beginSkyDungeon({runId:id,seed:123,stageId:"tiny-woods",pokemon:{individualId:id,speciesId:1}});assert.equal(legacy.totalFloors,3);
 for(let floor=1;floor<=3;floor++){
  assert.equal(run.floorNumber,floor);assert.equal(dungeonRescueTarget(run),null);
  const result=stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},{type:"stairs",expectedRevision:run.revision},{rescueTeamRules:true});
  assert.ok(result.accepted);run=result.run;
 }
 assert.equal(run.floorNumber,4);assert.equal(run.status,"active");assert.equal(run.enemies.length,0);assert.equal(run.groundItems.length,0);assert.equal(run.traps.length,0);assert.equal(run.floor.rooms.length,1);assert.ok(run.floor.rows.every(row=>!row.includes(">")));
 const target=dungeonRescueTarget(run)!;assert.equal(target.id,"caterpie");assert.equal(campaignExpeditionView(run).rescueTarget?.id,"caterpie");
 const distant=stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision},{rescueTeamRules:true});assert.equal(distant.accepted,false);
 const adjacent={...run,hero:{...run.hero,x:target.x,y:target.y+1}};
 const rescued=stepSkyDungeon(adjacent,{type:"stairs",expectedRevision:run.revision},{rescueTeamRules:true});assert.ok(rescued.accepted);assert.equal(rescued.run.status,"cleared");assert.ok(rescued.events.some(e=>e.type==="rescued"&&e.value===10));
});


test("rescue team names follow the saved identity validation policy",async()=>{
 const {validRescueTeamName}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-store.js");
 for(const value of ["Aurora","Los Héroes","Equipo 7"])assert.ok(validRescueTeamName(value));
 for(const value of [""," nombre ","<script>","abcdefghijklmnopq",42,null])assert.equal(validRescueTeamName(value),false);
});


test("Thunderwave preserves the first rescue identity and progression",async()=>{
 const {beginCampaignExpedition,beginThunderwaveExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const first=beginCampaignExpedition(save,123,id);
 assert.throws(()=>beginThunderwaveExpedition(save,first));
 const done={...first,status:"cleared" as const,hero:{...first.hero,dungeonExperience:25,dungeonLevel:2}};
 const next=beginThunderwaveExpedition(save,done,456,"22222222-2222-4222-8222-222222222222");
 assert.equal(next.dungeonId,"thunderwave-cave");assert.equal(next.totalFloors,6);assert.equal(next.floorNumber,1);
 assert.equal(next.hero.dungeonExperience,25);assert.equal(next.hero.individualId,id);assert.deepEqual(next.companionProgress,done.companionProgress);
 assert.notEqual(next.runId,first.runId);assert.equal(first.dungeonId,"tiny-woods");
});


test("Thunderwave sixth floor is a quiet rescue chamber, not another random battle floor",async()=>{
 const {beginCampaignExpedition,beginThunderwaveExpedition,applyCampaignExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {generateRedRescueInspiredFloor}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const next=beginThunderwaveExpedition(save,{...beginCampaignExpedition(save,123,id),status:"cleared"},456);
 const floor=generateRedRescueInspiredFloor(456,5,"thunderwave-cave");
 const atStairs={...next,floor,floorNumber:5,hero:{...next.hero,...floor.stairs},enemies:[],groundItems:[],traps:[]};
 const result=applyCampaignExpedition(atStairs,{version:1,kind:"expedition",requestId:"b6",action:"turn",turn:{type:"stairs",expectedRevision:0}});
 assert.equal(result.run.floorNumber,6);assert.equal(result.run.floor.dungeonId,"thunderwave-cave");assert.deepEqual(result.run.enemies,[]);
});

test("Thunderwave return scenes require a completed owned cave and advance once",async()=>{
 const {beginCampaignExpedition,beginThunderwaveExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {accountThunderwaveStoryStep,ACCOUNT_THUNDERWAVE_STEPS,THUNDERWAVE_REWARD}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-rescue-story.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-05"};
 const first={...beginCampaignExpedition(save,123,id),status:"cleared" as const};
 const cave=beginThunderwaveExpedition(save,first,456);
 assert.equal(accountThunderwaveStoryStep(first,id,0),null);
 assert.equal(accountThunderwaveStoryStep(cave,id,0),null);
 const done={...cave,status:"cleared" as const};
 assert.equal(accountThunderwaveStoryStep(done,"other",0),null);
 assert.equal(accountThunderwaveStoryStep(done,id,0,0),1);
 assert.equal(accountThunderwaveStoryStep(done,id,1,0),1);
 assert.equal(accountThunderwaveStoryStep(done,id,1,1),2);
 assert.equal(accountThunderwaveStoryStep(done,id,ACCOUNT_THUNDERWAVE_STEPS,0),ACCOUNT_THUNDERWAVE_STEPS);
 assert.equal(THUNDERWAVE_REWARD.poke,500);
});

test("completed stages remain available while the later story run is suspended",async()=>{
 const {beginCampaignExpedition,beginThunderwaveExpedition,campaignRevisitStages,beginCampaignRevisit,finishCampaignRevisit}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-06",teamName:"Aurora"};
 const first={...beginCampaignExpedition(save,123,id),status:"cleared" as const};
 const main=beginThunderwaveExpedition(save,first,456,"22222222-2222-4222-8222-222222222222");
 assert.deepEqual(campaignRevisitStages(first,null,false,false),[]);
 assert.deepEqual(campaignRevisitStages(main,first,true,false),["tiny-woods"]);
 assert.deepEqual(campaignRevisitStages({...main,status:"cleared"},first,true,false),[]);
 assert.deepEqual(campaignRevisitStages({...main,status:"cleared"},first,true,true),["tiny-woods","thunderwave-cave"]);
 const revisit=beginCampaignRevisit(save,main,"tiny-woods",789,"33333333-3333-4333-8333-333333333333");
 assert.equal(revisit.dungeonId,"tiny-woods");assert.notEqual(revisit.runId,main.runId);
 assert.equal(revisit.hero.dungeonExperience,main.hero.dungeonExperience);
 assert.throws(()=>finishCampaignRevisit(main,revisit));
 const cleared={...revisit,status:"cleared" as const,hero:{...revisit.hero,dungeonExperience:10,dungeonLevel:1,maxHp:revisit.hero.maxHp+3,attack:revisit.hero.attack+1}};
 const resumed=finishCampaignRevisit(main,cleared);
 assert.equal(resumed.runId,main.runId);assert.equal(resumed.dungeonId,main.dungeonId);
 assert.equal(resumed.floor,main.floor);assert.equal(resumed.status,main.status);
 assert.equal(resumed.hero.x,main.hero.x);assert.equal(resumed.hero.y,main.hero.y);
 assert.equal(resumed.hero.dungeonExperience,10);assert.equal(resumed.revision,main.revision+1);
});
test("revisit commands keep separate persisted run and reject locked or stale requests",async()=>{
 const {AccountCampaignStore}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-campaign-store.js");
 const {beginCampaignExpedition,beginThunderwaveExpedition}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {ACCOUNT_RESCUE_STEPS}=await import("../src/mondria-explorers-of-destiny/contexts/identity/account-rescue-story.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-06",teamName:"Aurora",post_rescue_step:ACCOUNT_RESCUE_STEPS,thunderwave_step:0};
 const first={...beginCampaignExpedition(save,123,id),status:"cleared" as const};
 const main=beginThunderwaveExpedition(save,first,456,"22222222-2222-4222-8222-222222222222");
 const record:{run_json:typeof main;first_rescue_json:typeof first;revisit_json:typeof main|null}={run_json:main,first_rescue_json:first,revisit_json:null};
 const client={release(){},async query(sql:string,args:unknown[]=[]){
  if(sql.startsWith("SELECT")&&sql.includes("mondria_explorers_campaigns"))return {rows:args[0]===7&&args[1]===id?[save]:[]};
  if(sql.startsWith("SELECT run_json,first_rescue_json,revisit_json"))return {rows:[record]};
  if(sql.startsWith("UPDATE")&&sql.includes("SET revisit_json=")){record.revisit_json=typeof args[1]==="string"?JSON.parse(args[1]):null;return {rows:[]};}
  if(["BEGIN","COMMIT","ROLLBACK"].includes(sql))return {rows:[]};
  throw Error("Unexpected query: "+sql);
 }};
 const store=new AccountCampaignStore({connect:async()=>client} as unknown as import("pg").Pool);
 const state={version:1,kind:"expedition",requestId:"test",action:"state"} as const;
 assert.equal(await store.expedition(8,id,state,false,main.runId,false,"tiny-woods"),null);
 assert.equal(await store.expedition(7,id,state,false,main.runId,false,"thunderwave-cave"),null);
 assert.equal(await store.expedition(7,id,state,false,"stale",false,"tiny-woods"),null);
 const started=await store.expedition(7,id,state,false,main.runId,false,"tiny-woods");
 assert.ok(started);const runId=record.revisit_json?.runId;assert.ok(runId);
 const resumed=await store.expedition(7,id,state) as {campaignReplay:boolean;view:{runId:string}};
 assert.equal(resumed.campaignReplay,true);assert.equal(resumed.view.runId,runId);
 assert.equal(await store.expedition(7,id,state,false,main.runId,false,"tiny-woods"),null);
 const abandon={version:1,kind:"expedition",requestId:"test",action:"abandon",expectedRevision:0} as const;
 assert.equal(await store.expedition(7,id,abandon,false,main.runId),null);
 assert.ok(await store.expedition(7,id,abandon,false,runId));assert.equal(record.revisit_json,null);
 const back=await store.expedition(7,id,state) as {campaignReplay:boolean;view:{runId:string}};
 assert.equal(back.campaignReplay,false);assert.equal(back.view.runId,main.runId);assert.equal(record.run_json,main);
});

test("revisits replace completed rescue NPCs with authoritative exit portals",async()=>{
 const {beginCampaignExpedition,beginThunderwaveExpedition,beginCampaignRevisit,normalizeCampaignRevisit,applyCampaignExpedition,campaignExpeditionView}=await import("../src/mondria-explorers-of-destiny/contexts/identity/campaign-expedition.js");
 const {generateRedRescueInspiredFloor,generateTinyWoodsRescueChamber}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js");
 const {dungeonRescueTarget}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js");
 const save={id,hero:1,partner:4,heroName:"Bulbasaur",partnerName:"Charmander",checkpoint:"tiny-woods-entry" as const,createdAt:"2026-12-06"};
 const first={...beginCampaignExpedition(save,123,id),status:"cleared" as const};
 const main=beginThunderwaveExpedition(save,first,456);
 for(const stage of ["tiny-woods","thunderwave-cave"] as const){
  const revisit=beginCampaignRevisit(save,main,stage,789);
  const previousFloor=generateRedRescueInspiredFloor(revisit.seed,revisit.totalFloors-1,stage);
  const before={...revisit,floorNumber:previousFloor.number,floor:previousFloor,hero:{...revisit.hero,...previousFloor.stairs},enemies:[],groundItems:[],traps:[]};
  const stairs={version:1,kind:"expedition",requestId:"portal",action:"turn",turn:{type:"stairs",expectedRevision:before.revision}} as const;
  const next=applyCampaignExpedition(before,stairs).run;
  assert.equal(next.floorNumber,revisit.totalFloors);
  assert.equal(next.floor.rows[next.floor.stairs.y]?.[next.floor.stairs.x],">");
  assert.equal(dungeonRescueTarget(next),null);
  assert.equal(campaignExpeditionView(next).rescueTarget,undefined);
  const offPortal=applyCampaignExpedition(next,{...stairs,turn:{type:"stairs",expectedRevision:next.revision}});
  assert.equal(offPortal.run,next);
  const onPortal={...next,hero:{...next.hero,...next.floor.stairs}};
  const clear=applyCampaignExpedition(onPortal,{...stairs,turn:{type:"stairs",expectedRevision:onPortal.revision}});
  assert.equal(clear.run.status,"cleared");
  assert.ok("events" in clear.event);
  if("events" in clear.event)assert.deepEqual(clear.event.events,[{type:"cleared",value:next.floorNumber}]);
  const oldFloor={...generateTinyWoodsRescueChamber(),dungeonId:stage,number:revisit.totalFloors};
  const {campaignRevisit:_,...legacy}=next;
  const normalized=normalizeCampaignRevisit({...legacy,floor:oldFloor});
  assert.equal(normalized.campaignRevisit,true);
  assert.equal(normalized.floor.rows[oldFloor.stairs.y]?.[oldFloor.stairs.x],">");
  assert.equal(normalizeCampaignRevisit(normalized),normalized);
 }
 const story=beginCampaignExpedition(save,123,id),floor=generateTinyWoodsRescueChamber();
 assert.equal(dungeonRescueTarget({...story,floor,floorNumber:4})?.id,"caterpie");
 assert.equal(floor.rows[floor.stairs.y]?.[floor.stairs.x],".");
});
