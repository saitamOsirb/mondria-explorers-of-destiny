import test from "node:test";
import assert from "node:assert/strict";
import {readMacros,parseQuiz} from "./red-intro-preview.mjs";
import {NATURES,chooseQuestions,resolvePersonality,validPartners} from "./red-intro-model.mjs";
import {readFile} from "node:fs/promises";
test("source macros retain text across continuation lines",()=>{
 const source='#define EXAMPLE (_( \\\n    "A\\n" \\\n    "B{WAIT_PRESS}C"))\n#define OTHER (_("D"))';
 assert.deepEqual(readMacros(source),{EXAMPLE:"A\nB\n\nC",OTHER:"D"});
});
test("8 distinct categories and no random Brave followup",()=>{
 const q=[...NATURES,"MISC"].flatMap(category=>[1,2].map(i=>({id:category+"_Q"+i,category})));
 q.push({id:"BRAVE_Q2B",category:"BRAVE"});
 const selected=chooseQuestions(q,()=>0);
 assert.equal(selected.length,8);assert.equal(new Set(selected.map(x=>x.category)).size,8);
 assert.ok(!selected.some(x=>x.id==="BRAVE_Q2B"));
});
test("original starter and circular tie order; partner types cannot overlap",()=>{
 assert.deepEqual(resolvePersonality({IMPISH:4},0,()=>0),{nature:"IMPISH",species:25});
 assert.deepEqual(resolvePersonality({IMPISH:4},1,()=>0),{nature:"IMPISH",species:104});
 assert.equal(resolvePersonality({},1,()=>0.999).nature,"QUIRKY");
 assert.ok(!validPartners(1).includes(152));
 assert.ok(!validPartners(25).includes(25));
 assert.ok(validPartners(25).includes(7));
});
test("real source optional", {skip:!process.env.PMD_RED_REFERENCE}, async()=>{
 const root=process.env.PMD_RED_REFERENCE;
 const files=await Promise.all(["src/data/personality_test1.h","src/data/locale/personality_test1_usa.h","src/data/personality_test2.h"].map(p=>readFile(root+"/"+p,"utf8")));
 const q=parseQuiz(...files);assert.equal(q.questions.length,56);
});


test("original welcome order and art decode when reference is available",{skip:!process.env.PMD_RED_REFERENCE},async()=>{
 const {join}=await import("node:path");
 const {readWelcomeSequence,loadOriginalQuizArt}=await import("./red-intro-art.mjs");
 const root=process.env.PMD_RED_REFERENCE;
 const lines=readWelcomeSequence(await readFile(join(root,"data/scripts/personality_test.inc"),"utf8"));
 assert.equal(lines.length,6);
 const art=await loadOriginalQuizArt(root);
 assert.equal(art.frames.length,63);assert.equal(art.durationTicks,8);
 assert.equal(art.frames[0].readUInt32BE(16),240);
 assert.equal(art.frames[0].readUInt32BE(20),160);
 assert.notDeepEqual(art.frames[0],art.frames[1]);
 assert.equal(art.fullFrames.length,63);
 assert.equal(art.fullFrames[0].readUInt32BE(16),480);
 assert.equal(art.fullFrames[0].readUInt32BE(20),384);
 assert.equal(art.anchorX,240);assert.equal(art.anchorY,152);
});

