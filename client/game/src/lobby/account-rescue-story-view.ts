import {MAGNEMITE_REWARD_PAGES} from "./account-magnemite-scene.mjs";
import {loadThunderwavePackage,thunderwavePages,THUNDERWAVE_ENTRY_STEP,THUNDERWAVE_RETRY_STEP,THUNDERWAVE_DEFEAT_STEP,THUNDERWAVE_DREAM_STEP,THUNDERWAVE_MAILBOX_STEP,THUNDERWAVE_MAILBOX_WARNING_STEP,THUNDERWAVE_MAILBOX_REMINDER_STEP,isThunderwavePresentation} from "./account-thunderwave-pages.js";
import {loadAccountBasePackage,basePages,baseChoice,type BaseChoice,type BasePage} from "./account-base-pages.js";
import {rescueDialogueVariant} from "./account-partner-talk.js";
import {reunionMessageWindow,reunionClosingWindow} from "./account-reunion-timeline.js";
import {REUNION_GROUPS,validateReunionPackage,reunionPages,type ReunionPage,type ReunionPackage} from "./account-reunion-pages.js";
import { activeGamepad } from "../../../src/shared/browser/gamepad/gamepad-device.js";
import { inputPrompt } from "../../../src/shared/browser/gamepad/input-prompts.js";
import {ACCOUNT_STORY_AUDIO,accountStoryMusic,createAccountStoryAudio} from "./account-story-audio.js";
import {ensureExplorersDialogStyle} from "./explorers-dialog-ui.js";
import {startAccountGroundScene,type AccountGroundController} from "./account-ground-story.js";
import {introCinematicShots} from "./intro-cutscene-script.js";
import type {AccountCampaignSave} from "./account-save-selector.js";

