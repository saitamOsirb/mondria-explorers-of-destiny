#!/usr/bin/env node
/** Read-only private source port. Runs on loopback; never edits saves, assets or source. */
import {readFile,stat,mkdir,writeFile} from "node:fs/promises";
import {createServer} from "node:http";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import {buildPreviewPixi,buildPreviewModule} from "./red-intro-pixi-bundle.mjs";
import {NATURES,SPECIES,PARTNERS,STARTERS} from "./red-intro-model.mjs";
import {loadOriginalQuizArt,readWelcomeSequence} from "./red-intro-art.mjs";
import {INTRO_AUDIO,indexIntroAudio,indexWebmAudio,serveIntroWav} from "./red-intro-audio.mjs";
import {loadAwakening,loadAwakeningSprite} from "./red-awakening.mjs";
import {loadWorldArt} from "./red-tiny-woods-world-art-loader.mjs";
import {LOCALES,dialogueCatalog,validateDialoguePack} from "./red-intro-i18n.mjs";
import {verifyEuropeanRedRom} from "./red-rom-reader.mjs";
import {discoverRomLanguagePacks} from "./red-intro-rom-locales.mjs";
const here=dirname(fileURLToPath(import.meta.url));
export function readMacros(source) {
  const out={};
  for(const m of source.matchAll(/^#define\s+([A-Z0-9_]+)\s+([^\n]*(?:\n(?<=\\\n)[^\n]*)*)/gm)){
    const strings=[...m[2].matchAll(/"((?:\\.|[^"\\])*)"/g)].map(s=>JSON.parse('"'+s[1]+'"'));
    if(strings.length)out[m[1]]=strings.join("").replace(/\{CENTER_ALIGN\}/g,"").replace(/\{(?:WAIT_PRESS|EXTRA_MSG)\}/g,"\n\n").trim();
  }
  return out;
}
export function parseQuiz(data,locale,partnerData) {
  const macros=readMacros(locale);
  const requireText=key=>{if(!macros[key])throw Error("Missing source text "+key);return macros[key];};
  const points=new Map();
  for(const m of data.matchAll(/PersonalityEffects\s+(\w+)Points\[\]\s*=\s*\{([\s\S]*?)\};/g)){
    points.set(m[1],[...m[2].matchAll(/\{([^{}]*)\}/g)].map(row=>Object.fromEntries([...row[1].matchAll(/\[(\w+)\]\s*=\s*(\d+)/g)].map(p=>[p[1],Number(p[2])]))));
  }
  const menu=new Map();
  for(const m of data.matchAll(/MenuItem\s+(\w+)Answers\[\]\s*=\s*\{([\s\S]*?)\};/g)){
    menu.set(m[1],[...m[2].matchAll(/\{\s*(\w+)\s*,\s*(\d+)\s*\}/g)].map(row=>({text:requireText(row[1]),value:Number(row[2])})));
  }
  const questions=[];
  for(const m of data.matchAll(/PersonalityQuestion\s+(\w+)\s*=\s*\{\s*(\w+)\s*,\s*(\w+)Answers\s*,\s*(\w+)Points\s*\};/g)){
    const [,name,id,menuId,pointsId]=m;
    const options=menu.get(menuId),effects=points.get(pointsId);
    if(!options||!effects||options.length!==effects.length)throw Error("Source answer mismatch: "+name);
    const answers=options.map((option,index)=>{
      if(option.value!==index && !(id==="BRAVE_Q2A"&&option.value===99&&index===0))throw Error("Unknown branch: "+id);
      if(Object.keys(effects[index]).some(k=>!NATURES.includes(k)))throw Error("Unknown nature");
      return {...option,effects:effects[index]};
    });
    questions.push({id,category:id.split("_")[0],text:requireText(id),answers});
  }
  if(questions.length!==56||new Set(questions.map(q=>q.id)).size!==56||new Set(questions.map(q=>q.category)).size!==14||questions.filter(q=>q.answers.some(a=>a.value===99)).length!==1||!questions.some(q=>q.id==="BRAVE_Q2B"))throw Error("Unexpected original question table");
  // Confirm the factual numeric tables against the selected source revision.
  const byName=Object.fromEntries(Object.entries(SPECIES).map(([id,[name]])=>[name.toUpperCase(),Number(id)]));
  const starterBlock=data.match(/gStarters\[[^\n]+\]\s*=\s*\{([\s\S]*?)\};/)?.[1]??"";
  const pairs=Object.fromEntries([...starterBlock.matchAll(/\[(\w+)\s*\]\s*=\s*\{\s*MONSTER_(\w+)\s*,\s*MONSTER_(\w+)\s*\}/g)].map(m=>[m[1],[byName[m[2]],byName[m[3]]]]));
  if(JSON.stringify(NATURES.map(n=>pairs[n]))!==JSON.stringify(STARTERS))throw Error("Original starter table differs");
  const partnerBlock=partnerData.match(/gPartners\[[^\]]+\]\s*=\s*\{([\s\S]*?)\};/)?.[1]??"";
  if(JSON.stringify([...partnerBlock.matchAll(/MONSTER_(\w+)/g)].map(m=>byName[m[1]]))!==JSON.stringify(PARTNERS))throw Error("Original partner table differs");
  return {questions,descriptions:Object.fromEntries(NATURES.map(n=>[n,requireText("DESC_"+n)])),
    gender:requireText("GENDER_Q"),genderOptions:[requireText("GENDER_A0"),requireText("GENDER_A1")],
    reveal:requireText("STARTER_REVEAL"),partner:requireText("PARTNER_PROMPT"),
    nickname:requireText("PARTNER_NICK_PROMPT"),end:requireText("END_TEXT")};
}
async function main(){
  const args=process.argv.slice(2);
  let reference=join(here,"reference","pmd-red"),assets=null,audioFolder=process.env.MONDRIA_PMD_AUDIO||null,webmFolder=process.env.MONDRIA_PMD_AUDIO_WEBM||join(here,"local-rom-assets","intro-audio-webm"),romFile=null,localeDir=join(here,"local-rom-assets","intro-locales");
  for(let i=0;i<args.length;i++){
    if(args[i]==="--reference")reference=resolve(args[++i]);
    else if(args[i]==="--assets")assets=resolve(args[++i]);
    else if(args[i]==="--audio")audioFolder=resolve(args[++i]);
    else if(args[i]==="--audio-webm")webmFolder=resolve(args[++i]);
    else if(args[i]==="--locale-dir")localeDir=resolve(args[++i]);
    else if(args[i]==="--rom")romFile=resolve(args[++i]);
    else throw Error("Unknown option "+args[i]);
  }
  if(!assets)throw Error("Pass --assets with the PMDO master folder");
  if(!(await stat(join(assets,"Portrait"))).isDirectory())throw Error("Missing Portrait directory");
  const [data,locale,partners]=await Promise.all(["src/data/personality_test1.h","src/data/locale/personality_test1_usa.h","src/data/personality_test2.h"].map(path=>readFile(join(reference,path),"utf8")));
  const quiz=parseQuiz(data,locale,partners);
  const audio=audioFolder?await indexIntroAudio(audioFolder,{requireIntro:false}):new Map();
  let webm=new Map();
  try{webm=await indexWebmAudio(webmFolder);}catch(e){if(e.code!=="ENOENT")throw e;}
  const available=id=>webm.has(id)||audio.has(id);
  quiz.audio=Object.values(INTRO_AUDIO).every(available)?INTRO_AUDIO:null;
  quiz.audioFormats=Object.fromEntries([...new Set([...audio.keys(),...webm.keys()])].map(id=>[id,[...(webm.has(id)?["webm"]:[]),...(audio.has(id)?["wav"]:[])]]));
  console.log("Audio formats: "+JSON.stringify(quiz.audioFormats));
  console.log(audioFolder?"Original numbered WAV mapping (verify by listening): "+[...audio].map(([id,f])=>id+"="+f.name).join(", "):"Audio disabled: pass --audio with your extracted WAV directory.");
  const art=await loadOriginalQuizArt(reference);
  const awakening=await loadAwakening(reference);
  quiz.awakening=awakening.steps;
  quiz.wakeActors=awakening.actors;
  quiz.wakeArt=awakening.art;
  quiz.butterfreePath=awakening.butterfreePath;
  const sprites=new Map();
  for(const id of new Set([...Object.keys(SPECIES).map(Number),12,16,10,43,69])){
    try{sprites.set(id,await loadAwakeningSprite(assets,id));}
    catch(e){console.warn("Awakening local Idle sprite unavailable for "+id+": "+e.message);}
  }
  quiz.wakeSprites=Object.fromEntries([...sprites].map(([id,{png,shadowPng,...metadata}])=>[id,metadata]));
  const walkSprites=new Map();
  for(const id of sprites.keys())try{walkSprites.set(id,await loadAwakeningSprite(assets,id,"Walk"));}catch(e){console.warn("Local Walk unavailable for "+id+": "+e.message);}
  quiz.walkSprites=Object.fromEntries([...walkSprites].map(([id,{png,shadowPng,...metadata}])=>[id,metadata]));
  const combatSprites=new Map();
  quiz.combatSprites={};
  for(const motion of ["Attack","Hurt","Faint"]){
    const entries=new Map();combatSprites.set(motion,entries);
    for(const id of sprites.keys())try{entries.set(id,await loadAwakeningSprite(assets,id,motion));}catch{/* Missing optional animation: visual fallback. */}
    quiz.combatSprites[motion]=Object.fromEntries([...entries].map(([id,{png,shadowPng,...metadata}])=>[id,metadata]));
    console.log("Tiny Woods "+motion+" sheets: "+entries.size+"/"+sprites.size);
  }
  const worldArt=await loadWorldArt(assets);
  quiz.worldArt=Object.fromEntries([...worldArt.files].map(([id,{png,...metadata}])=>[id,metadata]));
  quiz.worldArtMissing=worldArt.missing;
  console.log("Tiny Woods world sprites: "+worldArt.files.size+"/5");
  for(const missing of worldArt.missing)console.warn("[World art missing]",missing.file,missing.reason);
  const worldArtModule=await readFile(join(here,"red-tiny-woods-world-art.mjs"));
  const combatModule=await readFile(join(here,"red-tiny-woods-combat.mjs"));
  const qaPresentation=await readFile(join(here,"red-tiny-woods-presentation.mjs"));
  quiz.wakeMusic=available(101)?101:null;
  quiz.troubleMusic=available(10)?10:null;
  quiz.welcome=readWelcomeSequence(await readFile(join(reference,"data/scripts/personality_test.inc"),"utf8"));
  quiz.background={frameCount:art.frames.length,durationTicks:art.durationTicks,width:art.width,height:art.height,fullWidth:art.fullWidth,fullHeight:art.fullHeight,anchorX:art.anchorX,anchorY:art.anchorY};
  const english=dialogueCatalog(quiz);
  // Keep exported game strings in the ignored local directory only.
  const templateDir=join(here,"local-rom-assets","intro-locales");
  await mkdir(templateDir,{recursive:true});
  await writeFile(join(templateDir,"en.template.json"),JSON.stringify(english,null,2)+"\n");
  quiz.languagePacks={};
  if(romFile){
    const rom=await readFile(romFile);verifyEuropeanRedRom(rom);
    const result=discoverRomLanguagePacks(rom,english);
    Object.assign(quiz.languagePacks,result.complete);
    await writeFile(join(templateDir,"rom-locale-diagnostic.json"),JSON.stringify(result.diagnostic,null,2)+"\n");
    for(const [lang,pack] of Object.entries(result.partial))await writeFile(join(templateDir,lang+".rom-candidates.json"),JSON.stringify(pack,null,2)+"\n");
    console.log("ROM locale candidates: "+Object.entries(result.diagnostic).map(([lang,report])=>lang+" "+report.matched+"/"+report.total).join(", "));
  }
  for(const language of LOCALES.filter(x=>x!=="en")){
    try{quiz.languagePacks[language]=validateDialoguePack(english,JSON.parse(await readFile(join(localeDir,language+".json"),"utf8")));}
    catch(e){if(e.code!=="ENOENT")console.warn("Language "+language+" not enabled: "+e.message);}
  }
  console.log("Complete dialogue languages: en, "+Object.keys(quiz.languagePacks).join(", "));
  const i18n=await readFile(join(here,"red-intro-i18n.mjs"));
  const html=await readFile(join(here,"red-intro-preview.html"));
  const portraitCss=await readFile(join(here,"pmd-portrait.css"));
  const portraitModule=await readFile(join(here,"pmd-portrait.mjs"));
  const renderer=await readFile(join(here,"../../client/public/dungeon-runtime/scene-renderer.mjs"));
  const clientRoot=resolve(here,"../../client");
  const requireClient=createRequire(join(clientRoot,"package.json"));
  let pixiPromise;
  const pixiBundle=()=>pixiPromise??=buildPreviewPixi(clientRoot,requireClient);
  const checkHtml=await readFile(join(here,"red-renderer-check.html"));
  const tinyHtml=await readFile(join(here,"red-tiny-woods.html"));
  let tinyPromise;
  const tinyBundle=()=>tinyPromise??=buildPreviewModule(clientRoot,join(here,"red-tiny-woods-engine.ts"),requireClient);
  const model=await readFile(join(here,"red-intro-model.mjs"));
  const server=createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'");
    if(req.method!=="GET"||req.headers.host!=="127.0.0.1:5190"){res.writeHead(403).end();return;}
    const url=new URL(req.url,"http://127.0.0.1:5190");
    const embedded=url.pathname.startsWith("/explorers-intro/");
    const path=embedded?url.pathname.slice("/explorers-intro".length):url.pathname;
    if(embedded){
      if(!/^\/(?:$|quiz\.json$|model\.mjs$|i18n\.mjs$|pmd-portrait\.(?:css|mjs)$|scene-renderer\.mjs$|pixi-csp\.mjs$|awakening-wide\.png$|(?:background|background-wide|portrait|awakening-sprite)\/\d+\.png$|audio\/\d+\.(?:wav|webm)$)/.test(path)){res.writeHead(404).end();return;}
      res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'self'");
    }
    if(path==="/"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(embedded?html.toString().replaceAll(/(["'])\/(?!\/)/g,"$1/explorers-intro/").replaceAll("url(/awakening-sprite/","url(/explorers-intro/awakening-sprite/"):html);return;}
    if(path==="/i18n.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(i18n);return;}
    if(path==="/awakening-wide.png"){res.setHeader("Content-Type","image/png");res.end(awakening.fullPng);return;}
    if(path==="/scene-renderer.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(renderer);return;}
    if(path==="/pmd-portrait.css"){res.setHeader("Content-Type","text/css; charset=utf-8");res.end(portraitCss);return;}
    if(path==="/pmd-portrait.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(portraitModule);return;}
    if(path==="/favicon.ico"){res.writeHead(204).end();return;}
    if(["/sprite-remaster.mjs","/vendor/xbr.mjs","/vendor/hqx.mjs","/remaster-worker.mjs","/graphics-performance.mjs","/adaptive-graphics.mjs"].includes(path)){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(await readFile(join(clientRoot,"public/dungeon/awakening",path.slice(1))));return;}
    if(path==="/tiny-woods-world-art.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(worldArtModule);return;}
    const worldSprite=path.match(/^\/tiny-woods-art\/([a-z-]+)\.png$/);
    if(worldSprite){const art=worldArt.files.get(worldSprite[1]);if(art){res.setHeader("Content-Type","image/png");res.end(art.png);}else res.writeHead(404).end();return;}
    if(path==="/tiny-woods-combat.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(combatModule);return;}
    const shadow=path.match(/^\/tiny-woods-shadow\/(Idle|Walk|Attack|Hurt|Faint)\/(\d{1,4})\.png$/);
    if(shadow){const map=shadow[1]==="Idle"?sprites:shadow[1]==="Walk"?walkSprites:combatSprites.get(shadow[1]);const bytes=map?.get(Number(shadow[2]))?.shadowPng;if(bytes){res.setHeader("Content-Type","image/png");res.end(bytes);return;}res.writeHead(404).end();return;}
    const combatSprite=path.match(/^\/tiny-woods-motion\/(Attack|Hurt|Faint)\/(\d{1,4})\.png$/);
    if(combatSprite&&combatSprites.get(combatSprite[1])?.has(Number(combatSprite[2]))){res.setHeader("Content-Type","image/png");res.end(combatSprites.get(combatSprite[1]).get(Number(combatSprite[2])).png);return;}
    if(path==="/tiny-woods-presentation.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(qaPresentation);return;}
    const walking=path.match(/^\/tiny-woods-walk\/(\d{1,4})\.png$/);
    if(walking&&walkSprites.has(Number(walking[1]))){res.setHeader("Content-Type","image/png");res.end(walkSprites.get(Number(walking[1])).png);return;}
    if(path==="/tiny-woods"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(tinyHtml);return;}
    if(path==="/tiny-woods-engine.mjs"){try{res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(await tinyBundle());}catch(e){console.error("Tiny Woods bundle",e);if(!res.headersSent)res.writeHead(503);res.end();}return;}
    if(path==="/tiny-woods-atlas.png"){
      for(const rel of ["dungeon/gba/local-stages/tiny-woods/tileset_0.png","dungeon/gba/local-tilesets/14/tileset_0.png","dungeon/gba/atlas/overgrown/tileset_0.png"]){
        try{const bytes=await readFile(join(clientRoot,"public",rel));if(bytes.length<24||bytes.toString("ascii",12,16)!=="IHDR"||bytes.readUInt32BE(16)!==432||bytes.readUInt32BE(20)!==192)continue;res.setHeader("Content-Type","image/png");res.setHeader("X-Mondria-Terrain",rel);res.end(bytes);return;}catch(e){if(e.code!=="ENOENT")console.warn(e.message);}
      }res.writeHead(404).end();return;
    }
    if(path==="/renderer-check"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(checkHtml);return;}
    if(path==="/pixi-csp.mjs"){try{const bytes=await pixiBundle();res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(bytes);}catch(error){console.error("Pixi CSP bundle:",error);res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8"}).end("Local Pixi build failed. Check terminal and pnpm install.");}return;}
    if(path==="/model.mjs"){res.setHeader("Content-Type","text/javascript; charset=utf-8");res.end(model);return;}
    if(path==="/quiz.json"){res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(quiz));return;}
    if(path==="/awakening.png"){res.setHeader("Content-Type","image/png");res.end(awakening.png);return;}
    const sprite=path.match(/^\/awakening-sprite\/(\d{1,4})\.png$/);
    if(sprite&&sprites.has(Number(sprite[1]))){res.setHeader("Content-Type","image/png");res.end(sprites.get(Number(sprite[1])).png);return;}
    const sound=path.match(/^\/audio\/(\d{1,4})\.(wav|webm)$/);
    if(sound){const file=(sound[2]==="webm"?webm:audio).get(Number(sound[1]));if(file){serveIntroWav(req,res,file);return;}}
    const wide=path.match(/^\/background-wide\/(\d{1,2})\.png$/);
    if(wide&&art.fullFrames[Number(wide[1])]){
      res.setHeader("Content-Type","image/png");
      res.setHeader("Cache-Control","private, max-age=3600");
      res.end(art.fullFrames[Number(wide[1])]);return;
    }
    const background=path.match(/^\/background\/(\d{1,2})\.png$/);
    if(background&&art.frames[Number(background[1])]){
      res.setHeader("Content-Type","image/png");
      res.setHeader("Cache-Control","private, max-age=3600");
      res.end(art.frames[Number(background[1])]);return;
    }
    const portrait=path.match(/^\/portrait\/(\d{1,4})\.png$/);
    if(portrait&&(Object.hasOwn(SPECIES,Number(portrait[1]))||Number(portrait[1])===12)){
      const folder=join(assets,"Portrait",String(Number(portrait[1])).padStart(4,"0"));
      for(const name of ["Normal.png","Happy.png"]){
        try{const bytes=await readFile(join(folder,name));if(bytes.length<24||bytes.length>1000000||bytes.toString("ascii",12,16)!=="IHDR")continue;
          const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);if(!w||!h||w>256||h>256||w!==h)continue;
          res.setHeader("Content-Type","image/png");res.end(bytes);return;}catch(e){if(e.code!=="ENOENT"){res.writeHead(500).end();return;}}
      }
    }
    console.warn("[Preview 404]",path);
    res.writeHead(404).end();
  });
  server.listen(5190,"127.0.0.1",()=>console.log("Original US quiz data loaded: "+quiz.questions.length+" entries; "+art.frames.length+" original background palette frames. Open http://127.0.0.1:5190/ . Refresh to reset; no game state is touched."));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
