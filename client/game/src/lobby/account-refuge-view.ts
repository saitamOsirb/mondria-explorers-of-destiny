import { prepareRemasteredCanvas, drawRemasteredActor, currentGraphicsFilter, drawRemasteredMap } from "../graphics-remaster.js";
import {loadAccountBasePackage,mailboxPages} from "./account-base-pages.js";
import { activeGamepad } from "../../../src/shared/browser/gamepad/gamepad-device.js";
import {fitAccountGroundCamera} from "./account-ground-story.js";
import {storyAtlasRow} from "./account-story-directions.mjs";
import {dungeonAnimationFrameIndex} from "../expedition/dungeon-actor-sprites.js";
import {createAccountStoryAudio,ACCOUNT_STORY_AUDIO} from "./account-story-audio.js";
import {ensureExplorersDialogStyle} from "./explorers-dialog-ui.js";
import {REFUGE_SPAWN,REFUGE_PARTNER,refugeStep,refugeAction,isEmptyMailboxFront,type RefugePoint,type RefugePlace,type RefugeAction} from "./account-refuge-model.js";
import type {AccountCampaignSave} from "./account-save-selector.js";

type Meta={width:number;height:number;sheetWidth:number;sheetHeight:number;durations:number[];directionDurations?:number[][];anchorX?:number;anchorY?:number};
type ActorArt={idle:HTMLImageElement;meta:Meta;walk:HTMLImageElement;walkMeta:Meta;order:"pmd"|"gba"};
type Quiz={wakeSprites:Record<string,Meta>;walkSprites?:Record<string,Meta>;storyActorSprites?:Record<string,{idle:Meta;walk:Meta;source?:string;directionOrder?:"pmd"|"gba"}>;storyActorSources?:Record<string,{source?:string}>};
const ROOT="/dungeon/awakening/";
export interface AccountRefugeView {dispose():void}
export function mountAccountRefuge(host:HTMLElement,save:AccountCampaignSave,language:string,options:{musicVolume:number;effectsVolume:number;onBack:()=>void;onName:(name:string)=>boolean;onExpeditions:()=>void;onTown:()=>void;onClaimStorage?:()=>boolean;missionCleared?:boolean;firstMailbox?:()=>void;firstDeparture?:boolean;retryWake?:boolean;emptyMailbox?:(front:boolean)=>void;emptyMailboxReminder?:()=>void}):AccountRefugeView{
 const doc=host.ownerDocument,win=doc.defaultView!,t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 ensureExplorersDialogStyle(doc);
 const section=doc.createElement("section");section.dataset.accountRefuge="true";section.tabIndex=0;
 const style=doc.createElement("style");style.textContent=`
 [data-account-refuge]{position:absolute;inset:0;overflow:hidden;isolation:isolate;background:#101c15;color:#f9e6b2;outline:none;font:600 14px "Lucida Console",Consolas,monospace}
 [data-account-refuge] canvas{position:absolute;display:block;image-rendering:pixelated}
 [data-account-refuge] .refuge-top{position:absolute;top:12px;left:12px;right:12px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;pointer-events:none}
 [data-account-refuge] .refuge-label{padding:10px 14px;background:#274734;border:3px double #d3ad62;box-shadow:0 2px #171c14;max-width:66%;overflow-wrap:anywhere}
 [data-account-refuge] .refuge-top button{pointer-events:auto}
 [data-account-refuge] .refuge-bottom{position:absolute;left:12px;right:12px;bottom:12px;display:flex;justify-content:space-between;align-items:end;gap:10px}
 [data-account-refuge] .refuge-pad{display:grid;grid-template-columns:repeat(3,42px);gap:4px;touch-action:none}
 [data-account-refuge] .refuge-pad button{min-height:40px;font-size:18px;padding:4px;color:#ffedbd}
 [data-account-refuge] .refuge-pad button:first-child{grid-column:2}[data-account-refuge] .refuge-pad button:nth-child(2){grid-column:1;grid-row:2}[data-account-refuge] .refuge-pad button:nth-child(3){grid-column:2;grid-row:2}[data-account-refuge] .refuge-pad button:nth-child(4){grid-column:3;grid-row:2}
 [data-account-refuge] .refuge-hint{background:#1c362ce8;padding:9px 12px;border:1px solid #be9e61;max-width:340px;text-align:center;line-height:1.4}
 [data-account-refuge] .refuge-dialog{position:absolute;z-index:3;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(690px,92%);box-sizing:border-box;color:#49331f}
 [data-account-refuge] .refuge-dialog-line{display:flex;align-items:center;gap:12px}
 [data-account-refuge] .refuge-dialog-line>p{flex:1;min-width:0;line-height:1.5;margin:8px 0;white-space:pre-line}
 @media(max-height:540px){[data-account-refuge] .refuge-dialog-line .rpg-portrait-frame{width:64px;height:64px}}
 @media(max-width:420px){[data-account-refuge] .refuge-dialog-line{gap:8px}[data-account-refuge] .refuge-dialog-line .rpg-portrait-frame{width:56px;height:56px}}
 [data-account-refuge] .refuge-dialog input{background:#fff1ce;border:2px solid #9c7945;color:#49331f;font:inherit;display:block;max-width:100%;padding:8px;margin:8px 0}
 [data-account-refuge] .refuge-dialog-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
 [data-account-refuge] [hidden]{display:none!important}
 [data-account-refuge] .refuge-night{position:absolute;inset:0;background:#0c1731;pointer-events:none;z-index:2;opacity:0;transition:opacity .35s}
 [data-account-refuge][data-resting="true"] .refuge-night{opacity:.8}
 @media(max-width:650px){[data-account-refuge] .refuge-label{font-size:11px}[data-account-refuge] .refuge-hint{font-size:10px;max-width:38vw}[data-account-refuge] .refuge-pad{grid-template-columns:repeat(3,34px)}[data-account-refuge] .refuge-pad button{min-height:34px}}
 /* Use the illustrated expedition buttons, applied synchronously with this view. */
 [data-account-refuge] .refuge-top{justify-content:flex-end;gap:8px;flex-wrap:wrap}
 [data-account-refuge] .refuge-label{margin-right:auto}
 [data-account-refuge] .refuge-top>button.rpg-advance,
 [data-account-refuge] .refuge-bottom>button.rpg-advance,
 [data-account-refuge] .refuge-pad>button.rpg-advance{
  box-sizing:border-box;appearance:none;pointer-events:auto;cursor:pointer;
  color:#fff5d8;font-family:inherit;font-weight:700;text-shadow:0 2px #073944;
  background:transparent;border:1px solid transparent;border-radius:0;box-shadow:none;
  border-image-source:url('/ui/mystery-dungeon/expedition/button-teal.webp');
  border-image-slice:60 88 fill;border-image-width:15px 22px;border-image-repeat:stretch;
 }
 [data-account-refuge] .refuge-top>button.rpg-advance,
 [data-account-refuge] .refuge-bottom>button.rpg-advance{min-height:42px;padding:8px 26px;font-size:13px;line-height:1.25;white-space:normal}
 [data-account-refuge] .refuge-bottom>button.rpg-advance:not(:disabled){
  border-image-source:url('/ui/mystery-dungeon/expedition/button-gold.webp');
  border-image-slice:60 124 fill;border-image-width:15px 31px;
  background:transparent;color:#fff5d8;text-shadow:0 2px #5d321d;padding-inline:34px;
 }
 [data-account-refuge] .refuge-pad>button.rpg-advance{border-image-width:10px 10px;padding:0;font-size:19px;line-height:1;min-width:0}
 [data-account-refuge] :is(.refuge-top,.refuge-bottom,.refuge-pad)>button.rpg-advance:not(:disabled):hover,
 [data-account-refuge] :is(.refuge-top,.refuge-bottom,.refuge-pad)>button.rpg-advance:not(:disabled):active{filter:brightness(1.15)}
 [data-account-refuge] :is(.refuge-top,.refuge-bottom,.refuge-pad)>button.rpg-advance:focus-visible{outline:2px dashed #f8d98b;outline-offset:2px}
 [data-account-refuge] .refuge-bottom>button.rpg-advance:disabled{opacity:.7;cursor:default}
 @media(max-width:650px){
  [data-account-refuge] .refuge-top{gap:5px;justify-content:flex-start}
  [data-account-refuge] .refuge-label{flex-basis:100%;max-width:100%;margin-right:0}
  [data-account-refuge] .refuge-top>button.rpg-advance,[data-account-refuge] .refuge-bottom>button.rpg-advance{min-height:36px;font-size:11px;padding:6px 16px;border-image-width:12px 13px}
  [data-account-refuge] .refuge-bottom>button.rpg-advance:not(:disabled){padding-inline:18px;border-image-width:12px 17px}
  [data-account-refuge] .refuge-bottom{flex-wrap:wrap;gap:6px}
  [data-account-refuge] .refuge-hint{max-width:calc(100% - 120px)}
 }

 `;
 const canvas=doc.createElement("canvas"),ctx=canvas.getContext("2d");
 const top=doc.createElement("div");top.className="refuge-top";
 const label=doc.createElement("div");label.className="refuge-label";
 const button=(label:string,action:()=>void)=>{const b=doc.createElement("button");b.type="button";b.className="rpg-advance";b.textContent=label;b.onclick=action;return b;};
 const back=button(t("Volver a partidas","Back to saves","Voltar às partidas"),()=>options.onBack());const townLabel=t("Plaza Pokémon · Online","Pokémon Square · Online","Praça Pokémon · Online");const storage=button(t("Reserva de recompensas","Reward reserve","Reserva de recompensas"),()=>showStorage());top.append(label);if(!options.firstMailbox&&!options.firstDeparture&&!options.emptyMailbox)top.append(storage,button(townLabel,options.onTown));top.append(back);
 const bottom=doc.createElement("div");bottom.className="refuge-bottom";
 const pad=doc.createElement("div");pad.className="refuge-pad";
 const hint=doc.createElement("div");hint.className="refuge-hint";hint.setAttribute("role","status");
 const interact=button(t("Interactuar","Interact","Interagir"),()=>action());interact.disabled=true;
 for(const [glyph,dx,dy,aria] of [["▲",0,-1,t("Arriba","Up","Cima")],["◀",-1,0,t("Izquierda","Left","Esquerda")],["▼",0,1,t("Abajo","Down","Baixo")],["▶",1,0,t("Derecha","Right","Direita")]] as const){const b=button(glyph,()=>{move(dx,dy);section.focus({preventScroll:true});});b.setAttribute("aria-label",aria);
  const heldKey=dx<0?"arrowleft":dx>0?"arrowright":dy<0?"arrowup":"arrowdown";
  b.onpointerdown=e=>{if(e.button!==0)return;b.setPointerCapture(e.pointerId);keys.add(heldKey);section.focus({preventScroll:true});};
  b.onlostpointercapture=()=>keys.delete(heldKey);
  b.onclick=e=>{if(e.detail===0)move(dx,dy);section.focus({preventScroll:true});};
  pad.append(b);}
 bottom.append(pad,hint,interact);
 const night=doc.createElement("div");night.className="refuge-night";
 const dialog=doc.createElement("div");dialog.className="refuge-dialog explorers-rpg-window";dialog.hidden=true;
 const title=doc.createElement("strong");title.className="rpg-title";const message=doc.createElement("p");
 const line=doc.createElement("div");line.className="refuge-dialog-line";
 const portraitFrame=doc.createElement("span");portraitFrame.className="rpg-portrait-frame";portraitFrame.hidden=true;
 line.append(portraitFrame,message);
 const actions=doc.createElement("div");actions.className="refuge-dialog-actions";
 const name=doc.createElement("input");name.hidden=true;name.maxLength=16;name.autocomplete="off";name.setAttribute("aria-label",t("Nombre del equipo","Team name","Nome da equipe"));
 const close=button(t("Cerrar","Close","Fechar"),()=>hide());const confirm=button(t("Confirmar","Confirm","Confirmar"),()=>submitName());confirm.hidden=true;
 const claim=button(t("Recuperar objetos","Retrieve items","Recuperar itens"),()=>{if(options.onClaimStorage?.())claim.disabled=true;});claim.hidden=true;
 actions.append(close,confirm,claim);dialog.append(title,line,name,actions);section.append(style,canvas,night,top,bottom,dialog);host.replaceChildren(section);
 let active=true,ready=false,place:RefugePlace=options.retryWake?"inside":"outside",position=options.retryWake?{x:240,y:268}:options.emptyMailbox?{x:276,y:228}:options.firstMailbox?{x:276,y:292}:options.firstDeparture?{x:252,y:292}:{...REFUGE_SPAWN.outside},previous={...position},direction=0,moveTime=-Infinity,raf=0,restTimer=0,resting=false,loading=false;
 let map:HTMLImageElement|null=null,hero:ActorArt|null=null,partner:ActorArt|null=null;
 const partnerPosition=options.firstMailbox?{x:276,y:260}:options.firstDeparture?{x:276,y:276}:REFUGE_PARTNER;
 const keys=new Set<string>();let lastMove=-Infinity,walkStartedAt=-Infinity,pressed=false,backPressed=false;
 const STEP_MS=145;
 const image=async(url:string)=>{const img=doc.createElement("img");img.src=url;await img.decode();return img;};
 const images=new Map<string,Promise<HTMLImageElement>>();
 const cached=(url:string)=>{let p=images.get(url);if(!p){p=image(url).catch(e=>{images.delete(url);throw e;});images.set(url,p);}return p;};
 const audio=createAccountStoryAudio(options.musicVolume,options.effectsVolume,status=>{if(status.channel==="music"&&status.kind==="missing")console.warn("Refuge music unavailable",status.id);});
 audio.setStep(7);
 function describe(a:RefugeAction|null):string{
  switch(a){
   case "door":return t("Entrar al refugio","Enter the base","Entrar na base");
   case "mail":return t("Leer el buzón","Check the mailbox","Ler a caixa de correio");
   case "partner":return t("Hablar con "+save.partnerName,"Talk to "+save.partnerName,"Falar com "+save.partnerName);
   case "bed":return t("Descansar","Rest","Descansar");
   case "exit":return t("Salir al exterior","Go outside","Sair");
   case "town":return townLabel;
   case "route":return t("Ruta de expediciones","Expedition path","Rota de expedições");
   default:if(options.emptyMailbox)return t("Revisa el buzón desde delante.","Check the mailbox from the front.","Verifique a caixa de correio pela frente.");if(options.firstMailbox)return t("Acércate al buzón y pulsa Enter.","Approach the mailbox and press Enter.","Aproxime-se da caixa de correio e pressione Enter.");if(options.firstDeparture)return t("Sigue el camino hacia el sur.","Follow the path south.","Siga pelo caminho ao sul.");return t("← ↑ ↓ → / WASD · Plaza al este · Enter para interactuar","Arrows / WASD · Square to the east · Enter to interact","Setas / WASD · Praça a leste · Enter para interagir");
  }
 }
 function availableAction(){const a=refugeAction(place,position,partnerPosition);if(options.emptyMailbox)return a==="mail"?a:null;if(options.firstMailbox)return a==="mail"||a==="partner"?a:null;if(options.firstDeparture)return a==="route"||a==="partner"||a==="mail"||options.retryWake&&a==="exit"?a:null;return a;}
 function refresh(){
  label.textContent=(save.teamName?t("Equipo ","Team ","Equipe ")+save.teamName:t("Equipo de rescate","Rescue team","Equipe de resgate"))+" · "+(place==="inside"?t("Interior","Inside","Interior"):t("Refugio","Base","Base"))+" · "+(Number.isSafeInteger(save.teamMoney)&&save.teamMoney!>=0?save.teamMoney:0)+" Poké";
  const a=availableAction();interact.disabled=!ready||loading||resting||!dialog.hidden||a===null;hint.textContent=loading?t("Cargando…","Loading…","Carregando…"):describe(a);
 }
 function hide(){claim.hidden=true;dialog.hidden=true;setPortrait(null);name.hidden=true;confirm.hidden=true;name.disabled=false;confirm.disabled=false;name.setCustomValidity("");keys.clear();refresh();section.focus({preventScroll:true});}
 function setPortrait(species:number|null){
  portraitFrame.hidden=true;portraitFrame.replaceChildren();
  if(species===null||!Number.isSafeInteger(species)||species<1)return;
  const img=doc.createElement("img");img.className="rpg-portrait";img.alt="";img.decoding="async";
  img.onload=()=>{if(img.parentNode===portraitFrame&&img.naturalWidth>0&&img.naturalHeight>0)portraitFrame.hidden=false;};
  const legacy=ROOT+"portrait/"+species+".webp";let triedLegacy=false;
  img.onerror=()=>{if(img.parentNode!==portraitFrame)return;if(!triedLegacy){triedLegacy=true;img.src=legacy;return;}portraitFrame.hidden=true;img.remove();};
  portraitFrame.append(img);img.src="/dungeon/portraits/"+String(species).padStart(4,"0")+"/Normal.webp";
 }
 function showPartner(text:string,ask=false){show(save.partnerName,text,ask,save.partner);}
 function show(heading:string,text:string,ask=false,species:number|null=null){claim.hidden=true;keys.clear();title.textContent=heading;message.textContent=text;setPortrait(species);name.hidden=!ask;confirm.hidden=!ask;name.disabled=false;confirm.disabled=false;name.value="";dialog.hidden=false;refresh();(ask?name:close).focus({preventScroll:true});}
 function showStorage(){
  const items=[...(save.reunionReward?.items??[]),...(save.thunderwaveReward?.items??[])].filter(item=>item.destination==="reserved");
  const legacy=save.thunderwaveReward&&!save.thunderwaveReward.delivered;
  const names:Record<string,string>={"oran-berry":t("Baya Aranja","Oran Berry","Fruta Oran"),"pecha-berry":t("Baya Meloc","Pecha Berry","Fruta Pecha"),"rawst-berry":t("Baya Safre","Rawst Berry","Fruta Rawst"),"reviver-seed":t("Semilla Revivir","Reviver Seed","Semente Reviver")};
  show(t("Reserva de recompensas","Reward reserve","Reserva de recompensas"),items.length?items.map(item=>(names[item.kind]??item.kind)+" ×"+item.quantity).join(" · "):legacy?t("Recompensa antigua pendiente de entrega.","Previous reward awaiting delivery.","Recompensa anterior pendente."):t("No hay recompensas pendientes.","No rewards are waiting.","Não há recompensas pendentes."));
  claim.hidden=!items.length&&!legacy;claim.disabled=!options.onClaimStorage;
 }
 async function showMailboxReminder(){
  if(loading)return;loading=true;refresh();
  try{
   const pkg=await loadAccountBasePackage(10,language);if(!active)return;
   const pages=mailboxPages(pkg,save);
   showPartner(pages.map(p=>p.text).join("\n\n"));
  }catch(error){if(active)show(t("Diálogo original no disponible","Original dialogue unavailable","Diálogo original indisponível"),t("Instala el paquete de historia original antes de avanzar.","Install the original story package before continuing.","Instale o pacote original antes de continuar."));}
  finally{loading=false;if(active)refresh();}
 }
 function submitName(){const v=name.value.trim();if(!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(v)||[...v].length>16){name.setCustomValidity(t("Usa de 1 a 16 caracteres válidos.","Use 1–16 valid characters.","Use de 1 a 16 caracteres válidos."));name.reportValidity();return;}if(options.onName(v)){name.disabled=true;confirm.disabled=true;close.disabled=true;}}
 name.oninput=()=>name.setCustomValidity("");
 name.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();submitName();}};
 function move(dx:number,dy:number){
  const now=win.performance.now();
  if(!active||!ready||loading||resting||!dialog.hidden||now-lastMove<STEP_MS)return;
  lastMove=now;audio.resume();
  const next=refugeStep(place,position,dx,dy,partnerPosition);
  if(options.emptyMailbox&&next.y>=316){options.emptyMailboxReminder?.();return;}
  direction=dx===1?2:dx===-1?6:dy===-1?4:0;
  if(next===position)return;
  if(now-moveTime>STEP_MS*1.6)walkStartedAt=now;
  previous=position;position=next;moveTime=now;refresh();
 }
 async function change(next:RefugePlace){if(loading)return;loading=true;refresh();keys.clear();try{
  const bg=await cached(ROOT+"story-base/"+save.hero+"-"+next+".webp");if(!active)return;if(bg.naturalWidth<240||bg.naturalHeight<160)throw Error("invalid base map");
  map=bg;place=next;position=next==="inside"?{...REFUGE_SPAWN.inside}:{x:276,y:244};previous=position;direction=next==="inside"?4:0;moveTime=-Infinity;walkStartedAt=-Infinity;lastMove=-Infinity;
 }catch(e){if(active){console.warn("[Explorers refuge]",e);show(t("Escenario no disponible","Map unavailable","Mapa indisponível"),t("No se pudo cargar el mapa. Revisa los recursos locales e inténtalo de nuevo.","Could not load the map. Check local assets and try again.","Não foi possível carregar o mapa. Verifique os recursos locais e tente novamente."));}}finally{loading=false;if(active)refresh();}}
 function action(){if(!ready||loading||resting||!dialog.hidden)return;audio.resume();const a=availableAction();if(!a)return;audio.cue(ACCOUNT_STORY_AUDIO.confirm);
  switch(a){
   case "door":void change("inside");break;
   case "exit":void change("outside");break;
   case "mail":if(options.emptyMailbox){options.emptyMailbox(isEmptyMailboxFront(position,direction));return;}if(options.firstMailbox){options.firstMailbox();return;}if(options.firstDeparture){showPartner(t("La solicitud ya está aceptada.","The request is already accepted.","O pedido já foi aceito."));return;}show(t("Carta de Magnemite","Magnemite’s letter","Carta de Magnemite"),options.missionCleared?t("¡Los Magnemite están a salvo! Gracias por el rescate.","The Magnemite are safe! Thank you for the rescue.","Os Magnemite estão a salvo! Obrigado pelo resgate."):t("Dos Magnemite están atrapados en Cueva Onda Trueno. Necesitan ayuda. Sigue el camino hacia el sur para preparar la expedición.","Two Magnemite are trapped in Thunderwave Cave. They need help. Follow the southern path to prepare the expedition.","Dois Magnemite estão presos na Caverna Onda Trovoada. Precisam de ajuda. Siga para o sul para preparar a expedição."));break;
   case "partner":if(options.firstMailbox){void showMailboxReminder();return;}if(options.firstDeparture){showPartner(t("La misión está aceptada. Sal por el camino del sur.","The mission is accepted. Head south.","A missão foi aceita. Siga pelo caminho ao sul."));return;}if(!save.teamName)showPartner(t("Antes de partir, pongamos un nombre a nuestro equipo.","Before we leave, let's name our team.","Antes de partir, vamos dar um nome à nossa equipe."),true);else if(options.missionCleared)showPartner(t("¡Buen trabajo! Los Magnemite están a salvo.","Great work! The Magnemite are safe.","Bom trabalho! Os Magnemite estão a salvo."));else showPartner(t("¡Vamos, "+save.heroName+"! Revisa el buzón. Tenemos una misión de rescate.","Come on, "+save.heroName+"! Check the mailbox. We have a rescue mission.","Vamos, "+save.heroName+"! Veja a caixa de correio. Temos uma missão de resgate."));break;
   case "bed":resting=true;section.dataset.resting="true";audio.setStep(6);refresh();restTimer=win.setTimeout(()=>{if(!active)return;resting=false;delete section.dataset.resting;audio.setStep(7);show(t("Un nuevo día","A new day","Um novo dia"),t("Has descansado. Tu último progreso de historia está guardado.","You rested. Your last story progress is saved.","Você descansou. Seu último progresso da história está salvo."));},900);break;
   case "town":options.onTown();break;
   case "route":if(!save.teamName)showPartner(t("Antes de partir, pongamos un nombre a nuestro equipo.","Before we leave, let’s name our team.","Antes de partir, vamos dar um nome à nossa equipe."),true);else options.onExpeditions();break;
  }
 }
 const key=(e:KeyboardEvent)=>{if(e.altKey||e.ctrlKey||e.metaKey||!active||!doc.hasFocus()||doc.querySelector("dialog[open]")){keys.clear();return;}audio.resume();const k=e.key.toLowerCase();if(!dialog.hidden){if(k==="escape"&&name!==doc.activeElement){e.preventDefault();hide();}return;}if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k)){e.preventDefault();keys.add(k);return;}if((k==="enter"||k==="z"||k===" ")&&!e.repeat&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();action();}};
 const keyup=(e:KeyboardEvent)=>keys.delete(e.key.toLowerCase());const blur=()=>keys.clear();
 win.addEventListener("keydown",key);win.addEventListener("keyup",keyup);win.addEventListener("blur",blur);
 section.addEventListener("pointerdown",()=>audio.resume());
 function paint(now:number){
  if(!active)return;
  const gamepad=doc.hasFocus()?activeGamepad(win):null;
  const down=!!gamepad?.buttons[0]?.pressed, cancel=!!gamepad?.buttons[1]?.pressed;
  const modalOpen=!!doc.querySelector("dialog[open]");if(modalOpen)keys.clear();
  if(!modalOpen&&down&&!pressed){if(!dialog.hidden){if(!name.hidden&&doc.activeElement!==name)submitName();else if(name.hidden)hide();}else action();}
  if(!modalOpen&&cancel&&!backPressed&&!dialog.hidden)hide();
  pressed=down;backPressed=cancel;
  if(!modalOpen&&now-lastMove>=STEP_MS&&dialog.hidden&&!resting){const has=(...a:string[])=>a.some(k=>keys.has(k));let dx=0,dy=0;
   if(has("arrowup","w")||gamepad?.buttons[12]?.pressed||(gamepad?.axes[1]??0)<-.55)dy=-1;
   else if(has("arrowdown","s")||gamepad?.buttons[13]?.pressed||(gamepad?.axes[1]??0)>.55)dy=1;
   else if(has("arrowleft","a")||gamepad?.buttons[14]?.pressed||(gamepad?.axes[0]??0)<-.55)dx=-1;
   else if(has("arrowright","d")||gamepad?.buttons[15]?.pressed||(gamepad?.axes[0]??0)>.55)dx=1;
   if(dx||dy)move(dx,dy);
  }
  if(ctx&&map&&hero&&partner){
   const progress=Math.max(0,Math.min(1,(now-moveTime)/STEP_MS)),p={x:previous.x+(position.x-previous.x)*progress,y:previous.y+(position.y-previous.y)*progress};
   const rect=section.getBoundingClientRect(),cam=fitAccountGroundCamera(rect.width,rect.height,win.devicePixelRatio||1,map.naturalWidth,map.naturalHeight,p.x,p.y,256);
   const scale=prepareRemasteredCanvas(ctx,cam.width,cam.height,currentGraphicsFilter());
   Object.assign(canvas.style,{width:cam.cssWidth+"px",height:cam.cssHeight+"px",left:cam.cssLeft+"px",top:cam.cssTop+"px"});
   ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,cam.width,cam.height);drawRemasteredMap(ctx,map,cam.left,cam.top,cam.width,cam.height,0,0,cam.width,cam.height);
   const draw=(a:ActorArt,pos:RefugePoint,row:number,walking:boolean)=>{const meta=walking?a.walkMeta:a.meta,img=walking?a.walk:a.idle;const atlasRow=storyAtlasRow((8-row)%8,a.order,meta.sheetHeight/meta.height);const frame=dungeonAnimationFrameIndex(meta.directionDurations?.[atlasRow]??meta.durations,walking?Math.max(0,now-walkStartedAt):now);drawRemasteredActor(ctx,scale,img,frame*meta.width,atlasRow*meta.height,meta.width,meta.height,Math.round(pos.x-cam.left-(meta.anchorX??meta.width/2)),Math.round(pos.y-cam.top-(meta.anchorY??meta.height/2)),meta.width,meta.height);};
   const actors=[{a:hero,pos:p,row:direction,walk:progress<1},...(place==="outside"&&!options.emptyMailbox?[{a:partner,pos:partnerPosition,row:options.firstMailbox?4:6,walk:false}]:[])];actors.sort((a,b)=>a.pos.y-b.pos.y);for(const a of actors)draw(a.a,a.pos,a.row,a.walk);
  }
  raf=win.requestAnimationFrame(paint);
 }
 async function loadActor(q:Quiz,id:number):Promise<ActorArt>{
  // The playable refuge must use the same restored PMD sheets as cinematics.
  const story=q.storyActorSprites?.[id];
  const meta=story?.idle??q.wakeSprites[id],walkMeta=story?.walk??q.walkSprites?.[id];
  const order=story?.directionOrder??((story?.source??q.storyActorSources?.[id]?.source)==="local-gba"?"gba":"pmd");
  const load=async(m:Meta|undefined,path:string)=>{
   if(!m||!Number.isInteger(m.width)||!Number.isInteger(m.height)||m.width<1||m.height<1||!Array.isArray(m.durations)||!m.durations.length||!m.durations.every(d=>Number.isFinite(d)&&d>0))throw Error("Missing or invalid actor metadata "+id+" "+path);
   const image=await cached(ROOT+path+id+".webp");
   if(image.naturalWidth!==m.sheetWidth||image.naturalHeight!==m.sheetHeight||m.sheetWidth!==m.width*m.durations.length||![1,8].includes(m.sheetHeight/m.height))throw Error("Invalid refuge sprite atlas "+id+" "+path);
   return image;
  };
  const [idle,walk]=await Promise.all([load(meta,story?"story-actors/idle/":"awakening-sprite/"),load(walkMeta,story?"story-actors/walk/":"tiny-woods-walk/")]);
  return {idle,walk,meta:meta!,walkMeta:walkMeta!,order};
 }
 loading=true;refresh();
 void (async()=>{const q=await fetch(ROOT+"quiz.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("quiz.json");return r.json() as Promise<Quiz>;});const loaded=await Promise.all([cached(ROOT+"story-base/"+save.hero+"-"+place+".webp"),loadActor(q,save.hero),loadActor(q,save.partner)]);if(!active)return;[map,hero,partner]=loaded;if(!ctx||map.naturalWidth<240||map.naturalHeight<160)throw Error("invalid base canvas");ready=true;loading=false;refresh();section.focus({preventScroll:true});raf=win.requestAnimationFrame(paint);})().catch(e=>{if(active){loading=false;console.warn("[Explorers refuge]",e);show(t("Refugio no disponible","Base unavailable","Base indisponível"),t("No se pudieron cargar los recursos del refugio. Tu partida sigue guardada.","Could not load the base assets. Your game is still saved.","Não foi possível carregar os recursos da base. Sua partida continua salva."));}});
 return {dispose(){active=false;win.cancelAnimationFrame(raf);win.clearTimeout(restTimer);win.removeEventListener("keydown",key);win.removeEventListener("keyup",keyup);win.removeEventListener("blur",blur);audio.dispose();section.remove();}};
}
