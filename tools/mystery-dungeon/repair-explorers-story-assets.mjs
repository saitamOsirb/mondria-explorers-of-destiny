// Repair only post-rescue art in the existing local installation. Never touches saves.
import {readFile,writeFile,mkdir,mkdtemp,rm,copyFile,rename} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {exportAccountStoryMaps,exportAccountDestinationMaps,ACCOUNT_DESTINATION_MAPS} from "./red-account-story-maps.mjs";
import {resolvePmdoActorSource,pmdoSourceCandidates} from "./local-story-resource-source.mjs";
import {loadAwakeningSprite} from "./red-awakening.mjs";
import {imageArgs,assertTextureSize,runConversion,assetMetadata} from "../assets/media-profiles.mjs";
const here=dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const root=resolve(here,"../../client/public/dungeon/awakening"),reference=resolve(arg("--reference",join(here,"reference/pmd-red")));
const repairAll=args.includes("--repair-all-pmd"),repairActors=repairAll||args.includes("--repair-story-actors"),actorIds=repairActors?arg("--species","1,4,7,10,12,25,52,54,66,81,104,133,152,155,158,252,255,258,279,300").split(",").map(Number):[];
if(repairActors&&(!actorIds.length||actorIds.some(id=>!Number.isInteger(id)||id<1||id>386)))throw Error("Invalid --species list");
const steelSpecies=[50,51,66,74,81,95,227,304,337];
const requestedAssets=arg("--assets",process.env.MONDRIA_PMD_ASSETS),repo=resolve(here,"../.."),manifestPath=join(root,"manifest.json");
const manifest=JSON.parse(await readFile(manifestPath,"utf8")),quizPath=join(root,"quiz.json"),oldQuiz=await readFile(quizPath);
if(manifest.version!==1||!manifest.files?.["quiz.json"]||createHash("sha256").update(oldQuiz).digest("hex")!==manifest.files["quiz.json"].sha256)throw Error("Installed quiz manifest does not match; use the original importer.");
const quiz=JSON.parse(oldQuiz),stage=await mkdtemp(join(dirname(root),".story-repair-")),pending=new Map();
async function hasVerifiedAsset(name){const entry=manifest.files[name];if(!entry)return false;const actual=await assetMetadata(join(root,name)).catch(()=>null);return actual?.sha256===entry.sha256&&actual.bytes===entry.bytes;}
const replaceActors=new Set();
async function image(name,png){
 if(!repairActors&&!replaceActors.has(Number(name.match(/\/(\d+)\.webp$/)?.[1]))&&!name.startsWith("story-native/")&&!((args.includes("--repair-magnemite"))&&/^(awakening-sprite|tiny-woods-walk|tiny-woods-shadow\/(Idle|Walk))\/81\.webp$/.test(name))&&await hasVerifiedAsset(name))return;
 assertTextureSize(png.readUInt32BE(16),png.readUInt32BE(20));
 const input=join(stage,"input.png"),output=join(stage,"output.webp");
 await writeFile(input,png);runConversion(imageArgs(input,output),arg("--ffmpeg","ffmpeg"));
 const dest=join(stage,"new",name);await mkdir(dirname(dest),{recursive:true});await copyFile(output,dest);pending.set(name,dest);
}
const forceMagnemite=args.includes("--repair-magnemite"),sleepOnly=args.includes("--sleep-scenes"),emotionsOnly=args.includes("--story-emotions");
const previewOnly=args.includes("--mt-steel-preview"),dreamOnly=args.includes("--dream"),combatRoster=args.includes("--combat-roster");
// Dex identities from the pinned ordinary encounter tables for the first three dungeons.
const combatSpecies=[10,12,16,43,69,191,265,102,19,29,32,81,100,125,261,239,279,311,312,21,50,51,66,95,263,304,343,74,236,307,337,374,127,227];
try{
 if(repairActors){
  // Cinematic PMD sheets require no ROM; native sleep/effects are separate.
  quiz.wakeSprites??={};quiz.walkSprites??={};quiz.storyActorSources??={};
  const installed=[];
  for(const id of new Set(repairAll&&!args.includes("--species")?[...actorIds,...combatSpecies]:actorIds)){
   let native;
   // The owner explicitly prefers the established PMDCollab/PMDO art.
   // Never silently substitute raw GBA art for a playable character.
   const assets=await resolvePmdoActorSource(repo,id,requestedAssets);
   const load=async motion=>{const {png,shadowPng,...meta}=await loadAwakeningSprite(assets,id,motion);return {png,shadowPng,meta};};
   native={idle:await load("Idle"),walk:await load("Walk"),source:"local-pmdo"};
   for(const [name,sheet] of [["story-actors/idle/"+id+".webp",native.idle],["story-actors/walk/"+id+".webp",native.walk]]){
    const m=sheet.meta;
    if(m.sheetWidth!==sheet.png.readUInt32BE(16)||m.sheetHeight!==sheet.png.readUInt32BE(20)||m.sheetWidth!==m.width*m.durations.length||![1,8].includes(m.sheetHeight/m.height))throw Error("Invalid native atlas "+name);
    await image(name,sheet.png);
   }
   quiz.storyActorSprites??={};
   quiz.storyActorSprites[id]={idle:native.idle.meta,walk:native.walk.meta,idleGroup:native.idleGroup,idleLoop:native.idleLoop,source:native.source,directionOrder:"pmd"};
   if(repairAll){
    // All three consumers (awakening, refuge, dungeon) must use the same
    // PMD frames. Replace image AND metadata even when old hash is valid.
    for(const [motion,sheet] of [["Idle",native.idle],["Walk",native.walk]]){
     await image((motion==="Idle"?"awakening-sprite/":"tiny-woods-walk/")+id+".webp",sheet.png);
     (motion==="Idle"?quiz.wakeSprites:quiz.walkSprites)[id]=sheet.meta;
     if(sheet.shadowPng)await image("tiny-woods-shadow/"+motion+"/"+id+".webp",sheet.shadowPng);
    }
    quiz.storyActorSources[id]={source:"local-pmdo",directionOrder:"pmd"};
    quiz.combatSprites??={};
    for(const motion of ["Attack","Hurt","Faint"]){
     const table=quiz.combatSprites[motion]??={};
     try{
      const sheet=await load(motion);
      await image("tiny-woods-motion/"+motion+"/"+id+".webp",sheet.png);
      if(sheet.shadowPng)await image("tiny-woods-shadow/"+motion+"/"+id+".webp",sheet.shadowPng);
      table[id]=sheet.meta;
     }catch(error){
      if(error.code!=="ENOENT")throw error;
      delete table[id];console.warn("PMD "+motion+" unavailable for "+id+"; runtime uses Idle");
     }
    }
   }
   installed.push({id,idle:native.idle.meta,walk:native.walk.meta});
  }
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
  console.log(JSON.stringify({validatedActors:installed},null,2));
 }else if(emotionsOnly){
  const romPath=arg("--rom",process.env.MONDRIA_PMD_ROM);if(!romPath)throw Error("--story-emotions requires --rom");
  const {decodeStoryEmotions}=await import("./extract-story-emotions.mjs");
  const effects=decodeStoryEmotions(await readFile(resolve(romPath)));quiz.storyEffects??={};
  for(const effect of effects){if(effect.error){console.warn(effect.id+": "+effect.error);continue;}await image("story-effects/"+effect.id+".webp",effect.png);quiz.storyEffects[effect.id]=effect.meta;}
  console.log(JSON.stringify(effects.map(({id,error,meta})=>({id,error,meta})),null,2));
  if(!effects.some(e=>e.meta))throw Error("No verified effect decoded");
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
 }else if(args.includes("--mt-steel-night")){
  // The night uses the starter's PMD Sleep animation, not a GBA sprite.
  const ids=[1,4,7,25,52,54,66,104,133,152,155,158,252,255,258,300];
  const loaded=[];
  for(const id of ids){
   const assets=await resolvePmdoActorSource(repo,id,requestedAssets);
   const {png,shadowPng,...meta}=await loadAwakeningSprite(assets,id,"Sleep");
   if(meta.sheetWidth!==meta.width*meta.durations.length||![1,8].includes(meta.sheetHeight/meta.height))throw Error("Invalid PMD Sleep atlas "+id);
   const portraits=[];
   for(const [expression,name] of [[0,"Normal"],[12,"Surprised"]]){
    const dex=String(id).padStart(4,"0");
    // Portraits and sprites can be installed in separate catalogs.
    const catalog=join(repo,"client/public/dungeon/portraits",dex,name+".webp");
    const candidates=[catalog,...[assets,...pmdoSourceCandidates(repo,requestedAssets)].flatMap(base=>["Portrait","portrait"].map(dir=>join(base,dir,dex,name+".png")))];
    let data,webp;
    for(const file of candidates){
     try{
      const raw=await readFile(file);
      if(file.endsWith(".webp")){
       const info=JSON.parse(await readFile(join(repo,"client/public/dungeon/portraits/manifest.json"),"utf8"));
       const entry=info.entries?.find(e=>e.path===dex+"/"+name+".webp");
       if(!entry||entry.bytes!==raw.length||entry.sha256!==createHash("sha256").update(raw).digest("hex")||raw.toString("ascii",0,4)!=="RIFF"||raw.toString("ascii",8,12)!=="WEBP")throw Error("Invalid catalog portrait "+file);
       webp=raw;
      }else{
       if(raw.length<24||raw.toString("hex",0,8)!=="89504e470d0a1a0a"||raw.readUInt32BE(16)!==40||raw.readUInt32BE(20)!==40)throw Error("Invalid dream portrait "+file);
       data=raw;
      }
      break;
     }catch(error){if(error.code!=="ENOENT"&&error.code!=="ENOTDIR")throw error;}
    }
    if(!data&&!webp)throw Error("Missing PMD "+name+" portrait for "+id+". Install the separate portrait catalog: npm run dungeon:portraits:install");
    portraits.push({expression,data,webp});
   }
   loaded.push({id,png,meta,portraits});
  }
  quiz.storySleepSprites??={};
  for(const {id,png,meta,portraits} of loaded){replaceActors.add(id);await image("story-actors/sleep/"+id+".webp",png);quiz.storySleepSprites[id]={...meta,source:"local-pmdo"};for(const {expression,data,webp} of portraits){const name="story-portraits/"+id+"-"+expression+".webp";if(webp){const dest=join(stage,"new",name);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,webp);pending.set(name,dest);}else await image(name,data);}}
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
  console.log("Validated PMD Sleep actors and 32 dream portraits: "+ids.join(","));
 }else if(args.includes("--mt-steel-dugtrio")){
  // GS12 g20 s1 SELECT_ANIMATION(22/23), presented with PMD
  // emergence/submergence frames rather than copyrighted GBA pixel sheets.
  const id=51,assets=await resolvePmdoActorSource(repo,id,requestedAssets);
  // SpriteCollab motion names differ by species; accept only separately
  // encoded emergence and retreat animations, never share the same sheet.
  // Pinned SpriteCollab species 0051 defines Walk, Attack, Sleep, Hurt,
  // Idle, Swing, Double, Hop, Charge, Rotate and Pose, but no Dig assets.
  // Use two distinct animation sheets: Hop for emergence and Hurt for retreat.
  const options={emerge:["Hop"],submerge:["Hurt"]};
  const loaded={};
  for(const [kind,names] of Object.entries(options)){
   let sheet;
   for(const name of names){
    try{sheet=await loadAwakeningSprite(assets,id,name);break;}
    catch(error){if(error.code!=="ENOENT")throw error;}
   }
   if(!sheet)throw Error("Missing PMD Dugtrio "+kind+" animation in "+assets+". Expected one of "+names.join(", ")+". No approximate fallback.");
   if(sheet.sheetWidth!==sheet.width*sheet.durations.length||![1,8].includes(sheet.sheetHeight/sheet.height))throw Error("Invalid PMD Dugtrio "+kind+" atlas");
   loaded[kind]=sheet;
  }
  if(loaded.emerge.sourceMotion===loaded.submerge.sourceMotion)throw Error("PMD Dugtrio burrow motions resolve to the same source; distinct motion required");
  quiz.storyBurrowSprites??={};
  for(const [kind,sheet] of Object.entries(loaded)){
   const {png,shadowPng,...meta}=sheet;
   const name="story-actors/burrow/"+kind+"/51.webp";
   // Replace previously installed source and metadata as one manifest transaction.
   replaceActors.add(id);
   await image(name,png);
   (quiz.storyBurrowSprites[kind]??={})[id]={...meta,source:"local-pmdo"};
  }
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
  console.log("Validated dedicated PMD Dugtrio emergence and submergence atlases.");
 }else if(sleepOnly){
  const romPath=arg("--rom",process.env.MONDRIA_PMD_ROM);
  if(!romPath)throw Error("--sleep-scenes requires --rom <original GBA ROM>");
  const {createRedStoryActorReader}=await import("./extract-red-actors.mjs");
  const readActor=createRedStoryActorReader(await readFile(resolve(romPath)));
  const installed=[],missing=[];
  quiz.storyNativeSprites??={};
  for(const id of [1,4,7,25,52,54,66,104,133,152,155,158,252,255,258,300]){
   for(const command of [6,38,39]){
    try{const {png,meta}=readActor(id,command);await image("story-native/"+command+"/"+id+".webp",png);(quiz.storyNativeSprites[command]??={})[id]=meta;installed.push({id,command,group:meta.group});}
    catch(error){missing.push({id,command,reason:String(error.message??error)});}
   }
  }
  console.log(JSON.stringify({installed,missing},null,2));
  if(!installed.length)throw Error("No native cinematic animations decoded; original installation unchanged");
  if(missing.length)console.warn("Native cinematic extraction incomplete: "+missing.length+" animation(s)");
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
 }else if(args.includes("--wigglytuff-intro")){
  const missing=await exportAccountDestinationMaps(reference,image,[["POKEMON_SQUARE","wigglytuff-square"]]);
  if(missing.length)throw Error(missing.map(item=>item.id+": "+item.message).join("\n"));
  const id=40,assets=await resolvePmdoActorSource(repo,id,requestedAssets);replaceActors.add(id);
  const load=async motion=>{const {png,shadowPng,...meta}=await loadAwakeningSprite(assets,id,motion);return {png,meta};};
  const idle=await load("Idle"),walk=await load("Walk");
  await image("story-actors/idle/40.webp",idle.png);await image("story-actors/walk/40.webp",walk.png);
  quiz.storyActorSprites??={};quiz.storyActorSprites[40]={idle:idle.meta,walk:walk.meta,source:"local-pmdo",directionOrder:"pmd"};
  const newQuiz=join(stage,"quiz.json");await writeFile(newQuiz,JSON.stringify(quiz));pending.set("quiz.json",newQuiz);
 }else if(dreamOnly){
  const missing=await exportAccountDestinationMaps(reference,image,[["PERSONALITY_TEST_CYAN","thunderwave-dream"]]);
  if(missing.length)throw Error(missing.map(item=>item.id+": "+item.message).join("\n"));
 }else if(previewOnly){
  const missing=await exportAccountDestinationMaps(reference,image,ACCOUNT_DESTINATION_MAPS.filter(([id])=>id==="MT_STEEL_ENTRY"));
  if(missing.length)throw Error(missing.map(item=>item.id+": "+item.message).join("\n"));
 }else{
 if(!combatRoster&&!forceMagnemite){
 const missing=await exportAccountStoryMaps(reference,image);
 if(missing.length){for(const item of missing)console.error(item.id+": "+item.message);throw Error("Original base maps unavailable. Check --reference: "+reference);}
 }
 const thunderwave=args.includes("--thunderwave"),steel=args.includes("--mt-steel");
 quiz.storyActorSources??={};
 if(steel){
  const {compileGbaStageAtlas,validateStageAtlas}=await import("./compile-explorers-stage-atlas.mjs");
  const rom=arg("--rom",process.env.MONDRIA_PMD_ROM);if(!rom)throw Error("--mt-steel requires --rom");
  const raw=await readFile(resolve(rom));
  for(const id of [39,40,64])await image("mt-steel-"+id+"-atlas.webp",validateStageAtlas(compileGbaStageAtlas(raw,id),"Mt. Steel "+id));
  const html=join(stage,"tiny-woods.html");await copyFile(join(here,"red-tiny-woods.html"),html);pending.set("tiny-woods.html",html);
 }
 if(thunderwave&&!await hasVerifiedAsset("thunderwave-cave-atlas.webp")){
  const {resolveStageAtlas}=await import("./compile-explorers-stage-atlas.mjs");
  const {png,id,mode,source}=await resolveStageAtlas({repo,stage:"thunderwave-cave",atlas:arg("--atlas",undefined),rom:arg("--rom",process.env.MONDRIA_PMD_ROM)});
  console.log("Thunderwave terrain "+id+" ("+mode+"): "+source);
  await image("thunderwave-cave-atlas.webp",png);
 }
 const roster=new Set(forceMagnemite?[81]:combatRoster?combatSpecies:[...(thunderwave?[279,81,19,100,125,29,32]:[279,81]),...(steel?steelSpecies:[])]);
 const sources=new Map(),missing=[];
 for(const id of roster){try{sources.set(id,await resolvePmdoActorSource(repo,id,requestedAssets));}catch(error){if(!String(error.message).startsWith("Original PMD actor "))throw error;missing.push(id);}}
 if(missing.length)throw Error("Missing PMD species: "+missing.join(", ")+". Install all from SpriteCollab before retrying.");
 for(const id of roster){
  const force=forceMagnemite||steel&&steelSpecies.includes(id)||quiz.storyActorSources?.[id]?.source!=="local-pmdo"||quiz.storyActorSprites?.[id]?.source==="local-gba";
  if(!force&&quiz.wakeSprites?.[id]&&quiz.walkSprites?.[id]&&await hasVerifiedAsset("awakening-sprite/"+id+".webp")&&await hasVerifiedAsset("tiny-woods-walk/"+id+".webp")&&!combatRoster)continue;
  // Source and metadata are replaced together. A valid old hash does not prove PMD provenance.
  replaceActors.add(id);
  const assets=sources.get(id);
  const load=async motion=>{const {png,shadowPng,...meta}=await loadAwakeningSprite(assets,id,motion);return {png,shadowPng,meta};};
  const idle=await load("Idle"),walk=await load("Walk");
  quiz.wakeSprites??={};quiz.walkSprites??={};quiz.storyActorSprites??={};
  for(const [motion,sheet] of [["Idle",idle],["Walk",walk]]){
   await image((motion==="Idle"?"awakening-sprite/":"tiny-woods-walk/")+id+".webp",sheet.png);
   await image("story-actors/"+motion.toLowerCase()+"/"+id+".webp",sheet.png);
   (motion==="Idle"?quiz.wakeSprites:quiz.walkSprites)[id]=sheet.meta;
   if(sheet.shadowPng)await image("tiny-woods-shadow/"+motion+"/"+id+".webp",sheet.shadowPng);
  }
  quiz.storyActorSprites[id]={idle:idle.meta,walk:walk.meta,source:"local-pmdo",directionOrder:"pmd"};
  quiz.storyActorSources[id]={source:"local-pmdo",directionOrder:"pmd"};
  quiz.combatSprites??={};
  for(const motion of ["Attack","Hurt","Faint"]){
   const table=quiz.combatSprites[motion]??={};
   try{const sheet=await load(motion);await image("tiny-woods-motion/"+motion+"/"+id+".webp",sheet.png);if(sheet.shadowPng)await image("tiny-woods-shadow/"+motion+"/"+id+".webp",sheet.shadowPng);table[id]=sheet.meta;}
   catch(error){if(error.code!=="ENOENT"||forceMagnemite&&motion!=="Faint")throw error;delete table[id];console.warn("PMD "+motion+" unavailable for "+id+(forceMagnemite?"; no Faint entry in source XML":"; runtime uses Idle"));}
  }
  for(const face of ["Normal.png","Happy.png"])try{await image("portrait/"+id+".webp",await readFile(join(assets,"Portrait",String(id).padStart(4,"0"),face)));break;}catch(error){if(error.code!=="ENOENT")throw error;}
  console.log("PMD actor "+id+": "+assets);
 }
 if(!combatRoster&&!forceMagnemite)quiz.storyMapMissing=[];
 const newQuiz=join(stage,"quiz.json");const nextQuiz=JSON.stringify(quiz);if(nextQuiz!==oldQuiz.toString("utf8")){await writeFile(newQuiz,nextQuiz);pending.set("quiz.json",newQuiz);}
 }
 if(pending.size){
 for(const [name,source] of pending)manifest.files[name]=await assetMetadata(source);
 const newManifest=join(stage,"manifest.json");await writeFile(newManifest,JSON.stringify(manifest,null,2));pending.set("manifest.json",newManifest);
 const appliedFiles=[];
 try{
  for(const [name,source] of pending){
   const dest=join(root,name),backup=join(stage,"backup",name);
   await mkdir(dirname(dest),{recursive:true});await mkdir(dirname(backup),{recursive:true});
   let existed=true;try{await copyFile(dest,backup);}catch(error){if(error.code!=="ENOENT")throw error;existed=false;}
   await rename(source,dest);appliedFiles.push({dest,backup,existed});
  }
 }catch(error){for(const e of appliedFiles.reverse()){if(e.existed)await copyFile(e.backup,e.dest);else await rm(e.dest,{force:true});}throw error;}
 }
 console.log(args.includes("--wigglytuff-intro")?"Wigglytuff square and PMD actor installed; saves and audio unchanged.":repairAll?"PMD awakening, refuge and dungeon actors repaired; saves, maps and audio unchanged.":repairActors?"PMD story actors repaired with matching metadata; saves, maps, effects and audio unchanged.":sleepOnly?"Installed decoded local GBA animation groups; see extraction report for missing variants.":combatRoster?"PMD combat roster installed; missing optional motions use PMD Idle. Saves, maps and audio unchanged.":dreamOnly?"Original dream map ready; saves and quiz unchanged.":previewOnly?"Mt. Steel entrance ready; saves, quiz, dungeon atlas and audio unchanged.":"Repaired base maps, dungeon scene maps and story actor metadata; saves and audio unchanged.");
}finally{await rm(stage,{recursive:true,force:true});}
