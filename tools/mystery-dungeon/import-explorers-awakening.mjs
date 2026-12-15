// Offline export; no auxiliary HTTP service.
import {readFile,writeFile,mkdir,rm,mkdtemp,rename} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import {parseQuiz} from "./red-intro-preview.mjs";
import {loadOriginalQuizArt,readWelcomeSequence} from "./red-intro-art.mjs";
import {loadAwakening,loadAwakeningSprite} from "./red-awakening.mjs";
import {exportAwakeningAudio} from "./export-awakening-audio.mjs";
import {buildPreviewPixi,buildPreviewModule} from "./red-intro-pixi-bundle.mjs";
import {exportAccountStoryMaps} from "./red-account-story-maps.mjs";
import {loadWorldArt} from "./red-tiny-woods-world-art-loader.mjs";
import {SPECIES} from "./reference-client/awakening/model.mjs";
import {LOCALES,dialogueCatalog,validateDialoguePack} from "./reference-client/awakening/i18n.mjs";
import {imageArgs,audioArgs,assertTextureSize,runConversion,assetMetadata} from "../assets/media-profiles.mjs";
const here=dirname(fileURLToPath(import.meta.url)),client=resolve(here,"../../client");
const args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const reference=resolve(arg("--reference",join(here,"reference/pmd-red")));
const assets=arg("--assets",process.env.MONDRIA_PMD_ASSETS);
const audio=arg("--audio",process.env.MONDRIA_PMD_AUDIO);
if(!assets)throw Error("Specify --assets with PMDO master folder");
const dest=join(client,"public/dungeon/awakening");
await mkdir(dirname(dest),{recursive:true});
const stage=await mkdtemp(join(dirname(dest),".awakening-")),manifest={version:1,files:{}};
const ff=args=>runConversion(args,arg("--ffmpeg","ffmpeg"));
async function put(name,bytes){const p=join(stage,name);await mkdir(dirname(p),{recursive:true});await writeFile(p,bytes);manifest.files[name]=await assetMetadata(p);}
async function image(name,png){assertTextureSize(png.readUInt32BE(16),png.readUInt32BE(20));const input=join(stage,".input.png"),output=join(stage,".output.webp");await writeFile(input,png);ff(imageArgs(input,output));await put(name,await readFile(output));}
try{
 const [data,locale,partners]=await Promise.all(["src/data/personality_test1.h","src/data/locale/personality_test1_usa.h","src/data/personality_test2.h"].map(p=>readFile(join(reference,p),"utf8")));
 const quiz=parseQuiz(data,locale,partners),art=await loadOriginalQuizArt(reference),wake=await loadAwakening(reference);
 Object.assign(quiz,{awakening:wake.steps,wakeActors:wake.actors,wakeArt:wake.art,butterfreePath:wake.butterfreePath,wakeSprites:{},audioFormats:{},languagePacks:{},background:{frameCount:art.frames.length,durationTicks:art.durationTicks,width:art.width,height:art.height,fullWidth:art.fullWidth,fullHeight:art.fullHeight,anchorX:art.anchorX,anchorY:art.anchorY}});
 quiz.welcome=readWelcomeSequence(await readFile(join(reference,"data/scripts/personality_test.inc"),"utf8"));
 for(let i=0;i<art.frames.length;i++){await image("background/"+i+".webp",art.frames[i]);await image("background-wide/"+i+".webp",art.fullFrames[i]);}
 await image("awakening-wide.webp",wake.fullPng);
 quiz.storyMapMissing=await exportAccountStoryMaps(reference,image);
 for(const entry of quiz.storyMapMissing)console.warn("Optional story map unavailable:",entry.id,entry.message);
 for(const id of new Set([...Object.keys(SPECIES).map(Number),12,16,10,43,69,81,279])){
  let idle;try{idle=await loadAwakeningSprite(assets,id);}catch(error){if(id!==279)throw error;console.warn("Optional Pelipper sprite unavailable:",error.message);continue;}
  const {png,shadowPng,...meta}=idle;
  await image("awakening-sprite/"+id+".webp",png);quiz.wakeSprites[id]=meta;
  if(shadowPng)await image("tiny-woods-shadow/Idle/"+id+".webp",shadowPng);
  for(const name of ["Normal.png","Happy.png"]){try{const pic=await readFile(join(assets,"Portrait",String(id).padStart(4,"0"),name));await image("portrait/"+id+".webp",pic);break;}catch(e){if(e.code!=="ENOENT")throw e;}}
 }
 quiz.walkSprites={};quiz.combatSprites={Attack:{},Hurt:{},Faint:{}};
 for(const id of Object.keys(quiz.wakeSprites).map(Number))for(const motion of ["Walk","Attack","Hurt","Faint"]){
  let sprite;try{sprite=await loadAwakeningSprite(assets,id,motion);}catch(e){console.warn("Optional animation unavailable:",id,motion,e.message);continue;}
  const {png,shadowPng,...meta}=sprite;
  const folder=motion==="Walk"?"tiny-woods-walk":"tiny-woods-motion/"+motion;
  await image(folder+"/"+id+".webp",png);
  if(shadowPng)await image("tiny-woods-shadow/"+motion+"/"+id+".webp",shadowPng);
  (motion==="Walk"?quiz.walkSprites:quiz.combatSprites[motion])[id]=meta;
 }
 const worldArt=await loadWorldArt(assets);
 quiz.worldArt=Object.fromEntries([...worldArt.files].map(([id,{png,...meta}])=>[id,meta]));
 quiz.worldArtMissing=worldArt.missing;
 for(const [id,{png}] of worldArt.files)await image("tiny-woods-art/"+id+".webp",png);
 let atlas=null;
 for(const rel of ["dungeon/gba/local-stages/tiny-woods/tileset_0.png","dungeon/gba/local-tilesets/14/tileset_0.png","dungeon/gba/atlas/overgrown/tileset_0.png"]){
  try{const png=await readFile(join(client,"public",rel));if(png.readUInt32BE(16)===432&&png.readUInt32BE(20)===192){atlas=png;break;}}catch(e){if(e.code!=="ENOENT")throw e;}
 }
 if(atlas)await image("tiny-woods-atlas.webp",atlas);else console.warn("Missing Tiny Woods DTEF atlas; install the original local atlas before opening the campaign.");
 const sound=await exportAwakeningAudio({audio,webmFolder:arg("--audio-webm",process.env.MONDRIA_PMD_AUDIO_WEBM||join(here,"local-rom-assets/intro-audio-webm")),stage,put,ffmpeg:arg("--ffmpeg","ffmpeg"),legacy:args.includes("--mp3-fallback"),includeDungeon:true});
 const {missing,...audioMetadata}=sound;Object.assign(quiz,audioMetadata);
 if(missing.length){console.warn("Missing awakening audio IDs: "+missing.join(", "));if(args.includes("--require-audio")&&missing.some(id=>[1,103,12,101,10,301,302,303,305,125].includes(id)))throw Error("Incomplete awakening or Tiny Woods audio source");}
 console.log("Awakening audio IDs: "+Object.keys(sound.audioFormats).join(", "));
 const english=dialogueCatalog(quiz),localeDir=arg("--locale-dir",join(here,"local-rom-assets/intro-locales"));
 for(const lang of LOCALES.filter(x=>x!=="en")){try{quiz.languagePacks[lang]=validateDialoguePack(english,JSON.parse(await readFile(join(localeDir,lang+".json"),"utf8")));}catch(e){if(e.code!=="ENOENT")throw e;}}
 const source=join(here,"reference-client/awakening");
 for(const name of ["index.html","model.mjs","i18n.mjs","pmd-portrait.mjs","pmd-portrait.css"])await put(name,await readFile(join(source,name)));
 await put("scene-renderer.mjs",await readFile(join(client,"public/dungeon-runtime/scene-renderer.mjs")));
 // Preserve the checked-in graphics runtime during staged import.
 for(const name of ["sprite-remaster.mjs","vendor/xbr.mjs","vendor/xbr-LICENSE.txt","vendor/README.md","vendor/hqx.mjs","vendor/hqx-NOTICE.txt","vendor/hqx-README.md","vendor/hqx-LICENSE.txt","remaster-worker.mjs","graphics-performance.mjs","adaptive-graphics.mjs"])await put(name,await readFile(join(dest,name)));
 await put("pixi-csp.mjs",await buildPreviewPixi(client,createRequire(join(client,"package.json"))));
 for(const [destName,sourceName] of [["tiny-woods.html","red-tiny-woods.html"],["tiny-woods-presentation.mjs","red-tiny-woods-presentation.mjs"],["tiny-woods-combat.mjs","red-tiny-woods-combat.mjs"],["tiny-woods-world-art.mjs","red-tiny-woods-world-art.mjs"]])await put(destName,await readFile(join(here,sourceName)));
 // Production imports presentation helpers only; the QA reducer is never shipped here.
 await put("tiny-woods-engine.mjs",await buildPreviewModule(client,join(here,"red-tiny-woods-visual.ts")));
 await put("quiz.json",Buffer.from(JSON.stringify(quiz)));
 for(const name of [".input.png",".output.webp",".audio.webm",".audio.mp3"])await rm(join(stage,name),{force:true});
 await writeFile(join(stage,"manifest.json"),JSON.stringify(manifest,null,2));
 const backup=dest+".previous";await rm(backup,{recursive:true,force:true});
 let backed=false;try{await rename(dest,backup);backed=true;}catch(e){if(e.code!=="ENOENT")throw e;}
 try{await rename(stage,dest);}catch(e){if(backed)await rename(backup,dest);throw e;}
 await rm(backup,{recursive:true,force:true});console.log("Exported "+Object.keys(manifest.files).length+" assets");
}catch(e){await rm(stage,{recursive:true,force:true});throw e;}