export const ACCOUNT_STORY_BEATS=["rescue-celebration","rescue-base-arrival","resume","magnemite-briefing"] as const;
const ACCOUNT_STORY_LENGTHS=[3,3,2,3] as const;
export const ACCOUNT_STORY_TOTAL=ACCOUNT_STORY_LENGTHS.reduce<number>((total,count)=>total+count,0);
export const ACCOUNT_THUNDERWAVE_TOTAL=5;
export function accountStoryShot(step:number,language:string,save:Pick<AccountCampaignSave,"heroName"|"partnerName">){
 if(step===THUNDERWAVE_MAILBOX_STEP||step===THUNDERWAVE_MAILBOX_WARNING_STEP||step===THUNDERWAVE_MAILBOX_REMINDER_STEP){const shot=introCinematicShots("resume","en",save.heroName,save.partnerName)[1]!;const reminder=step===THUNDERWAVE_MAILBOX_REMINDER_STEP;return {beat:reminder?"thunderwave-mail-reminder" as const:step===THUNDERWAVE_MAILBOX_WARNING_STEP?"thunderwave-mail-warning" as const:"thunderwave-mailbox" as const,shot:{...shot,take:0,line:"",speaker:reminder?"hero" as const:"narrator" as const},index:5,count:1,rest:null};}
 if(step===THUNDERWAVE_DREAM_STEP){const shot=introCinematicShots("resume","en",save.heroName,save.partnerName)[1]!;return {beat:"thunderwave-dream" as const,shot:{...shot,take:0,line:"",speaker:"hero" as const},index:5,count:1,rest:null};}
 if(step===THUNDERWAVE_DEFEAT_STEP){const shot=introCinematicShots("resume","en",save.heroName,save.partnerName)[1]!;return {beat:"resume" as const,shot:{...shot,take:0,line:"",speaker:"narrator" as const},index:4,count:1,rest:"dawn" as const};}
 if(step===THUNDERWAVE_RETRY_STEP){const shot=introCinematicShots("magnemite-return","en",save.heroName,save.partnerName)[0]!;return {beat:"thunderwave-retry" as const,shot:{...shot,take:0,line:"",speaker:"guide" as const},index:4,count:1,rest:null};}
 if(step===THUNDERWAVE_ENTRY_STEP){
  const shot=introCinematicShots("magnemite-return","en",save.heroName,save.partnerName)[0]!;
  return {beat:"thunderwave-arrival" as const,shot:{...shot,take:0,line:"",speaker:"magnemite" as const},index:4,count:1,rest:null};
 }
 if(!Number.isInteger(step)||step<0||step>=ACCOUNT_STORY_TOTAL+ACCOUNT_THUNDERWAVE_TOTAL)return null;
 const locale=language==="es"?"es":language==="pt-BR"?"pt-BR":"en";
 if(step>=ACCOUNT_STORY_TOTAL){
  const take=step-ACCOUNT_STORY_TOTAL;
  const tr=(es:string,en:string,pt:string)=>locale==="es"?es:locale==="pt-BR"?pt:en;
  if(take===2){
   const shot=introCinematicShots("rescue-base-arrival",locale,save.heroName,save.partnerName)[0]!;
   return {beat:"post-thunderwave-base" as const,shot:{...shot,take:0,line:tr("La misión salió bien. Volvamos a descansar.","Our rescue went well. Let’s get some rest.","A missão correu bem. Vamos descansar."),speaker:"guide" as const},index:4,count:3,rest:null};
  }
  if(take===4){
   const shot=introCinematicShots("rescue-base-arrival",locale,save.heroName,save.partnerName)[1]!;
   return {beat:"post-thunderwave-base" as const,shot:{...shot,take:1,line:tr("¡Buenos días! Revisemos el buzón.","Good morning! Let’s check the mailbox.","Bom dia! Vamos verificar a caixa de correio."),speaker:"guide" as const},index:5,count:2,rest:null};
  }
  if(take<2){
   const shot=introCinematicShots("magnemite-return",locale,save.heroName,save.partnerName)[take]!;
   const lines=[
    tr("¡Bzzzt! ¡Nos habéis encontrado! La fuerza que nos mantenía unidos está desapareciendo.","Bzzzt! You found us! The force holding us together is fading.","Bzzzt! Vocês nos acharam! A força que nos mantinha juntos está desaparecendo."),
    tr("¡Gracias por traerlos de vuelta! Aceptad 500 Poké, una Semilla Revivir y una Baya Safre como agradecimiento.","Thank you for bringing them back! Please accept 500 Poké, a Reviver Seed and a Rawst Berry.","Obrigado por trazê-los de volta! Aceitem 500 Poké, uma Semente Reviver e uma Fruta Rawst."),
    tr("¡Todos están a salvo! Volvamos a nuestro refugio; mañana te enseñaré dónde se reúnen los demás equipos.","Everyone is safe! Let's return to our base; tomorrow I'll show you where the other teams gather.","Todos estão a salvo! Vamos voltar à base; amanhã vou mostrar onde as outras equipes se reúnem.")
   ];
   return {beat:"magnemite-return" as const,shot:{...shot,line:lines[take]!,speaker:take===2?"guide" as const:"magnemite" as const},index:4,count:3,rest:null};
  }
  const night=false;
  const shot=introCinematicShots("resume",locale,save.heroName,save.partnerName)[night?0:1]!;
  return {beat:"resume" as const,shot:{...shot,line:night?tr("Tras reunir a los Magnemite, el equipo descansa hasta el amanecer.","After reuniting the Magnemite, the team rests until dawn.","Após reunir os Magnemite, a equipe descansa até o amanhecer."):tr("Ya es de mañana. Mi compañero quiere enseñarme Plaza Pokémon y el tablón de rescates de Pelipper.","It's morning. My partner wants to show me Pokémon Square and Pelipper's rescue board.","Já amanheceu. Meu parceiro quer me mostrar a Praça Pokémon e o quadro de resgates do Pelipper."),speaker:night?"narrator" as const:"hero" as const},index:5,count:2,rest:night?"night" as const:"dawn" as const};
 }
 let take=step,index=0;
 while(take>=ACCOUNT_STORY_LENGTHS[index]!){take-=ACCOUNT_STORY_LENGTHS[index]!;index++;}
 const beat=ACCOUNT_STORY_BEATS[index]!;
 const shot=introCinematicShots(beat,locale,save.heroName,save.partnerName)[take];
 if(!shot)return null;
 const tr=(es:string,en:string,pt:string)=>locale==="es"?es:locale==="pt-BR"?pt:en;
 // Independent campaign uses the original entry, exterior and interior maps.
 const rest=beat==="resume"?(take===0?"night":"dawn"):null;
 const revised=beat==="rescue-celebration"&&take===2?tr("¡Lo conseguimos! Ven conmigo; conozco un lugar donde puedes quedarte.","We did it! Come with me; I know a place where you can stay.","Conseguimos! Venha comigo; conheço um lugar onde você pode ficar."):
 beat==="rescue-base-arrival"&&take===0?tr("¡Llegamos! Esta será tu casa. Aquí podrás descansar.","Here we are! This will be your home, where you can rest.","Chegamos! Esta será sua casa, onde você poderá descansar."):
 beat==="rescue-base-arrival"&&take===1?tr("¿Y si formamos un equipo de rescate? Podríamos ayudar a otros Pokémon como hoy. ¿Cómo llamaremos al equipo?","What if we form a rescue team? We could help other Pokémon, just like today. What shall we call our team?","Que tal formarmos uma equipe de resgate? Podemos ajudar outros Pokémon, como hoje. Como vamos chamar nossa equipe?"):
 beat==="magnemite-briefing"&&take===0?tr("¡Buenos días! Te estaba esperando. En el buzón está el kit de inicio para nuestro equipo. Incluye una caja para guardar objetos.","Good morning! I was waiting for you. The mailbox contains our rescue team starter kit, including a toolbox.","Bom dia! Estava esperando você. A caixa de correio tem o kit inicial da equipe, incluindo uma caixa para itens."):
 beat==="magnemite-briefing"&&take===1?tr("¡Mira, Pelipper! Ha traído una carta. Veamos quién necesita nuestra ayuda.","Look, Pelipper! A letter has arrived. Let’s see who needs our help.","Olhe, Pelipper! Chegou uma carta. Vamos ver quem precisa da nossa ajuda."):
 beat==="magnemite-briefing"&&take===2?tr("Soy Magnemite. Dos de mis compañeros quedaron unidos tras un accidente en Cueva Onda Trueno. ¿Podéis venir a rescatarlos?","I am Magnemite. Two of my friends became stuck together after an accident in Thunderwave Cave. Can you come rescue them?","Sou Magnemite. Dois amigos ficaram presos um ao outro após um acidente na Caverna Onda Trovoada. Podem resgatá-los?"):shot.line;
 const line=rest==="night"?tr("La noche cae sobre nuestra nueva base. Tras el primer rescate, el equipo descansa.","Night falls over our new base. After the first rescue, the team rests.","A noite cai sobre nossa nova base. Após o primeiro resgate, a equipe descansa."):
 rest==="dawn"?tr("Ya es de mañana. Voy a salir a buscar a mi compañero.","It is morning already. I will go outside to find my partner.","Já é de manhã. Vou sair para encontrar meu parceiro."):
 beat==="rescue-base-arrival"&&take===2?tr("Este será nuestro hogar. Descansemos y mañana comenzaremos como equipo de rescate.","This will be our home. Let's rest and start as a rescue team tomorrow.","Este será nosso lar. Vamos descansar e começar como equipe de resgate amanhã."):revised;
 const speaker=beat==="rescue-base-arrival"?"guide":beat==="resume"&&take===1?"hero":beat==="magnemite-briefing"?(take===2?"magnemite":"guide"):shot.speaker;
 return {beat:step===10?"magnemite-letter" as const:beat,shot:{...shot,line,speaker},index,count:ACCOUNT_STORY_LENGTHS[index]!,rest};
}
export interface AccountStoryView { update(step:number):void; dispose():void }
/** Animated rescue scene renderer. */
export function mountAccountStory(host:HTMLElement,save:AccountCampaignSave,language:string,onAdvance:(step:number,teamName?:string)=>boolean,volume:number,onBack:()=>void=()=>{},effectsVolume=.85):AccountStoryView{
 const doc=host.ownerDocument,win=doc.defaultView!,es=language==="es",pt=language==="pt-BR";
 const variant=rescueDialogueVariant(save.partner);
 const t=(a:string,b:string,c:string)=>es?a:pt?c:b;
 ensureExplorersDialogStyle(doc);
 const section=doc.createElement("section");section.dataset.accountRescueStory="true";section.lang=language;
 section.style.cssText="position:absolute;inset:0;width:100%;height:100%;overflow:hidden;background:#071d2d;isolation:isolate";
 const style=doc.createElement("style");style.textContent=`
 [data-account-rescue-story] .story-surface{position:absolute;inset:0;overflow:hidden;transition:filter .7s ease,opacity .7s ease}
 [data-account-rescue-story][data-rest="night"] .story-surface{filter:brightness(.35) saturate(.65) hue-rotate(18deg)}
 @media(prefers-reduced-motion:reduce){[data-account-rescue-story] .story-surface{transition:none}}
 [data-account-rescue-story][data-page-mode="dark"] .story-surface{visibility:hidden}
 [data-account-rescue-story][data-page-mode="dark"]{background:#05070b!important}
 [data-account-rescue-story][data-page-mode="dark"] .story-dialog{position:absolute;inset:0;width:100%;max-width:none;height:100%;transform:none;display:grid;place-items:center;padding:0;background:none!important;border:0!important;border-image:none!important;box-shadow:none!important;color:#fff4d4;text-shadow:1px 2px #171717}
 [data-account-rescue-story][data-page-mode="dark"] .story-dialog::before,[data-account-rescue-story][data-page-mode="dark"] .story-dialog::after{display:none}
 [data-account-rescue-story][data-page-mode="dark"] .story-line{width:min(780px,88vw);min-height:0;text-align:center;font-size:clamp(16px,2.2vw,24px);line-height:1.65;letter-spacing:.04em}
 [data-account-rescue-story][data-page-mode="dark"] .story-line .rpg-portrait-frame{display:none}
 [data-account-rescue-story][data-page-mode="dark"] .story-controls{position:absolute;left:50%;bottom:max(28px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(540px,90vw);justify-content:center;gap:12px;color:#d4c6a3}
 [data-account-rescue-story][data-page-mode="dark"] .story-controls>span:first-child{display:none}
 [data-account-rescue-story][data-page-mode="dark"] .story-back{color:#c9bea5}
 [data-account-rescue-story][data-page-mode="dark"] .story-controls .rpg-hint{color:#e4d5b7}
 [data-account-rescue-story][data-page-mode="dark"] .story-dialog>.rpg-hint:not([hidden]){position:absolute;top:60%;left:50%;transform:translateX(-50%);width:min(640px,85vw);color:#e4d5b7;text-align:center}
 [data-account-rescue-story][data-page-mode="dark"] .story-line[hidden]{display:none}

 [data-account-rescue-story][data-page-mode="dark"] .rpg-title{display:none}
 [data-account-rescue-story] .story-surface canvas{position:absolute;display:block;max-width:none;max-height:none;image-rendering:pixelated}
 [data-account-rescue-story] .story-dialog{position:absolute;z-index:2;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(740px,92%);box-sizing:border-box}
 [data-account-rescue-story] .story-line{display:flex;align-items:center;gap:12px;min-height:72px;font:inherit}
 [data-account-rescue-story] .story-line>span:last-child{min-width:0;flex:1}
 [data-account-rescue-story] .story-controls{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;color:#775332;font:12px "Lucida Console",Consolas,monospace}
 [data-account-rescue-story] .story-back{background:transparent;border:0;color:#694a2e;font:inherit;cursor:pointer;padding:4px 8px}
 [data-account-rescue-story] .team-name-input{display:block;width:100%;max-width:300px;margin:8px auto;padding:8px 12px;background:#fdf0cb;border:2px solid #9a7842;color:#49331f;font:inherit;box-sizing:border-box}
 [data-account-rescue-story] .team-name-input[hidden]{display:none}
 [data-account-rescue-story] button:disabled{opacity:.55;cursor:default}
 @media(max-height:540px){[data-account-rescue-story] .story-dialog{padding:8px 12px;bottom:8px}[data-account-rescue-story] .story-line{min-height:38px;font-size:13px}[data-account-rescue-story] .story-line .rpg-portrait-frame{width:64px;height:64px}[data-account-rescue-story] .story-controls{margin-top:4px}[data-account-rescue-story] .story-back{padding:5px 10px;font-size:12px}}
 `;
 const surface=doc.createElement("div");surface.className="story-surface";
 const panel=doc.createElement("div");panel.className="story-dialog explorers-rpg-window";panel.setAttribute("aria-live","polite");
 const speaker=doc.createElement("strong");speaker.className="rpg-title";
 const row=doc.createElement("div");row.className="story-line";
 const portraitFrame=doc.createElement("span");portraitFrame.className="rpg-portrait-frame";portraitFrame.hidden=true;
 const portrait=doc.createElement("img");portrait.className="rpg-portrait";portrait.alt="";portrait.onerror=()=>{const fallback=portrait.dataset.fallback;if(fallback&&portrait.getAttribute("src")!==fallback){delete portrait.dataset.fallback;portrait.src=fallback;}else portraitFrame.hidden=true;};portrait.onload=()=>{if(portrait.getAttribute('src'))portraitFrame.hidden=false;};portraitFrame.append(portrait);
 const line=doc.createElement("span");row.append(portraitFrame,line);
 const controls=doc.createElement("div");controls.className="story-controls";
 const counter=doc.createElement("span"),next=doc.createElement("button");next.type="button";next.className="rpg-advance";next.append(inputPrompt(doc, "Enter", 0), " ", t("Continuar","Continue","Continuar"));
 const back=doc.createElement("button");back.type="button";back.className="story-back";back.textContent=t("Volver a partidas","Back to saves","Voltar às partidas");back.onclick=onBack;
 counter.className="rpg-hint";const retry=doc.createElement("button");retry.type="button";retry.className="rpg-advance";retry.hidden=true;retry.textContent=t("Reintentar escena","Retry scene","Tentar cena novamente");retry.onclick=()=>{if(current>=0){++sceneGeneration;controller?.dispose();controller=null;beat=null;view.update(current);}};
 const detail=doc.createElement("p");detail.className="rpg-hint";detail.hidden=true;detail.setAttribute("role","status");
 const audioHint=doc.createElement("span");audioHint.className="rpg-hint";audioHint.hidden=true;audioHint.setAttribute("role","status");
 const unlock=doc.createElement("button");unlock.type="button";unlock.className="story-back";unlock.hidden=true;unlock.textContent=t("Activar audio","Enable audio","Ativar áudio");
 const teamName=doc.createElement("input");teamName.className="team-name-input";teamName.hidden=true;teamName.maxLength=16;teamName.autocomplete="off";teamName.placeholder=t("Nombre del equipo","Team name","Nome da equipe");teamName.setAttribute("aria-label",teamName.placeholder);
 const choiceRow=doc.createElement("div");choiceRow.hidden=true;choiceRow.style.cssText="display:flex;justify-content:center;gap:12px;margin:8px 0";choiceRow.setAttribute("role","group");
 const yes=doc.createElement("button"),no=doc.createElement("button");
 for(const b of [yes,no]){b.type="button";b.className="rpg-advance";choiceRow.append(b);}
 choiceRow.style.display="none";
 controls.append(counter,back,retry,next,unlock,audioHint);panel.append(speaker,row,choiceRow,teamName,detail,controls);section.append(style,surface,panel);host.replaceChildren(section);
 let active=true,current=-1,beat:string|null=null,controller:AccountGroundController|null=null,raf=0,pressed=false;
 let sceneGeneration=0;
 let reunion:ReunionPackage|null=null, pages:(ReunionPage|BasePage)[]=[], pageIndex=0, loadingPages=false;
 let pageRequest=0,groundReady=false,closing=false,sending=false,closingDone=false;
 let decision:BaseChoice|null=null,refusal:BasePage[]|null=null,refusalIndex=0,decisionAccepted=false,choiceActive=false,choiceIndex=0;
 let waitTimer=0,waiting=false;
 let pageVisible=true,missingOriginal=false,lastTake=-1,segment=0;
 const strictBase=(step:number)=>step>=3&&step<=10&&["en","es","de","fr","it"].includes(language);
 const segments=(page:ReunionPage|BasePage|undefined)=>page&&"mode" in page?page.text.split(/\n\n+/).filter(Boolean):page?[page.text]:[];
 const reveal=()=>{pageVisible=true;row.hidden=false;speaker.hidden=false;};
 const shownPage=()=>refusal?refusal[refusalIndex]:pages[pageIndex];
 function clearWait(){win.clearTimeout(waitTimer);waiting=false;}
 function decisionAtPage(){return segment>=segments(shownPage()).length-1&&!!decision&&!decisionAccepted&&(refusal?refusalIndex===refusal.length-1:pageIndex===decision.at);}
 function refreshChoices(){
  choiceActive=decisionAtPage()&&groundReady&&!loadingPages&&!waiting&&!sending;
  choiceRow.hidden=!choiceActive;choiceRow.style.display=choiceActive?"flex":"none";
  if(choiceActive&&decision){const labels=refusal?decision.repeatLabels:decision.labels;yes.textContent=labels.accept;no.textContent=labels.reject;yes.setAttribute("aria-pressed",String(choiceIndex===0));no.setAttribute("aria-pressed",String(choiceIndex===1));}
 }
 function choose(accept:boolean){
  if(!choiceActive||!decision)return;
  choiceActive=false;choiceIndex=0;segment=0;audio.cue(ACCOUNT_STORY_AUDIO.confirm);
  if(accept){decisionAccepted=true;refusal=null;pageIndex=decision.at+1;}
  else{refusal=decision.reject;refusalIndex=0;}
  paintReunionPage();
 }
 yes.onclick=()=>choose(true);no.onclick=()=>choose(false);
 const sceneAudio=(id:number)=>audio.sceneCue(id);
 const refreshAdvance=()=>{if(!pageVisible&&groundReady&&!waiting&&!loadingPages&&!closing)reveal();refreshChoices();next.disabled=missingOriginal||loadingPages||!groundReady||closing||sending||waiting||decisionAtPage();};

 const loadReunion=()=>fetch('/dungeon/reunion-local/pages.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('Local reunion package unavailable');return r.json();}).then(validateReunionPackage).catch(()=>null);
 const audio=createAccountStoryAudio(volume,effectsVolume,status=>{
  if(!active)return;
  // Dialogue SFX must not overwrite a failed refuge music diagnostic.
  if(status.channel!=="music"){if(status.kind==="missing")console.warn("Explorers SFX missing:",status.id);return;}
  if(status.kind==="ready"){unlock.hidden=true;audioHint.hidden=true;return;}
  audioHint.dataset.kind=status.kind;audioHint.dataset.id=String(status.id);audioHint.hidden=false;
  unlock.hidden=false;unlock.textContent=status.kind==="blocked"?t("Activar audio","Enable audio","Ativar áudio"):t("Reintentar música","Retry music","Tentar música novamente");
  audioHint.textContent=status.kind==="blocked"?t("Activa el audio con un botón o tecla.","Press a button or key to enable audio.","Pressione um botão ou tecla para ativar o áudio."):t("Falta o no se puede reproducir la música: ","Music missing or unplayable: ","Música ausente ou indisponível: ")+"/dungeon/awakening/audio/"+status.id+".webm";
 });
 unlock.onclick=()=>audio.retry();
 const unlockGesture=()=>audio.resume();
 section.addEventListener("pointerdown",unlockGesture);
 win.addEventListener("keydown",unlockGesture);
 back.onclick=()=>{audio.cue(ACCOUNT_STORY_AUDIO.back);onBack();};
 function advance(){if(!active||current<0||next.disabled||loadingPages)return;audio.resume();
  const rewardIndex=panel.dataset.rewardShown===undefined?-1:Number(panel.dataset.rewardShown);
  if(current===12&&rewardIndex>=0&&rewardIndex<MAGNEMITE_REWARD_PAGES.length-1){const i=rewardIndex+1,reward=MAGNEMITE_REWARD_PAGES[i]!;panel.dataset.rewardShown=String(i);line.textContent=t(reward.es,reward.en,reward.pt);audio.cue(ACCOUNT_STORY_AUDIO.reward);return;}
  const parts=segments(shownPage());if(rewardIndex<0&&segment+1<parts.length){segment++;line.textContent=parts[segment]!;if(segment===parts.length-1&&current===4&&!refusal&&pageIndex===pages.length-1&&!save.teamName)teamName.hidden=false;refreshAdvance();audio.cue(ACCOUNT_STORY_AUDIO.text);return;}
  segment=0;
  if(refusal){if(refusalIndex+1<refusal.length){refusalIndex++;paintReunionPage();audio.cue(ACCOUNT_STORY_AUDIO.text);}return;}
  if(pageIndex+1<pages.length){pageIndex++;paintReunionPage();audio.cue(ACCOUNT_STORY_AUDIO.text);return;}
  if(current===12&&!closingDone&&!closing&&rewardIndex<0){panel.dataset.rewardShown="0";speaker.textContent="";portraitFrame.hidden=true;const reward=MAGNEMITE_REWARD_PAGES[0]!;line.textContent=t(reward.es,reward.en,reward.pt);audio.cue(ACCOUNT_STORY_AUDIO.reward);return;}
  const name=teamName.hidden?undefined:teamName.value.trim();
  if(name!==undefined&&(!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(name)||[...name].length>16)){teamName.setCustomValidity(t("Introduce un nombre válido de 1 a 16 caracteres.","Enter a valid name of 1 to 16 characters.","Digite um nome válido de 1 a 16 caracteres."));teamName.reportValidity();return;}
  if((current===THUNDERWAVE_DEFEAT_STEP||current===9||current===THUNDERWAVE_ENTRY_STEP||current===THUNDERWAVE_RETRY_STEP||current===11||current===12||current===13||current===15)&&!closing&&!closingDone){closing=true;if(current===11||current===13||current===15)audio.fadeMusic(current===11?120:current===13?60:150);refreshAdvance();row.hidden=true;speaker.hidden=true;if(current===THUNDERWAVE_DEFEAT_STEP){delete section.dataset.pageMode;audio.setStep(14);}if(current===9)audio.sceneCue(451);controller?.setShot(current===THUNDERWAVE_DEFEAT_STEP?40:current===9?54:current===11?3:current===12?2:current===13?20:current===15?21:1);return;}
 const timeline=current===2&&pages.length?reunion?.timelines?.[String(variant)]:undefined;
  if(timeline&&!closing&&!closingDone){closing=true;refreshAdvance();row.hidden=true;speaker.hidden=true;controller?.setReunionWindow(timeline,reunionClosingWindow(timeline),sceneAudio);return;}
  sendCheckpoint(name);
 }
 function sendCheckpoint(name?:string){if(sending)return;
  if(onAdvance(current,name)){sending=true;audio.cue(ACCOUNT_STORY_AUDIO.confirm);refreshAdvance();teamName.disabled=true;}
 }
 teamName.oninput=()=>teamName.setCustomValidity("");
 next.onclick=advance;
 const key=(e:KeyboardEvent)=>{if(choiceActive&&!e.repeat&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter","z","Z"," "].includes(e.key)){e.preventDefault();if(e.key.startsWith("Arrow")){choiceIndex=1-choiceIndex;refreshChoices();(choiceIndex===0?yes:no).focus();}else choose(e.target===no?false:choiceIndex===0);return;}if(e.target===teamName){if(e.key==="Enter"&&!e.repeat){e.preventDefault();advance();}return;}if(e.repeat||e.target===back||e.target===retry||e.target===unlock||!["Enter","z","Z"," "].includes(e.key))return;e.preventDefault();advance();};
 win.addEventListener("keydown",key);
 let choiceDirection=0;
 function poll(){if(!active)return;const pad=doc.hasFocus()?activeGamepad(win):null;const down=!!pad?.buttons[0]?.pressed;
 const direction=pad?.buttons[14]?.pressed||(pad?.axes[0]??0)<-.6?-1:pad?.buttons[15]?.pressed||(pad?.axes[0]??0)>.6?1:0;
 if(choiceActive&&direction&&direction!==choiceDirection){choiceIndex=direction<0?0:1;refreshChoices();}choiceDirection=direction;
 if(down&&!pressed){if(!retry.hidden)retry.click();else if(choiceActive)choose(choiceIndex===0);else advance();}pressed=down;raf=win.requestAnimationFrame(poll);}
 pressed=!!win.navigator.getGamepads?.()?.find(p=>p?.connected)?.buttons[0]?.pressed;
 raf=win.requestAnimationFrame(poll);
 const icons=(id:number)=>"/dungeon/awakening/portrait/"+id+".webp";
 function paintReunionPage(){
  const page=shownPage();if(!page)return;clearWait();waiting=true;pageVisible=false;row.hidden=true;speaker.hidden=true;refreshAdvance();
  const timeline=current<3?reunion?.timelines?.[String(variant)]:undefined;
  if(timeline){groundReady=false;const index=REUNION_GROUPS[current]!+pageIndex;controller?.setReunionWindow(timeline,reunionMessageWindow(timeline,index),sceneAudio);}
  const visualTake=current===9?(page.mode==="overheard"?(pageIndex===0?58:57):pageIndex===1?56:55):current===8&&pageIndex===7?51:current===8&&pageIndex===6?50:current===8&&pageIndex===24?53:current===12?10+pageIndex:current===15?30+pageIndex:current===14?40:current===THUNDERWAVE_DEFEAT_STEP?41:page.take;
  if(current===15&&pageIndex===5)audio.cue(455);
  if(current===9&&pageIndex===0)audio.sceneCue(451);
  if(current===9&&page.mode==="overheard"&&pageIndex>0){audio.stopSceneCues();audio.sceneCue(501);}
  if(!timeline&&lastTake!==visualTake){lastTake=visualTake;groundReady=false;controller?.setShot(visualTake);}
  if(current>=3)teamName.hidden=current!==4||Boolean(save.teamName)||!!refusal||pageIndex!==pages.length-1||segments(page).length>1;
  if("mode" in page&&page.mode)section.dataset.pageMode=page.mode;else delete section.dataset.pageMode;
  const frames="waitFrames" in page?page.waitFrames:0;
  waitTimer=win.setTimeout(()=>{if(active){waiting=false;refreshAdvance();}},frames*1000/60);
  const id=page.speaker==="hero"?save.hero:page.speaker==="guide"?save.partner:page.speaker==="butterfree"?12:page.speaker==="caterpie"?10:page.speaker==="pelipper"?279:page.speaker==="magnemite"&&current>=ACCOUNT_STORY_TOTAL?81:null;
  speaker.textContent=page.speaker==="hero"?save.heroName:page.speaker==="guide"?save.partnerName:page.speaker==="butterfree"?"Butterfree":page.speaker==="caterpie"?"Caterpie":page.speaker==="pelipper"?"Pelipper":page.speaker==="magnemite"?"Magnemite":"";
  line.style.whiteSpace="pre-line";line.textContent=segments(page)[0]??page.text;portraitFrame.hidden=id===null;
  const emotion=page.expressionRaw===0?"Normal":page.expressionRaw===1?"Happy":page.expressionRaw===4?"Worried":null;
  delete portrait.dataset.fallback;
  if(id===null)portrait.removeAttribute("src");else if(emotion){portrait.dataset.fallback=icons(id);portrait.src="/dungeon/reunion-portraits/"+id+"-"+emotion+".webp";}else portrait.src=icons(id);
  counter.textContent=(current<3?t("Reunión","Reunion","Reunião"):current>=ACCOUNT_STORY_TOTAL?t("Rescate de Magnemite","Magnemite rescue","Resgate de Magnemite"):t("Refugio","Base","Base"))+" · "+(pageIndex+1)+"/"+pages.length;
 }
 const view:AccountStoryView={
  update(step:number){
   const data=accountStoryShot(step,language,save);if(!active||!data)return;
   const request=++pageRequest;delete panel.dataset.rewardShown;clearWait();pageVisible=true;missingOriginal=false;lastTake=-1;segment=0;delete section.dataset.pageMode;decision=null;refusal=null;refusalIndex=0;decisionAccepted=false;choiceIndex=0;choiceActive=false;choiceRow.hidden=true;choiceRow.style.display="none";pages=[];pageIndex=0;groundReady=false;closing=false;closingDone=false;sending=false;row.hidden=false;speaker.hidden=false;if(step>=3)audio.stopSceneCues();loadingPages=step<3&&["en","es","de","fr","it"].includes(language)||step>=3&&step<=10&&["en","es","de","fr","it"].includes(language)||isThunderwavePresentation(step);
   if(loadingPages&&step>=11)void loadThunderwavePackage(step,language).then(pkg=>{
    if(!active||request!==pageRequest)return;
    loadingPages=false;pages=thunderwavePages(pkg,step,save);
    if(!pages.length)throw Error("Empty Thunderwave checkpoint");
    paintReunionPage();refreshAdvance();
   }).catch(error=>{
    if(!active||request!==pageRequest)return;
    console.warn("[Explorers] Original Thunderwave dialogue unavailable",error);
    loadingPages=false;missingOriginal=true;pageVisible=true;row.hidden=true;speaker.hidden=true;portraitFrame.hidden=true;
    detail.hidden=false;detail.textContent=t("Faltan los diálogos originales de Cueva Onda Trueno. Ejecuta npm run gba:story:install -- --rom D:/pmd.gba. Tu partida sigue guardada.","Original Thunderwave dialogue missing. Run npm run gba:story:install -- --rom <ROM>. Your save is preserved.","Falta o diálogo original. Execute o instalador. Seu progresso está salvo.");
    counter.textContent=t("Historia original pendiente","Original story required","História original pendente")+" · "+step;retry.hidden=false;refreshAdvance();
   });
   else if(loadingPages&&step>=3)void loadAccountBasePackage(step,language).then(pkg=>{
    if(!active||request!==pageRequest)return;
    loadingPages=false;pages=basePages(pkg,step,save);decision=baseChoice(pkg,step,save);
    if(!pages.length)throw Error("Empty original checkpoint");
    paintReunionPage();refreshAdvance();
   }).catch(error=>{
    if(!active||request!==pageRequest)return;
    console.warn("[Explorers] Original base dialogue unavailable",error);
    loadingPages=false;missingOriginal=true;pageVisible=true;row.hidden=true;speaker.hidden=true;teamName.hidden=true;portraitFrame.hidden=true;
    detail.hidden=false;detail.textContent=t("Faltan los diálogos originales de este tramo. Ejecuta npm run gba:story:install -- --rom D:/pmd.gba y reconstruye el cliente. Tu progreso sigue guardado.","Original dialogue is missing. Run npm run gba:story:install -- --rom <ROM> and rebuild. Your progress is saved.","Falta o diálogo original. Execute o instalador e reconstrua o cliente.");
    counter.textContent=t("Historia original pendiente","Original story required","História original pendente")+" · "+step;retry.hidden=false;refreshAdvance();
   });
   else if(loadingPages)void loadReunion().then(pkg=>{
    if(!active||request!==pageRequest)return;
    reunion=pkg;loadingPages=false;
    pages=reunion?reunionPages(reunion,step,language,variant,save):[];
    if(pages.length)paintReunionPage();else controller?.setShot(data.shot.take);
    refreshAdvance();
   });
   if(loadingPages){row.hidden=true;speaker.hidden=true;pageVisible=false;}
   const changed=current!==step,musicChanged=accountStoryMusic(current)!==accountStoryMusic(step);current=step;next.disabled=true;retry.hidden=true;detail.hidden=true;
   teamName.hidden=loadingPages||step!==4||Boolean(save.teamName);teamName.disabled=false;teamName.setCustomValidity("");if(changed)teamName.value="";
   if(data.rest)section.dataset.rest=data.rest;else delete section.dataset.rest;
   if(beat!==data.beat){
    const generation=++sceneGeneration;
    controller?.dispose();beat=data.beat;surface.replaceChildren();const canvas=doc.createElement("canvas");surface.append(canvas);
    controller=startAccountGroundScene(doc,canvas,data.beat,save,(state,reason)=>{
     if(!active||generation!==sceneGeneration)return;
     groundReady=state==="ready";refreshAdvance();
     if(state==="ready"&&!missingOriginal){retry.hidden=true;detail.hidden=true;if(closing){closing=false;closingDone=true;sendCheckpoint();if(!sending){row.hidden=false;speaker.hidden=false;refreshAdvance();}return;}}
     if(state==="missing"){counter.textContent=t("Escena pendiente de recursos","Scene requires assets","Cena aguarda recursos");detail.hidden=false;detail.textContent=t("Repara los recursos locales y reintenta. Tu progreso está guardado.","Repair local assets and retry. Your progress is saved.","Repare os recursos locais e tente novamente. Seu progresso está salvo.")+" · "+(reason??"");retry.hidden=false;retry.focus({preventScroll:true});}
     else if(state==="ready"&&doc.activeElement!==back)(choiceActive?(choiceIndex===0?yes:no):teamName.hidden?next:teamName).focus({preventScroll:true});
    });
   }
   lastTake=loadingPages&&(strictBase(step)||step>=11)?-1:data.shot.take;
   if(!loadingPages)controller?.setShot(data.shot.take);
   const id=data.shot.speaker==="hero"?save.hero:data.shot.speaker==="guide"?save.partner:data.shot.speaker==="caterpie"?10:data.shot.speaker==="butterfree"?12:data.shot.speaker==="pelipper"?279:data.shot.speaker==="magnemite"&&step>=ACCOUNT_STORY_TOTAL?81:null;
   speaker.textContent=data.shot.speaker==="hero"?save.heroName:data.shot.speaker==="guide"?save.partnerName:data.shot.speaker==="narrator"?"Mondria":data.shot.speaker==="magnemite"?(step>=ACCOUNT_STORY_TOTAL?"Magnemite":t("Carta de Magnemite","Magnemite’s letter","Carta de Magnemite")):data.shot.speaker[0]!.toUpperCase()+data.shot.speaker.slice(1);
   delete portrait.dataset.fallback;line.textContent=data.shot.line;portraitFrame.hidden=id===null;if(id!==null){portrait.src=icons(id);if(portrait.complete&&!portrait.naturalWidth)portraitFrame.hidden=true;}else portrait.removeAttribute('src');
   counter.textContent=t("Escena ","Scene ","Cena ")+(step>=ACCOUNT_STORY_TOTAL?data.index-3:data.index+1)+"/"+(step>=ACCOUNT_STORY_TOTAL?2:ACCOUNT_STORY_BEATS.length)+" · "+(data.shot.take+1)+"/"+data.count;
   if(musicChanged){audioHint.hidden=true;unlock.hidden=true;}
   audio.setStep(step);if(changed)audio.cue(ACCOUNT_STORY_AUDIO.text);
   if(!next.disabled)(teamName.hidden?next:teamName).focus({preventScroll:true});
  },
  dispose(){active=false;clearWait();++sceneGeneration;controller?.dispose();win.cancelAnimationFrame(raf);win.removeEventListener("keydown",key);win.removeEventListener("keydown",unlockGesture);section.removeEventListener("pointerdown",unlockGesture);audio.dispose();section.remove();}
 };
 return view;
}
