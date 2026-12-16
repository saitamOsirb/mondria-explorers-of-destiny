import test from "node:test";
import assert from "node:assert/strict";
import {rememberTerrain,smoothCamera,zoomedDungeonCamera,fullscreenDungeonCamera,normalizeDungeonZoom,nextDungeonZoom,DEFAULT_DUNGEON_ZOOM,stepInput,actorKey,actorSpriteQuad,shadowAnchors,ACTOR_PIXEL_SCALE} from "./red-tiny-woods-presentation.mjs";
const view=(rows,floorNumber=1,runId="qa")=>({runId,floorNumber,floor:{width:rows[0].length,height:rows.length,rows}});
test("terrain memory retains only already disclosed cells and resets per floor",()=>{
 const a=rememberTerrain(null,view(["#.?","??>"]));
 const b=rememberTerrain(a,view(["??.","?.."]));
 assert.deepEqual(b.rows,["#..","?.."]);
 assert.deepEqual(rememberTerrain(b,view(["???","?.?"],2)).rows,["???","?.?"]);
 assert.deepEqual(rememberTerrain(b,view(["???","?.?"],1,"other")).rows,["???","?.?"]);
});
test("camera tracks fractional movement and clamps edges",()=>{
 assert.equal(smoothCamera({x:12.5,y:8.25},40,30).x,7.5);
 assert.equal(smoothCamera({x:12.5,y:8.25},40,30).y,5.25);
 assert.deepEqual(smoothCamera({x:0,y:0},8,6),{x:0,y:0,width:8,height:6});
});
test("held keys combine directions without extra turn events",()=>{
 assert.deepEqual(stepInput(new Map([["w",[0,-1]],["d",[1,0]]])),[1,-1]);
 assert.deepEqual(stepInput(new Map([["w",[0,-1]],["s",[0,1]]])),[0,0]);
 assert.notEqual(actorKey({kind:"enemy",entityId:"a"}),actorKey({kind:"enemy",entityId:"b"}));
});

test("Idle Walk and Attack preserve the same native pixel scale and ground anchor",()=>{
 const sheets=[{width:40,height:56,sheetWidth:240},{width:32,height:40,sheetWidth:128},{width:80,height:80,sheetWidth:800}];
 assert.equal(ACTOR_PIXEL_SCALE,1);
 for(const m of sheets){
  const anchor={x:Math.floor(m.width/2),y:Math.floor(m.height/2)+4};
  const q=actorSpriteQuad(m,0,0,120,90,[anchor]);
  assert.equal(q.w/q.sw,1);assert.equal(q.h/q.sh,1);
  assert.equal(q.x+anchor.x,120);assert.equal(q.y+anchor.y,90);
 }
});
test("shadow anchor uses opaque white marker for each cell, not color extents",()=>{
 const rgba=new Uint8ClampedArray(8*4*4);
 const pixel=(x,y,r,g,b,a)=>rgba.set([r,g,b,a],(y*8+x)*4);
 pixel(1,2,255,255,255,255);pixel(5,1,255,255,255,255);
 pixel(2,1,0,255,0,255);pixel(6,3,255,255,255,0);
 assert.deepEqual(shadowAnchors(rgba,8,4,4,4),[{x:1,y:2},{x:1,y:1}]);
 assert.deepEqual(actorSpriteQuad({width:4,height:4,sheetWidth:8},1,0,10,20,[null,{x:1,y:1}]),{sx:4,sy:0,sw:4,sh:4,x:9,y:19,w:4,h:4});
});


test("game HUD filters movement chatter and translates actual turn events",async()=>{
 const {formatDungeonEvents,dungeonActionMessage}=await import("./red-tiny-woods-presentation.mjs");
 assert.equal(formatDungeonEvents([{type:"walk"}],true),"");
 assert.equal(formatDungeonEvents([{type:"hit",amount:4},{type:"enemy-fainted"}],true),"¡Impacto! 4 PS de daño. ¡Enemigo debilitado!");
 assert.equal(formatDungeonEvents([{type:"item-picked",kind:"ration"}],false,()=>"Apple"),"Picked up Apple.");
 assert.equal(dungeonActionMessage("no-pp",true),"¡No quedan PP!");
});
test("command cursor wraps and skips empty command lists",async()=>{
 const {nextCommandIndex}=await import("./red-tiny-woods-presentation.mjs");
 assert.equal(nextCommandIndex(2,3,1),0);assert.equal(nextCommandIndex(0,3,-1),2);
 assert.equal(nextCommandIndex(-1,3,-1),2);assert.equal(nextCommandIndex(-1,0,1),-1);
});

