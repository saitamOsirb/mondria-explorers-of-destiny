/** Mechanics verified against pret/pmd-red personality_test1.c and personality_test2.c.
 * No game text or graphics are bundled. */
export const NATURES = ["HARDY","DOCILE","BRAVE","JOLLY","IMPISH","NAIVE","TIMID","HASTY","SASSY","CALM","RELAXED","LONELY","QUIRKY"];
export const SPECIES = {
  1:["Bulbasaur","grass","poison"],4:["Charmander","fire"],7:["Squirtle","water"],
  25:["Pikachu","electric"],52:["Meowth","normal"],54:["Psyduck","water"],
  66:["Machop","fighting"],104:["Cubone","ground"],133:["Eevee","normal"],
  152:["Chikorita","grass"],155:["Cyndaquil","fire"],158:["Totodile","water"],
  252:["Treecko","grass"],255:["Torchic","fire"],258:["Mudkip","water"],300:["Skitty","normal"]
};
export const PARTNERS = [4,1,7,25,152,158,155,255,252,258];
export const STARTERS = [[4,25],[1,152],[66,4],[7,158],[25,104],[158,133],[155,258],[255,300],[252,255],[258,1],[54,7],[104,54],[52,252]];
export function validPartners(hero) {
  if (!SPECIES[hero]) throw Error("Unknown starter");
  return PARTNERS.filter(id=>!SPECIES[id].slice(1).some(type=>SPECIES[hero].slice(1).includes(type)));
}
export function chooseQuestions(questions, random=Math.random) {
  let remaining=questions.filter(q=>q.id!=="BRAVE_Q2B");
  const selected=[];
  for(let i=0;i<8;i++){
    if(!remaining.length)throw Error("Insufficient question categories");
    const q=remaining[Math.floor(random()*remaining.length)];
    selected.push(q);
    remaining=remaining.filter(other=>other.category!==q.category);
  }
  return selected;
}
export function resolvePersonality(scores, gender, random=Math.random) {
  if(gender!==0&&gender!==1)throw Error("Invalid gender");
  let winner=Math.floor(random()*NATURES.length);
  const start=winner;
  for(let i=1;i<NATURES.length;i++){
    const current=(start+i)%NATURES.length;
    if((scores[NATURES[current]]??0)>(scores[NATURES[winner]]??0))winner=current;
  }
  return {nature:NATURES[winner],species:STARTERS[winner][gender]};
}

/** QA navigation only. Every transition returns a new snapshot, so going
 * back removes the answer and its points, including the conditional branch. */