test("dialogue pages fit the authored text viewport",async()=>{
 const {introPages}=await import("./red-intro-model.mjs");
 const pages=introPages("A long introduction that would otherwise overflow the available width of the game screen.\nAnother line.\n\nNext message.");
 assert.ok(pages.every(p=>p.split("\n").length<=3&&p.split("\n").every(l=>l.length<=34)));
 assert.ok(pages.at(-1).includes("Next message"));
});
test("back restores scores and the conditional question without double counting",async()=>{
 const {advanceIntroState,createIntroHistory}=await import("./red-intro-model.mjs");
 const q={id:"BRAVE_Q2A",text:"Question",answers:[{text:"Branch",value:99,effects:{}},{text:"Skip",value:1,effects:{TIMID:2}}]};
 const follow={id:"BRAVE_Q2B",text:"Follow",answers:[{text:"Answer",value:0,effects:{BRAVE:4}}]};
 const quiz={questions:[q,follow]};
 const initial={phase:"question",page:0,index:0,order:[q],scores:{},followup:false};
 const nav=createIntroHistory(initial);
 nav.forward(advanceIntroState(nav.state,quiz,99));assert.equal(nav.state.followup,true);
 nav.forward(advanceIntroState(nav.state,quiz,0));assert.deepEqual(nav.state.scores,{BRAVE:4});
 nav.back();assert.equal(nav.state.followup,true);assert.deepEqual(nav.state.scores,{});
 nav.back();assert.equal(nav.state.followup,false);
 nav.forward(advanceIntroState(nav.state,quiz,1));assert.deepEqual(nav.state.scores,{TIMID:2});
});
test("standard gamepad labels and physical controls",async()=>{
 const {gamepadLabels,gamepadActions}=await import("./red-intro-model.mjs");
 assert.deepEqual(gamepadLabels("DualSense"),{confirm:"Cruz",back:"Círculo"});
 assert.equal(gamepadLabels("Xbox").confirm,"A");
 assert.equal(gamepadLabels("Nintendo Switch").confirm,"B");
 assert.deepEqual(gamepadActions({mapping:"",buttons:[],axes:[]}),[]);
 const buttons=Array.from({length:16},(_,i)=>({pressed:i===0||i===13}));
 assert.deepEqual(gamepadActions({mapping:"standard",buttons,axes:[0,0]}),["confirm","down"]);
});

test("viewport fits Full HD, 4K and high-DPI without stretching original pixels",async()=>{
 const {fitIntroViewport}=await import("./red-intro-model.mjs");
 assert.deepEqual(fitIntroViewport(1920,1080),{width:1440,height:960,pixelWidth:1440,pixelHeight:960,scale:6,integer:true});
 assert.equal(fitIntroViewport(3840,2160).scale,13);
 const retina=fitIntroViewport(960,540,2);
 assert.equal(retina.width,720);assert.equal(retina.pixelWidth,1440);
 const small=fitIntroViewport(200,100);
 assert.equal(small.integer,false);assert.equal(small.width,150);assert.equal(small.height,100);
});

test("panoramic backdrop covers every screen without stretching the source",async()=>{
 const {fitIntroBackdrop}=await import("./red-intro-model.mjs");
 const art={fullWidth:480,fullHeight:384,height:160,anchorX:240,anchorY:152};
 for(const [w,h,dpr] of [[1920,1080,1],[3840,2160,1],[3440,1440,1],[390,844,2],[7680,1080,1],[960,540,1.5]]){
  for(const smooth of [false,true]){
   const b=fitIntroBackdrop(w,h,dpr,art,{smooth});
   assert.ok(b.left<=0&&b.top<=0);
   assert.ok(b.left+b.width>=w-1e-8&&b.top+b.height>=h-1e-8);
   assert.ok(Math.abs(b.width/b.height-480/384)<1e-9);
   if(!smooth)assert.equal(b.scale%1,0);
  }
 }
});