test("camera zoom defaults to 80 percent and expands the world viewport",()=>{
 assert.equal(DEFAULT_DUNGEON_ZOOM,80);
 for(const invalid of [null,undefined,"",NaN,0,999,"65.5"])assert.equal(normalizeDungeonZoom(invalid),80);
 assert.equal(normalizeDungeonZoom("80"),80);
 const hero={x:20.25,y:15.5};
 const actual=[50,65,80,100].map(z=>zoomedDungeonCamera(hero,80,60,z));
 assert.deepEqual(actual.map(c=>[c.width,c.height]),[[20,14],[16,11],[13,9],[10,7]]);
 assert.equal(actual[1].x,12.25);assert.equal(actual[1].y,10.5);
 assert.deepEqual(zoomedDungeonCamera(hero,80,60),actual[2]);
 assert.deepEqual([50,65,80,100].map(nextDungeonZoom),[65,80,100,50]);
});
test("small floors are padded rather than stretched; larger floors clamp the camera",()=>{
 assert.deepEqual(zoomedDungeonCamera({x:2,y:2},8,5,65),{x:-4,y:-3,width:16,height:11});
 assert.deepEqual(zoomedDungeonCamera({x:0,y:0},40,30,65),{x:0,y:0,width:16,height:11});
 assert.deepEqual(zoomedDungeonCamera({x:39,y:29},40,30,65),{x:24,y:19,width:16,height:11});
 assert.equal(ACTOR_PIXEL_SCALE,1);
});

test("fullscreen camera uses balanced desktop scale and matches the display aspect ratio",()=>{
 const hero={x:40.25,y:30.5};
 for(const [w,h] of [[1720,860],[1920,1080],[3840,2160],[390,844],[844,390]]){
  const c=fullscreenDungeonCamera(hero,200,120,DEFAULT_DUNGEON_ZOOM,w,h);
  assert.ok(Number.isInteger(c.pixelWidth)&&Number.isInteger(c.pixelHeight));
  assert.ok(w/c.pixelWidth<=4+1e-9&&h/c.pixelHeight<=4+1e-9);
  assert.ok(Math.abs(w/c.pixelWidth-h/c.pixelHeight)<.025);
  assert.equal(c.width,c.pixelWidth/24);assert.equal(c.height,c.pixelHeight/24);
  assert.ok(Math.abs(c.x+c.width/2-hero.x-.5)<1e-9);
 }
 const a=fullscreenDungeonCamera(hero,200,120,80,1720,860);
 const b=fullscreenDungeonCamera(hero,200,120,80,3440,1720);
 assert.ok(b.width>=2*a.width-.05&&b.height>=2*a.height-.05);
 // 96 CSS pixels per tile on desktop, rather than the previous 62.4.
 assert.ok(24*1720/a.pixelWidth>=95&&24*1720/a.pixelWidth<=96);
 assert.ok(a.width>17&&a.width<19&&a.height>8&&a.height<10);
 for(const z of [50,65,100]){
  const c=fullscreenDungeonCamera(hero,200,120,z,1720,860);
  assert.ok(z<80?c.width>a.width:c.width<a.width);
 }
 const small=fullscreenDungeonCamera({x:2,y:2},8,5,80,1720,860);
 assert.ok(small.x<0&&small.y<0);
 assert.equal(small.pixelWidth,a.pixelWidth);assert.equal(small.pixelHeight,a.pixelHeight);
 const edge=fullscreenDungeonCamera({x:0,y:0},200,120,80,1720,860);
 assert.equal(edge.x,0);assert.equal(edge.y,0);
});

test("expedition HUD progress reflects the reducer's cumulative thresholds",async()=>{
 const {expeditionProgress,formatDungeonEvents}=await import("./red-tiny-woods-presentation.mjs");
 assert.deepEqual(expeditionProgress({dungeonLevel:0,dungeonExperience:5}),{level:0,experience:5,next:10,remaining:5,percent:50});
 assert.deepEqual(expeditionProgress({dungeonLevel:1,dungeonExperience:10}),{level:1,experience:10,next:20,remaining:10,percent:0});
 assert.equal(formatDungeonEvents([{type:"item-used",kind:"healing-herb",amount:8}],true),"¡Recuperaste 8 PS!");
});