export function introPages(copy, width=34, rows=3) {
  return copy.split(/\n\s*\n/).flatMap(block=>{
    const lines=block.split("\n").flatMap(line=>{
      const out=[];let current="";
      for(const word of line.trim().split(/\s+/)){
        if(current && current.length+1+word.length>width){out.push(current);current="";}
        current+=(current?" ":"")+word;
      }
      out.push(current);return out;
    });
    const pages=[];for(let i=0;i<lines.length;i+=rows)pages.push(lines.slice(i,i+rows).join("\n"));
    return pages;
  });
}
export function newIntroState(quiz,random=Math.random){
  return {phase:"welcome",page:0,index:0,order:chooseQuestions(quiz.questions,random),scores:{},followup:false,result:null,partner:null,nickname:"",tie:random()};
}
export function resumeIntroState(quiz,hero,heroName=""){
  if(!SPECIES[hero])throw Error("Unsupported saved protagonist");
  return {...newIntroState(quiz),phase:"partner-prompt",result:{species:hero},heroName};
}
export function introView(state,quiz){
  const {phase,page,result,partner}=state;
  let label="",copy="",mode="question",options=[],portrait=null;
  if(phase==="welcome"){label="Introducción";copy=quiz.welcome.join("\n\n");mode="welcome";}
  else if(phase==="question"){
    const q=state.followup?quiz.questions.find(q=>q.id==="BRAVE_Q2B"):quiz.questions.find(q=>q.id===state.order[state.index].id)??state.order[state.index];
    label="Pregunta "+(state.index+1)+" de 8"+(state.followup?" · continuación":"");copy=q.text;options=q.answers.map(a=>({text:a.text,value:a.value}));
  }else if(phase==="gender"){label="Pregunta final";copy=quiz.gender;options=quiz.genderOptions.map((text,value)=>({text,value}));}
  else if(phase==="personality"){label="Personalidad";copy=quiz.descriptions[result.nature];}
  else if(phase==="reveal"){label="Revelación";copy=quiz.reveal.replaceAll("{POKEMON_0}",SPECIES[result.species][0]);portrait=result.species;mode="reveal";}
  else if(phase==="partner-prompt"){label="Compañero";copy=quiz.partner;}
  else if(phase==="partner"){label="Selección del compañero";copy="Pokémon";mode="partner";options=validPartners(result.species).map(value=>({text:SPECIES[value][0],value}));}
  else if(phase==="nickname"){label="Nombre del compañero";copy=quiz.nickname;mode="reveal";portrait=partner;}
  else if(phase==="end"){label="Fin del cuestionario · sin guardar";copy=quiz.end;}
  else if(phase==="awakening"){
    const step=quiz.awakening[state.sceneIndex];
    label="Tiny Woods · "+step.speaker+" · variante de diálogo predeterminada";
    copy=step.text.replaceAll("{NAME_1}",state.nickname).replaceAll("{NAME_0}",state.heroName??"").replaceAll("{POKEMON_0}",SPECIES[result.species][0]).replaceAll("{NAME_3}","Caterpie");
    mode=step.scene==="dark"?"wake-dark":"wake-woods";
    if(step.scene==="woods")portrait=step.speaker==="hero"?result.species:step.speaker==="partner"?partner:step.speaker==="butterfree"?12:null;
  }else if(phase==="finished"){label="Fin de escena de prueba · sin guardar";copy="Tiny Woods · B1F\nPulsa continuar para entrar.";mode="wake-woods";}
  else{throw Error("Unknown intro phase "+phase);}
  const pages=introPages(copy,34,3);
  const safePage=Math.min(page,pages.length-1);
  const last=page>=pages.length-1;
  return {label,text:pages[safePage]??"",mode,options:last?options:[],portrait,butterfree:phase==="finished"||phase==="awakening"&&Boolean(quiz.awakening[state.sceneIndex].butterfree),arrival:phase==="awakening"&&Boolean(quiz.awakening[state.sceneIndex].arrival),
    nickname:phase==="nickname"&&last,heroName:phase==="awakening"&&Boolean(quiz.awakening[state.sceneIndex].nameInput)&&last,finished:phase==="finished",last};
}
export function advanceIntroState(state,quiz,value){
  const view=introView(state,quiz);
  if(!view.last)return {...state,page:state.page+1};
  if(view.options.length&&!view.options.some(a=>a.value===value))return state;
  const next=(phase,extra={})=>({...state,phase,page:0,...extra});
  switch(state.phase){
    case "welcome":return next("question");
    case "question":{
      const q=state.followup?quiz.questions.find(q=>q.id==="BRAVE_Q2B"):state.order[state.index];
      const answer=q.answers.find(a=>a.value===value);
      if(answer.value===99)return next("question",{followup:true});
      const scores={...state.scores};
      for(const [k,v] of Object.entries(answer.effects))scores[k]=(scores[k]??0)+v;
      const index=state.index+1;
      return next(index===state.order.length?"gender":"question",{scores,index,followup:false});
    }
    case "gender":return next("personality",{result:resolvePersonality(state.scores,value,()=>state.tie)});
    case "personality":return next("reveal");
    case "reveal":return next("partner-prompt");
    case "partner-prompt":return next("partner");
    case "partner":return next("nickname",{partner:value,nickname:SPECIES[value][0]});
    case "nickname":return state.nickname.trim()?next("end",{nickname:state.nickname.trim()}):state;
    case "end":return next("awakening",{sceneIndex:0,heroName:state.heroName||SPECIES[state.result.species][0]});
    case "awakening":{
      if(view.heroName&&!state.heroName.trim())return state;
      const sceneIndex=state.sceneIndex+1;
      return sceneIndex<quiz.awakening.length?next("awakening",{sceneIndex,heroName:state.heroName.trim()}):next("finished");
    }
    default:return state;
  }
}
export function createIntroHistory(initial){
  let current=initial;const history=[];
  return {get state(){return current;},get canBack(){return history.length>0;},
    forward(next){if(next===current)return false;history.push(current);current=next;return true;},
    replace(next){current=next;},
    back(){if(!history.length)return false;current=history.pop();return true;}};
}
export function gamepadLabels(id){
  if(/dualshock|dualsense|playstation|sony|054c/i.test(id))return {confirm:"Cruz",back:"Círculo"};
  if(/nintendo|switch|joy-con|057e/i.test(id))return {confirm:"B",back:"A"};
  if(/xbox|xinput|045e/i.test(id))return {confirm:"A",back:"B"};
  return {confirm:"Botón inferior",back:"Botón derecho"};
}
export function gamepadActions(pad){
  if(!pad||pad.mapping!=="standard")return [];
  const pressed=i=>!!pad.buttons[i]?.pressed;
  const y=pad.axes[1]??0;
  return [pressed(0)&&"confirm",pressed(1)&&"back",(pressed(12)||y<-.65)&&"up",(pressed(13)||y>.65)&&"down"].filter(Boolean);
}

/** Preserve 240x160 logical pixels. Prefer integer physical-pixel scaling;
 * only use fractional fit if the available area is smaller than 1x. */
export function fitIntroViewport(width,height,dpr=1){
  const ratio=Number.isFinite(dpr)&&dpr>0?dpr:1;
  const max=Math.max(0,Math.min(width*ratio/240,height*ratio/160));
  const integer=max>=1;
  const scale=integer?Math.floor(max):max;
  return {width:240*scale/ratio,height:160*scale/ratio,pixelWidth:Math.round(240*scale),pixelHeight:Math.round(160*scale),scale,integer};
}

/** Cover the monitor using the full original map, without stretching or
 * exposing transparent/empty space outside its bounds. Anchor the original
 * camera's center; round placement to physical pixels in crisp mode. */
export function fitIntroBackdrop(width,height,dpr,art,{smooth=false}={}){
  const ratio=Number.isFinite(dpr)&&dpr>0?dpr:1;
  const w=Math.max(0,width)*ratio,h=Math.max(0,height)*ratio;
  const min=Math.max(w/art.fullWidth,h/art.fullHeight,h/art.height);
  const scale=smooth?min:Math.max(1,Math.ceil(min));
  const imageW=art.fullWidth*scale,imageH=art.fullHeight*scale;
  const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
  let x=clamp(w/2-art.anchorX*scale,w-imageW,0);
  let y=clamp(h/2-art.anchorY*scale,h-imageH,0);
  if(!smooth){x=Math.round(x);y=Math.round(y);}
  return {width:imageW/ratio,height:imageH/ratio,left:x/ratio,top:y/ratio,scale};
}