test("awakening advances after the quiz, supports name, and keeps QA history",async()=>{
 const {advanceIntroState,introView,createIntroHistory}=await import("./red-intro-model.mjs");
 const quiz={end:"End",awakening:[{text:"First",speaker:"narrator",scene:"dark"},{text:"Name?",speaker:"hero",scene:"woods",nameInput:true},{text:"{NAME_0} / {NAME_1}",speaker:"partner",scene:"woods"}]};
 const nav=createIntroHistory({phase:"end",page:0,result:{species:25},partner:7,nickname:"Shell"});
 nav.forward(advanceIntroState(nav.state,quiz));assert.equal(introView(nav.state,quiz).mode,"wake-dark");
 nav.forward(advanceIntroState(nav.state,quiz));assert.equal(introView(nav.state,quiz).heroName,true);
 nav.replace({...nav.state,heroName:""});
 assert.equal(advanceIntroState(nav.state,quiz),nav.state);
 nav.replace({...nav.state,heroName:"Pika"});
 nav.forward(advanceIntroState(nav.state,quiz));assert.equal(introView(nav.state,quiz).text,"Pika / Shell");
 nav.forward(advanceIntroState(nav.state,quiz));assert.equal(introView(nav.state,quiz).finished,true);
 nav.back();assert.equal(nav.state.heroName,"Pika");
});
test("local original woods script and map", {skip:!process.env.PMD_RED_REFERENCE},async()=>{
 const {loadAwakening}=await import("./red-awakening.mjs");
 const scene=await loadAwakening(process.env.PMD_RED_REFERENCE);
 assert.equal(scene.steps[0].scene,"dark");
 assert.equal(scene.steps.filter(s=>s.nameInput).length,1);
 assert.ok(scene.steps.some(s=>s.speaker==="butterfree"));
 assert.equal(scene.png.readUInt32BE(16),240);
 assert.equal(scene.png.readUInt32BE(20),160);
});

test("local language packs preserve mechanics and reject incomplete or altered placeholders",async()=>{
 const {dialogueCatalog,validateDialoguePack,localizeQuiz}=await import("./red-intro-i18n.mjs");
 const quiz={welcome:["Hi"],questions:[{id:"Q",category:"A",text:"Q?",answers:[{value:99,text:"A",effects:{BRAVE:2}}]}],descriptions:{HARDY:"Hardy"},gender:"Gender",genderOptions:["A","B"],reveal:"{POKEMON_0}",partner:"Partner",nickname:"Name",end:"End",awakening:[{text:"{NAME_1}",speaker:"partner",butterfree:true}]};
 const en=dialogueCatalog(quiz);assert.throws(()=>validateDialoguePack(en,{}),/Incomplete/);
 assert.throws(()=>validateDialoguePack(en,{...en,reveal:"No token"}),/Placeholder/);
 const localized=localizeQuiz(quiz,validateDialoguePack(en,{...en,"question.Q":"¿Q?"}));
 assert.equal(localized.questions[0].text,"¿Q?");
 assert.deepEqual(localized.questions[0].answers[0].effects,{BRAVE:2});
 assert.equal(localized.awakening[0].butterfree,true);
});
test("Butterfree is present only after its original sector activation", {skip:!process.env.PMD_RED_REFERENCE},async()=>{
 const {loadAwakening}=await import("./red-awakening.mjs");
 const scene=await loadAwakening(process.env.PMD_RED_REFERENCE);
 const first=scene.steps.findIndex(s=>s.arrival);
 assert.ok(first>0);assert.equal(scene.steps[first-1].butterfree,false);
 assert.ok(scene.steps.slice(first).every(s=>s.butterfree));
 assert.equal(scene.butterfreePath.length,9);
 assert.deepEqual(scene.butterfreePath.at(-1),{x:216,y:172});
 assert.ok(scene.steps.some(s=>s.music===10));
});

test("ROM language discovery requires contiguous exact five-language records",async()=>{
 const {discoverRomLanguagePacks}=await import("./red-intro-rom-locales.mjs");
 const rom=Buffer.alloc(512);
 const strings=["Hello","Hallo","Bonjour","Ciao","Hola"];
 let cursor=128;
 rom.writeUInt32LE(0x08000000+cursor,0);
 for(let i=0;i<strings.length;i++){
  if(i)rom.writeUInt16LE(cursor-128,2+i*2);
  cursor+=rom.write(strings[i],cursor,"latin1")+1;
 }
 const result=discoverRomLanguagePacks(rom,{welcome:"Hello"});
 assert.equal(result.complete.es.welcome,"Hola");
 const incomplete=discoverRomLanguagePacks(rom,{welcome:"Hello",other:"Other"});
 assert.equal(incomplete.complete.es,undefined);
 assert.equal(incomplete.partial.es.welcome,"Hola");
 assert.deepEqual(incomplete.diagnostic.es.missing,["other"]);
});