test("maximum expedition level has no remaining EXP",async()=>{
 const {expeditionProgress}=await import("./red-tiny-woods-presentation.mjs");
 assert.equal(expeditionProgress({dungeonLevel:100,dungeonExperience:1000}).remaining,0);
});

test("forest backdrop is opaque, varied, deterministic and independent of hidden terrain",async()=>{
 const {forestBackdropPixels,forestBackdropSource,FOREST_BACKDROP_SIZE}=await import("./red-tiny-woods-presentation.mjs");
 const pixels=forestBackdropPixels(),size=FOREST_BACKDROP_SIZE,colors=new Set();
 assert.equal(pixels.length,size*size*4);
 for(let i=0;i<pixels.length;i+=4){
  assert.equal(pixels[i+3],255);
  assert.ok(pixels[i]>=30&&pixels[i+1]>=40&&pixels[i+1]<=80&&pixels[i+2]>=30);
  colors.add(pixels.slice(i,i+3).join(","));
 }
 assert.ok(colors.size>=4);
 assert.deepEqual(pixels,forestBackdropPixels());
 assert.deepEqual(forestBackdropSource(-1,-1),forestBackdropSource(7,7));
 assert.deepEqual(forestBackdropSource(8,9),forestBackdropSource(0,1));
 assert.deepEqual(forestBackdropSource(7,7),{sx:168,sy:168,sw:24,sh:24});
});

test("Caterpie interaction uses visible adjacent tiles, never hidden NPCs or wall corners",async()=>{
 const {canTalkToCaterpie,tinyWoodsPrimaryAction}=await import("./red-tiny-woods-presentation.mjs");
 const view={status:"active",dungeonId:"tiny-woods",floorNumber:3,totalFloors:3,hero:{x:1,y:2},rescueTarget:{id:"caterpie",speciesId:10,x:1,y:1},floor:{rows:["###","#.#","#.#"]}};
 assert.equal(canTalkToCaterpie(view),true);
 assert.deepEqual(tinyWoodsPrimaryAction(view,[0,-1]),{type:"stairs"});
 assert.deepEqual(tinyWoodsPrimaryAction(view,[0,1]),{type:"attack",dx:0,dy:1});
 assert.equal(canTalkToCaterpie({...view,rescueTarget:undefined}),false);
 assert.equal(canTalkToCaterpie({...view,floorNumber:2}),false);
 assert.equal(canTalkToCaterpie({...view,status:"cleared"}),false);
 assert.equal(canTalkToCaterpie({...view,hero:{x:0,y:2},floor:{rows:["###","#.#","..#"]}}),false);
});

test("installed and source HUD use server species thresholds and tolerate equal thresholds",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {createHash}=await import("node:crypto");
 const base=new URL("../../client/public/dungeon/awakening/",import.meta.url);
 const bytes=await readFile(new URL("tiny-woods-presentation.mjs",base));
 const manifest=JSON.parse(await readFile(new URL("manifest.json",base),"utf8"));
 assert.deepEqual(bytes,await readFile(new URL("./red-tiny-woods-presentation.mjs",import.meta.url)));
 assert.equal(bytes.length,manifest.files["tiny-woods-presentation.mjs"].bytes);
 assert.equal(createHash("sha256").update(bytes).digest("hex"),manifest.files["tiny-woods-presentation.mjs"].sha256);
 const {expeditionProgress}=await import(new URL("tiny-woods-presentation.mjs",base).href);
 assert.deepEqual(expeditionProgress({dungeonLevel:5,dungeonExperience:90,expLevelStart:60,expNextLevel:120}),{level:5,experience:90,next:120,remaining:30,percent:50});
 assert.deepEqual(expeditionProgress({dungeonLevel:6,dungeonExperience:120,expLevelStart:120,expNextLevel:120}),{level:6,experience:120,next:120,remaining:0,percent:100});
 assert.equal(expeditionProgress({dungeonLevel:100,dungeonExperience:9_999_999,expLevelStart:2000000,expNextLevel:null}).remaining,0);
});

test("partner combat messages distinguish leader and partner in all supported languages",async()=>{
 const {formatDungeonEvents}=await import("./red-tiny-woods-presentation.mjs");
 const events=[{type:"companion-hit",amount:4},{type:"enemy-hit-companion",amount:2}];
 assert.match(formatDungeonEvents(events,"es"),/Tu compañero recibió 2 PS/);
 assert.match(formatDungeonEvents(events,"en"),/Your partner took 2 HP/);
 assert.match(formatDungeonEvents(events,"pt-BR"),/Seu parceiro recebeu 2 PS/);
});


test("incoming damage identifies every attacker, including partner hits", async()=>{
 const {formatDungeonEvents}=await import("./red-tiny-woods-presentation.mjs");
 const events=[{type:"enemy-hit",attackerSpeciesId:43,amount:4},{type:"enemy-hit",attackerSpeciesId:69,amount:3},{type:"enemy-hit-companion",attackerSpeciesId:29,amount:2}];
 assert.match(formatDungeonEvents(events,"es"),/Oddish te golpeó: 4 PS/);
 assert.match(formatDungeonEvents(events,"es"),/Bellsprout te golpeó: 3 PS/);
 assert.match(formatDungeonEvents(events,"es"),/Nidoran♀ golpeó a tu compañero: 2 PS/);
 assert.match(formatDungeonEvents(events,"en"),/Oddish hit you/);
 assert.match(formatDungeonEvents(events,"pt-BR"),/Oddish atingiu você/);
});

 test("Mt. Steel is present in the served renderer and remains synchronized on reimport",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {createHash}=await import("node:crypto");
 const base=new URL("../../client/public/dungeon/awakening/",import.meta.url);
 const bytes=await readFile(new URL("tiny-woods.html",base));
 assert.deepEqual(bytes,await readFile(new URL("./red-tiny-woods.html",import.meta.url)));
 const manifest=JSON.parse(await readFile(new URL("manifest.json",base),"utf8"));
 assert.deepEqual(manifest.files["tiny-woods.html"],{bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});
 const html=bytes.toString("utf8");
 for(const marker of ['"tiny-woods","thunderwave-cave","mt-steel"','steelAtlas(view.floorNumber)','drawSteelSummit(now)','steelAssistError||!steelSummit','if(!range)return false','graphicsMonitor.tick'])assert.ok(html.includes(marker),marker);
 });

test("automatic movement and manual actions respect the pending recruit modal",async()=>{
 const {readFile}=await import("node:fs/promises");
 const base=new URL("../../client/public/dungeon/awakening/",import.meta.url);
 // Exercise the actual production guards, not a duplicate condition in a fixture.
 for(const path of [new URL("tiny-woods.html",base),new URL("./red-tiny-woods.html",import.meta.url)]){
  const html=await readFile(path,"utf8");
  const movement=html.match(/function draw\(now\)\{[\s\S]*?if\((now>=nextTurnAt[^\n]+)\)\{/);
  assert.ok(movement,"missing automatic movement guard");
  const canMove=new Function("now","nextTurnAt","view","networkPending","el","return ("+movement[1]+");");
  const active={status:"active"};
  const allowed=(v=active,pending=null,menu=false,now=200)=>canMove(now,100,v,pending,()=>({open:menu}));
  assert.equal(allowed(),true);
  assert.equal(allowed({...active,status:"cleared"}),false);
  assert.equal(allowed({...active,encounter:{id:"skarmory-intro"}}),false);
  assert.equal(allowed({...active,recruitOffer:{id:"pending-recruit"}}),false);
  assert.equal(allowed(active,{requestId:"tw_1"}),false);
  assert.equal(allowed(active,null,true),false);
  assert.equal(allowed(active,null,false,99),false);
  const manual=html.match(/function act\(action\)\{\s*if\(([^\n]+)\)return false;/);
  assert.ok(manual,"missing manual action guard");
  const blocked=new Function("view","action","return Boolean("+manual[1]+");");
  for(const type of ["walk","attack","move","wait","stairs","use-item","scene-next"]){
   assert.equal(blocked({...active,recruitOffer:{id:"pending-recruit"}},{type}),true,type);
   assert.equal(blocked(active,{type}),false,type);
  }
  assert.equal(blocked({...active,recruitOffer:{id:"pending-recruit"}},{type:"recruit-choice"}),false);
 }
});
