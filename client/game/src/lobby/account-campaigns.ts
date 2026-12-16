import {mountMtSteelArrival} from "./account-mt-steel-arrival.js";
import {mountAccountDefeat} from "./account-defeat-view.js";
import { DungeonTownPresenceView } from "./town-presence-view.js";
import { activeGamepad } from "../../../src/shared/browser/gamepad/gamepad-device.js";
import { GamepadMenuInput } from "../../../src/shared/browser/gamepad/gamepad-menu-input.js";
import { DISCONNECTED_GAMEPAD_POLL_MS, GamepadPollingScheduler } from "../../../src/shared/browser/gamepad-polling-scheduler.js";
import type { AppLanguage } from "../../../src/shared/i18n.js";
import { localizeMoveName } from "../../../src/shared/move-localization.js";
import {ensureExplorersDialogStyle,bindExplorersChoices} from "./explorers-dialog-ui.js";
import {THUNDERWAVE_ENTRY_STEP,THUNDERWAVE_RETRY_STEP,THUNDERWAVE_DEFEAT_STEP,THUNDERWAVE_DREAM_STEP,THUNDERWAVE_MAILBOX_STEP,THUNDERWAVE_MAILBOX_WARNING_STEP,THUNDERWAVE_MAILBOX_REMINDER_STEP} from "./account-thunderwave-pages.js";
/** Entry using an Explorers account session. */
import { parseDungeonGameEvent, type DungeonView } from "../expedition/dungeon-session-protocol.js";
import { renderAccountLobby } from "./account-lobby-view.js";
import {mountAccountRefuge,type AccountRefugeView} from "./account-refuge-view.js";
import { mountAccountStory,ACCOUNT_STORY_TOTAL,ACCOUNT_THUNDERWAVE_TOTAL,type AccountStoryView } from "./account-rescue-story-view.js";
import { renderAccountSaveSelector, showAccountDeleteConfirmation, type AccountCampaignSave } from "./account-save-selector.js";
export function accountCampaignError(code:unknown,language:string):string{
 const copy:Record<string,readonly [string,string,string]>={
  NOT_FOUND:["La partida o expedición ya no está disponible.","The save or expedition is no longer available.","A partida ou expedição não está mais disponível."],
  DELETE_CONFIRMATION_REQUIRED:["Confirma la eliminación de la partida.","Confirm deletion of the save.","Confirme a exclusão da partida."],
  REVISIT_LOCKED:["Este destino todavía no está desbloqueado.","This destination is not unlocked yet.","Este destino ainda não está desbloqueado."],
  NEXT_RESCUE_LOCKED:["Completa el rescate anterior primero.","Complete the previous rescue first.","Conclua o resgate anterior primeiro."],
  RETRY_REJECTED:["No se puede reintentar esta expedición ahora.","This expedition cannot be retried now.","Não é possível tentar esta expedição novamente agora."],
  TEAM_NAME_REJECTED:["No se pudo guardar el nombre del equipo.","Could not save the team name.","Não foi possível salvar o nome da equipe."],
  STORAGE_LOCKED:["La reserva no está disponible durante una expedición.","The reserve is unavailable during an expedition.","A reserva não está disponível durante uma expedição."],
  STORY_LOCKED:["Esta escena todavía no está disponible.","This scene is not available yet.","Esta cena ainda não está disponível."],
  SAVE_REJECTED:["No se pudo crear la partida.","Could not create the save.","Não foi possível criar a partida."],
  INVALID_COMMAND:["La solicitud no es válida.","The request is invalid.","A solicitação é inválida."],
  UNAVAILABLE:["Servicio no disponible. Inténtalo de nuevo.","Service unavailable. Try again.","Serviço indisponível. Tente novamente."]
 };
 const fallback=["No se pudo completar la operación.","Could not complete the operation.","Não foi possível concluir a operação."] as const;
 const values=typeof code==="string"&&Object.hasOwn(copy,code)?copy[code]!:fallback;
 return values[language==="es"?0:language==="pt-BR"?2:1];
}
type Save=AccountCampaignSave;
type RevisitStage="tiny-woods"|"thunderwave-cave"|"mt-steel";
// randomUUID is unavailable on plain HTTP LAN; getRandomValues remains available.
export function campaignUuid():string{
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]!&15)|64;bytes[8]=(bytes[8]!&63)|128;
 const h=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
 return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}
export function openAccountCampaigns(language:string,onExit:()=>void,settings?:()=>{musicVolume:number;effectsVolume:number;renderer:string},setMenuMusic:(playing:boolean)=>void=()=>{},onLanguageChange:(language:AppLanguage)=>void=()=>{},onSettings?:()=>void):()=>void{
 const tr=(a:string,b:string,c:string)=>language==="es"?a:language==="pt-BR"?c:b;
 function changeLanguage(value:unknown){
  if(value!=="es"&&value!=="en"&&value!=="pt-BR")return;
  if(language===value)return;
  language=value;root.lang=value;onLanguageChange(value);
 }
 ensureExplorersDialogStyle(document);
 const root=document.createElement("section");
 root.dataset.explorersAccountCampaigns="true";root.lang=language;
 root.style.cssText="position:fixed;inset:0;z-index:10000;background:linear-gradient(#051a2c55,#061b3500 40%,#03182b9c),var(--mondria-intro-image,url('/ui/mystery-dungeon/title/explorers-background.webp')) center/cover no-repeat;color:white;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;overflow:auto;font:16px system-ui";
 document.body.append(root);
 let disposed=false, socket:WebSocket|null=null, frame:HTMLIFrameElement|null=null, saves:Save[]=[], draftId:string|null=null, pending:{id:string;kind:string}|null=null, pendingIdentity:Record<string,unknown>|null=null;
 let expeditionFrame=false,selected:Save|null=null,lastView:DungeonView|null=null,renderGeneration=0,autoEnter=false;
 let campaignReplay=false,revisitStages:RevisitStage[]=[],returnToBoard=false;
 let storyView:AccountStoryView|null=null,refugeView:AccountRefugeView|null=null,defeatView:{dispose():void}|null=null;
 let steelArrival:{dispose():void}|null=null;
 let town: DungeonTownPresenceView|null=null;
 const townKey=(event:KeyboardEvent)=>{if(town?.key(event))event.preventDefault();};
 function showTown(){
  if(pending)return;
  clear();root.style.padding="0";
  const back=()=>showExpeditionResult(true);
  town=new DungeonTownPresenceView(document,language==="es"||language==="pt-BR"?language:"en",
   command=>{if(command.action==="leave"&&pending){leaveAfterAck=true;return false;}return send("town",{command:JSON.stringify({...command,kind:"town-presence",version:1})});},
   species=>"/dungeon/awakening/portrait/"+species+".webp",
   place=>place==="expeditions"?showExpeditionResult(true,true):back(),back,undefined,true);
  const exit=button(tr("Volver al refugio","Return to base","Voltar à base"),back);
  exit.style.cssText="position:absolute;right:12px;top:12px;z-index:6";
  root.append(town.element,exit);window.addEventListener("keydown",townKey);town.start();
 }
 let leaveAfterAck=false;
 let deleteTarget:Save|null=null,showEmptySelector=false,deleteNotice="";
 const gamepadMenu=new GamepadMenuInput();
 const gamepadPolling=new GamepadPollingScheduler(window,document,()=>{
  const pad=activeGamepad(window);
  const modal=document.querySelector<HTMLDialogElement>("dialog[open]");
  // Cutscenes and the refuge already own their input, as do native choice dialogs.
  const menu=document.hasFocus()&&!frame&&!storyView&&!refugeView&&!defeatView&&!steelArrival&&!town&&!modal?root:null;
  gamepadMenu.sample(pad,menu,performance.now());
  return pad?null:DISCONNECTED_GAMEPAD_POLL_MS;
 });
 gamepadPolling.mount();
 const deletionText=(a:string,b:string,c:string)=>language==="es"?a:language==="pt-BR"?c:b;
 function disposeExpedition(){steelArrival?.dispose();steelArrival=null;window.removeEventListener("keydown",townKey);town?.stop();town=null;expeditionFrame=false;++renderGeneration;storyView?.dispose();storyView=null;defeatView?.dispose();defeatView=null;refugeView?.dispose();refugeView=null;}
 const button=(label:string,action:()=>void)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.className="rpg-choice";b.onclick=action;return b;};
 const note=(message:string)=>{const p=document.createElement("p");p.setAttribute("role","status");p.textContent=message;p.className="explorers-rpg-window rpg-connection-note";p.style.cssText="max-width:640px;text-align:center";return p;};
 function clear(){disposeExpedition();frame=null;root.replaceChildren();root.style.padding="24px";}
 // Keep the intro art and logo during connection and recovery.
 function showConnectionScreen(message:string,actionLabel?:string){
  const t=(a:string,b:string,pt:string)=>language==="es"?a:language==="pt-BR"?pt:b;
  const logo=document.createElement("img");logo.src="/ui/mystery-dungeon/title/explorers-logo.webp";logo.alt="Mondria: Explorers of Destiny";
  logo.className="rpg-connection-logo";
  const panel=document.createElement("section");panel.dataset.explorersConnectionPanel="true";panel.className="explorers-rpg-window";
  panel.dataset.connectionState=actionLabel?"interrupted":"connecting";panel.dataset.connectionArt="fallback";
  panel.setAttribute("aria-labelledby","explorers-connection-heading");
  const atlas=document.createElement("img");
  const atlasUrl="/ui/mystery-dungeon/dialog/explorers-dialog-atlas.webp?v=b747a538";
  // Do not expose a thick blank border while the texture is loading or missing.
  atlas.onload=()=>{if(panel.isConnected&&atlas.naturalWidth===512&&atlas.naturalHeight===512){panel.style.setProperty("--rpg-atlas",'url("'+atlasUrl+'")');panel.dataset.connectionArt="ready";}};
  atlas.onerror=()=>{if(panel.isConnected)panel.dataset.connectionArt="fallback";};
  const emblem=document.createElement("span");emblem.className="rpg-connection-emblem";emblem.setAttribute("aria-hidden","true");
  const mark=document.createElement("span");mark.className="rpg-connection-emblem-mark";mark.textContent=actionLabel?"!":"…";emblem.append(mark);
  const heading=document.createElement("h2");heading.id="explorers-connection-heading";heading.className="rpg-connection-title";
  heading.textContent=actionLabel?t("Conexión interrumpida","Connection interrupted","Conexão interrompida"):t("Preparando tu aventura","Preparing your adventure","Preparando sua aventura");
  const status=document.createElement("p");status.className="rpg-connection-copy";status.setAttribute("role",actionLabel?"alert":"status");
  status.textContent=message;
  panel.append(emblem,heading,status);
  if(actionLabel){
   const actions=document.createElement("div");actions.className="rpg-connection-actions";
   const primary=button(actionLabel,connect);primary.className="rpg-connection-action rpg-connection-primary";
   const leave=button(t("Cerrar sesión","Sign out","Encerrar sessão"),onExit);leave.className="rpg-connection-action rpg-connection-secondary";
   actions.append(primary,leave);panel.append(actions);
   root.append(logo,panel);primary.focus({preventScroll:true});
  }else{
   const progress=document.createElement("div");progress.className="rpg-connection-progress";progress.setAttribute("aria-hidden","true");for(let i=0;i<5;i++)progress.append(document.createElement("span"));panel.append(progress);
   root.append(logo,panel);
  }
  atlas.src=atlasUrl;
 }
 function fail(_message:string){clear();setMenuMusic(true);showConnectionScreen(tr("Se ha interrumpido la conexión con Explorers. Intenta conectarte de nuevo.","The connection to Explorers was interrupted. Try connecting again.","A conexão com Explorers foi interrompida. Tente conectar novamente."),tr("Reconectar","Reconnect","Reconectar"));}
 function send(kind:string,extra:Record<string,unknown>={}){
  if(disposed||pending||socket?.readyState!==WebSocket.OPEN)return false;
  const requestId=campaignUuid();pending={id:requestId,kind};
  socket.send(JSON.stringify({kind,requestId,...extra}));return true;
 }
 function menu(){
  selected=null;lastView=null;campaignReplay=false;revisitStages=[];returnToBoard=false;showEmptySelector=true;clear();setMenuMusic(true);root.style.padding="0";
  renderAccountSaveSelector(root,{language,saves,onExit,...(onSettings?{onSettings}:{}),onNew:startNew,onSelect:save=>{
   if(send("select",{id:save.id}))loadingLobby(tr("Cargando partida…","Loading save…","Carregando partida…"));
  },onDelete:save=>{
   if(send("prepare-delete",{id:save.id})){
    deleteTarget=save;
    loadingLobby(deletionText("Verificando partida…","Checking save…","Verificando partida…"));
   }else if(!pending)fail(deletionText("No se pudo verificar la partida.","Could not verify save.","Não foi possível verificar a partida."));
  }});
  if(deleteNotice){const status=root.querySelector<HTMLElement>("[data-account-lobby-status]");if(status)status.textContent=deleteNotice;deleteNotice="";}
 }
 function loadingLobby(message:string){
  for(const b of root.querySelectorAll<HTMLButtonElement>("button"))b.disabled=true;
  const status=root.querySelector<HTMLElement>("[data-account-lobby-status]");
  if(status)status.textContent=message;
 }
 function startNew(){
  if(pending)return;
  draftId=campaignUuid();pendingIdentity=null;
  clear();setMenuMusic(true);const generation=renderGeneration;
  root.append(note(tr("Cargando el despertar…","Loading awakening…","Carregando o despertar…")));
  void fetch("/dungeon/awakening/manifest.json",{cache:"no-cache"}).then(async r=>{
   if(!r.ok)throw Error("missing manifest");
   const m=await r.json();if(!m.files?.["quiz.json"]||!m.files?.["index.html"])throw Error("invalid manifest");
   if(disposed||generation!==renderGeneration||!draftId)return;
   root.replaceChildren();root.style.padding="0";
   setMenuMusic(false); // Awakening iframe owns its own soundtrack.
   frame=document.createElement("iframe");frame.title="Mondria — Awakening";frame.allow="autoplay; fullscreen; gamepad";
   frame.style.cssText="display:block;width:100%;height:100%;min-height:0;min-width:0;flex:1;border:0";
   // Deliberately no hero or heroName parameter: every new save starts at Welcome.
   frame.src="/dungeon/awakening/index.html?"+new URLSearchParams({lang:language});
   frame.onload=()=>frame?.focus();root.append(frame);
  }).catch(()=>{if(!disposed&&generation===renderGeneration)fail(tr("Faltan los recursos del despertar. Ejecuta el importador.","Awakening assets are missing. Run the importer.","Faltam os recursos do despertar. Execute o importador."));});
 }
 function showSave(save:Save,enterImmediately:boolean){
  draftId=null;pendingIdentity=null;selected=save;lastView=null;campaignReplay=false;revisitStages=[];returnToBoard=false;clear();
  // The dungeon is not known until the server returns the saved expedition.
  root.append(note(tr("Recuperando partida…","Resuming saved game…","Recuperando partida…")));
  autoEnter=enterImmediately;
  requestExpeditionState();
 }
 function requestExpeditionState(){
  const command=JSON.stringify({version:1,kind:"expedition",requestId:campaignUuid(),action:"state"});
  if(!send("expedition",{command}))fail(tr("No se pudo abrir la expedición.","Could not open expedition.","Não foi possível abrir a expedição."));
 }
 function selectFirstDestination(){
  const retry=lastView?.status==="fainted"&&lastView.dungeonId==="thunderwave-cave";
  if(pending||!selected||!lastView||(!retry&&(lastView.status!=="cleared"||lastView.dungeonId!=="tiny-woods"))||root.querySelector("dialog[open]"))return;
  const dialog=document.createElement("dialog");dialog.className="explorers-rpg-window";dialog.dataset.firstDestination="true";
  const title=document.createElement("h2");title.className="rpg-title";title.textContent=tr("Mazmorras","Dungeons","Masmorras");
  const choices=document.createElement("div");choices.className="rpg-choices";
  const close=()=>{unbind();dialog.close();dialog.remove();root.querySelector<HTMLElement>('[data-account-refuge]')?.focus({preventScroll:true});};
  const cave=button(tr("Cueva Onda Trueno","Thunderwave Cave","Caverna Onda Trovoada"),()=>{close();showThunderwaveArrival(retry);});
  const back=button(tr("Volver","Back","Voltar"),close);
  const board=button(tr("Tablón de expediciones","Rescue board","Quadro de resgates"),()=>{close();showExpeditionResult(true,true);});
  const options=retry?[cave,back]:[cave,board,back];
  choices.append(...options);dialog.append(title,choices);root.append(dialog);
  const unbind=bindExplorersChoices(dialog,options,close);
  dialog.addEventListener("cancel",e=>{e.preventDefault();close();});
  dialog.showModal();cave.focus({preventScroll:true});
 }
 function showSteelArrival(retry=false){
  if(pending||!selected||!lastView||campaignReplay)return;
  if(retry?lastView.dungeonId!=="mt-steel"||!["fainted","abandoned"].includes(lastView.status):lastView.dungeonId!=="thunderwave-cave"||lastView.status!=="cleared")return;
  const save=selected,runId=lastView.runId;clear();root.style.padding="0";setMenuMusic(false);
  steelArrival=mountMtSteelArrival(root,save,language,retry,settings?.().musicVolume??.7,settings?.().effectsVolume??.85,()=>{
   if(lastView?.runId!==runId||!send(retry?"retry-expedition":"next-expedition",{runId}))return false;
   autoEnter=true;return true;
  },()=>showExpeditionResult(true,true));
 }
 function showThunderwaveArrival(retry=false){
  if(pending||!selected||!lastView||(retry?(lastView.status!=="fainted"||lastView.dungeonId!=="thunderwave-cave"):(lastView.status!=="cleared"||lastView.dungeonId!=="tiny-woods")))return;
  const presentation=retry?THUNDERWAVE_RETRY_STEP:THUNDERWAVE_ENTRY_STEP;
  const save=selected,runId=lastView.runId;clear();root.style.padding="0";setMenuMusic(false);
  storyView=mountAccountStory(root,save,language,step=>{
   if(step!==presentation||lastView?.runId!==runId)return false;
   if(!send(retry?"retry-expedition":"next-expedition",{runId}))return false;
   autoEnter=true;return true;
  },settings?.().musicVolume??.7,()=>{if(retry)showThunderwaveRetryRefuge();else showExpeditionResult(true);},settings?.().effectsVolume??.85);
  storyView.update(presentation);
 }
 function showThunderwaveRetryRefuge(){
  if(!selected||lastView?.status!=="fainted"||lastView.dungeonId!=="thunderwave-cave")return;
  clear();root.style.padding="0";setMenuMusic(false);
  refugeView=mountAccountRefuge(root,selected,language,{musicVolume:settings?.().musicVolume??.7,effectsVolume:settings?.().effectsVolume??.85,onBack:()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},onName:()=>false,onExpeditions:selectFirstDestination,onTown:()=>{},firstDeparture:true,retryWake:true});
 }
 function showExpeditionResult(storyComplete=false,showLobby=false){
  clear();root.style.padding="0";
  if(!selected||!lastView){menu();return;}
  if(campaignReplay&&lastView.status!=="active"){returnToBoard=true;root.append(note(tr("Volviendo al tablón…","Returning to the rescue board…","Voltando ao quadro de resgates…")));requestExpeditionState();return;}
  if(!campaignReplay&&lastView.dungeonId==="thunderwave-cave"&&lastView.status==="fainted"){
   const save=selected,runId=lastView.runId;setMenuMusic(false);
   storyView=mountAccountStory(root,save,language,step=>{if(step!==THUNDERWAVE_DEFEAT_STEP||lastView?.runId!==runId)return false;queueMicrotask(()=>{if(!disposed&&lastView?.runId===runId)showThunderwaveRetryRefuge();});return true;},settings?.().musicVolume??.7,()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},settings?.().effectsVolume??.85);
   storyView.update(THUNDERWAVE_DEFEAT_STEP);return;
  }
  if(!campaignReplay&&lastView.dungeonId==="tiny-woods"&&lastView.status==="fainted"){
   setMenuMusic(false);
   const runId=lastView.runId;
   defeatView=mountAccountDefeat(root,selected,language,settings?.().musicVolume??.7,settings?.().effectsVolume??.85,()=>{if(!send("retry-expedition",{runId}))return false;loadingLobby(tr("Preparando expedición…","Preparing expedition…","Preparando expedição…"));return true;},()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));});return;
  }
  if(lastView.status==="cleared"&&lastView.dungeonId==="mt-steel"&&(selected.steelStep??0)<7){setMenuMusic(false);root.append(note(tr("Regresando del rescate…","Returning from the rescue…","Voltando do resgate…")));if(!send("mt-steel-story"))fail("Mt. Steel story unavailable");return;}
  if(lastView.status==="cleared"&&lastView.dungeonId==="mt-steel"){
   storyComplete=true;
   const step=selected.sinisterStep??0;
   if(step!==1&&step!==6){
    setMenuMusic(false);root.append(note(tr("Preparando el siguiente capítulo…","Preparing the next chapter…","Preparando o próximo capítulo…")));
    if(!send("sinister-prelude"))fail("Sinister Woods story unavailable");
    return;
   }
  }
  if(lastView.status==="cleared"&&!storyComplete){
   setMenuMusic(false);
   root.append(note(tr("Regresando del rescate…","Returning from the rescue…","Voltando do resgate…")));
   if(!(lastView.dungeonId==="thunderwave-cave"?send("thunderwave-story"):send("rescue-story")))fail(tr("No se pudo recuperar la historia.","Could not resume the story.","Não foi possível recuperar a história."));
   return;
  }
  if(lastView.status==="cleared"&&!showLobby&&(storyComplete||lastView.dungeonId==="thunderwave-cave")){
   setMenuMusic(false);
   refugeView=mountAccountRefuge(root,selected,language,{musicVolume:settings?.().musicVolume??.7,effectsVolume:settings?.().effectsVolume??.85,onBack:()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},onName:teamName=>send("name-team",{teamName}),onExpeditions:()=>{if(lastView?.dungeonId==="tiny-woods")selectFirstDestination();else showExpeditionResult(true,true);},onTown:showTown,onClaimStorage:()=>send("claim-reunion-storage"),missionCleared:lastView.dungeonId==="thunderwave-cave"||lastView.dungeonId==="mt-steel",firstDeparture:lastView.dungeonId==="tiny-woods"});return;
  }
  setMenuMusic(true);
  const view=lastView;
  renderAccountLobby(root,{language,selected,view,campaignReplay,revisitStages,onExit,...(onSettings?{onSettings}:{}),
  onReleaseReserve:reserveId=>{
   if(pending||campaignReplay||view.status!=="cleared"||selected?.steelStep!==7)return;
   send("team-release",{reserveId,confirmed:true});
  },
  onPlanReserve:reserveId=>{
   if(pending||campaignReplay||view.status!=="cleared")return;
   send("team-plan",{reserveId});
  },
  onRevisit:stage=>{
   if(pending||campaignReplay)return;
   if(selected?.steelStep===7){
    const current=selected,revision=view.revision;
    void fetch("/dungeon/awakening/quiz.json",{cache:"no-cache"}).then(async res=>{
     if(!res.ok)throw Error("missing sprite metadata");const q=await res.json();
     const ready=(id:number)=>!!(q.wakeSprites?.[id]&&q.walkSprites?.[id]&&q.combatSprites?.Attack?.[id]&&q.combatSprites?.Hurt?.[id]);
     const candidates=stage==="thunderwave-cave"?[19,29,100,261,239,311,312]:stage==="mt-steel"?[21,263,304,343,74,236,307,374,127]:[];
     const recruitAssets=candidates.filter(id=>ready(id)&&q.storyActorSources?.[id]?.source==="local-pmdo");
     const candidate=current.departure?.candidates.find(c=>c.id===current.departure?.selectedId);
     if(candidate&&(!ready(candidate.dexId)||q.storyActorSources?.[candidate.dexId]?.source!=="local-pmdo"))throw Error("missing PMD combat sprites "+candidate.dexId);
     if(selected!==current||lastView?.revision!==revision||pending)return;
     if(send("revisit-expedition",{runId:view.runId,stage,recruitAssets})){autoEnter=true;loadingLobby(tr("Preparando exploración…","Preparing exploration…","Preparando exploração…"));}
    }).catch(()=>{const status=root.querySelector<HTMLElement>(".account-team-plan-status");if(status)status.textContent=tr("Faltan sprites PMD. Ejecuta npm run gba:magnemite:install-local o npm run gba:recruitment:expand-local.","Missing PMD sprites. Run the Magnemite installer or npm run gba:recruitment:expand-local.","Faltam sprites PMD. Execute o instalador Magnemite ou npm run gba:recruitment:expand-local.");});
    return;
   }
   if(send("revisit-expedition",{runId:view.runId,stage})){autoEnter=true;loadingLobby(tr("Preparando exploración…","Preparing exploration…","Preparando exploração…"));}
  },
  onLeaveRevisit:()=>{
   if(pending||!campaignReplay||view.status!=="active")return;
   const command=JSON.stringify({version:1,kind:"expedition",requestId:campaignUuid(),action:"abandon",expectedRevision:view.revision});
   if(send("expedition",{command,runId:view.runId}))loadingLobby(tr("Regresando a la campaña…","Returning to the campaign…","Voltando à campanha…"));
  },
  onBack:()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},
  ...(view.status==="cleared"?{onRefuge:()=>showExpeditionResult(true)}:{}),
  onPlay:()=>{
   if(pending)return;
   if(view.status==="cleared"&&view.dungeonId==="tiny-woods"){showThunderwaveArrival();return;}
   if(view.status==="cleared"&&view.dungeonId==="thunderwave-cave"){
    showSteelArrival();return;
   }
   if(view.status==="active"){
    // Another browser may have advanced the saved run while this lobby was open.
    autoEnter=true;requestExpeditionState();loadingLobby(tr("Recuperando expedición…","Resuming expedition…","Recuperando expedição…"));
   }
   else if(view.status==="fainted"||view.status==="abandoned"){
    if(view.dungeonId==="mt-steel"){showSteelArrival(true);return;}
    if(send("retry-expedition",{runId:view.runId}))loadingLobby(tr("Preparando expedición…","Preparing expedition…","Preparando expedição…"));
   }
  }});
 }
 function showThunderwaveInterlude(presentation:number,onFinish:()=>void,onBack:()=>void){
  if(!selected||lastView?.status!=="cleared"||lastView.dungeonId!=="thunderwave-cave")return;
  const runId=lastView.runId,save=selected;
  clear();root.style.padding="0";setMenuMusic(false);
  storyView=mountAccountStory(root,save,language,step=>{
   if(step!==presentation||lastView?.runId!==runId)return false;
   queueMicrotask(()=>{if(!disposed&&lastView?.runId===runId){clear();onFinish();}});return true;
  },settings?.().musicVolume??.7,onBack,settings?.().effectsVolume??.85);
  storyView.update(presentation);
 }
 function showEmptyMailbox(){
  if(!selected||lastView?.status!=="cleared"||lastView.dungeonId!=="thunderwave-cave")return;
  const save=selected;clear();root.style.padding="0";setMenuMusic(false);
  const back=()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));};
  refugeView=mountAccountRefuge(root,save,language,{musicVolume:settings?.().musicVolume??.7,effectsVolume:settings?.().effectsVolume??.85,onBack:back,onName:()=>false,onExpeditions:()=>{},onTown:()=>{},emptyMailbox:front=>showThunderwaveInterlude(front?THUNDERWAVE_MAILBOX_STEP:THUNDERWAVE_MAILBOX_WARNING_STEP,front?()=>showStory(4,true,true):showEmptyMailbox,back),emptyMailboxReminder:()=>showThunderwaveInterlude(THUNDERWAVE_MAILBOX_REMINDER_STEP,showEmptyMailbox,back)});
 }
 function showStory(step:number,thunderwave=false,mailboxRead=false){
  if(thunderwave!== (lastView?.dungeonId==="thunderwave-cave")){fail(tr("Respuesta de historia inválida.","Invalid story response.","Resposta de história inválida."));return;}
  if(!selected||lastView?.status!=="cleared"||!Number.isInteger(step)||step<0||step>(thunderwave?ACCOUNT_THUNDERWAVE_TOTAL:ACCOUNT_STORY_TOTAL)){
   fail(tr("Respuesta de historia inválida.","Invalid story response.","Resposta de história inválida."));return;
  }
  if(thunderwave&&step===ACCOUNT_THUNDERWAVE_TOTAL){revisitStages=["tiny-woods","thunderwave-cave"];showExpeditionResult(true);return;}
  if(!thunderwave&&step===ACCOUNT_STORY_TOTAL){revisitStages=["tiny-woods"];showExpeditionResult(true);return;}
  if(thunderwave&&step===3&&!mailboxRead){showThunderwaveInterlude(THUNDERWAVE_DREAM_STEP,()=>showStory(3,true,true),()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));});return;}
  if(thunderwave&&step===4&&!mailboxRead){showEmptyMailbox();return;}
  if(!thunderwave&&step===10&&!mailboxRead&&["en","es","de","fr","it"].includes(language)){
   const save=selected;clear();root.style.padding="0";setMenuMusic(false);
   refugeView=mountAccountRefuge(root,save,language,{musicVolume:settings?.().musicVolume??.7,effectsVolume:settings?.().effectsVolume??.85,onBack:()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},onName:()=>false,onExpeditions:()=>{},onTown:()=>{},firstMailbox:()=>showStory(10,false,true)});return;
  }
  if(!storyView){
   clear();root.style.padding="0";setMenuMusic(false);
   storyView=mountAccountStory(root,selected,language,(expectedStep,teamName)=>thunderwave?send("thunderwave-story",{expectedStep:expectedStep-ACCOUNT_STORY_TOTAL}):teamName===undefined?send("rescue-story",{expectedStep}):send("name-team",{teamName}),settings?.().musicVolume??.7,()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},settings?.().effectsVolume??.85);
  }
  storyView.update(thunderwave?ACCOUNT_STORY_TOTAL+step:step);
 }
 function renderExpedition(view:DungeonView){
  lastView=view;
  if(view.status!=="active"){showExpeditionResult();return;}
  const thunderwave=view.dungeonId==="thunderwave-cave";
  const steel=view.dungeonId==="mt-steel";
  if(!thunderwave&&!steel&&view.dungeonId!=="tiny-woods"){fail(tr("Expedición no disponible.","Expedition unavailable.","Expedição indisponível."));return;}
  const atlases=steel?[39,40,64].map(id=>"mt-steel-"+id+"-atlas.webp"):[thunderwave?"thunderwave-cave-atlas.webp":"tiny-woods-atlas.webp"];
  const music=steel?120:thunderwave?14:125;
  clear();const generation=renderGeneration;
  root.append(note(steel?tr("Cargando Monte Acero…","Loading Mt. Steel…","Carregando Monte Aço…"):thunderwave?tr("Cargando Cueva Onda Trueno…","Loading Thunderwave Cave…","Carregando Caverna Onda Trovoada…"):tr("Cargando Bosque Menudo…","Loading Tiny Woods…","Carregando Floresta Pequena…")));
  void fetch("/dungeon/awakening/manifest.json",{cache:"no-cache"}).then(async response=>{
   if(!response.ok)throw Error("missing manifest");
   const m=await response.json();
   if(!["tiny-woods.html","tiny-woods-engine.mjs",...atlases,"audio/"+music+".webm"].every(name=>m.files?.[name]))throw Error("missing Tiny Woods assets");
   if(disposed||generation!==renderGeneration||!selected)return;
   root.replaceChildren();root.style.padding="0";
   setMenuMusic(false); // Stop menu BGM before Tiny Woods (track 125).
   expeditionFrame=true;
   frame=document.createElement("iframe");frame.title=steel?"Mondria — Mt. Steel":thunderwave?"Mondria — Thunderwave Cave":"Mondria — Tiny Woods";frame.allow="autoplay; fullscreen; gamepad";
   frame.style.cssText="display:block;width:100%;height:100%;min-height:0;min-width:0;flex:1;border:0";
   frame.src="/dungeon/awakening/tiny-woods.html?"+new URLSearchParams({campaign:"1",lang:language});
   frame.onload=()=>frame?.focus();root.append(frame);
  }).catch(()=>{if(!disposed&&generation===renderGeneration)fail(steel?tr("Faltan los atlas 39/40/64 o la música 120 de Monte Acero.","Mt. Steel atlases 39/40/64 or music 120 are missing.","Faltam os atlas 39/40/64 ou a música 120 do Monte Aço."):thunderwave?tr("Faltan el atlas original 50 de Cueva Onda Trueno o la música 14. Ejecuta los reparadores de recursos y audio.","Thunderwave Cave atlas 50 or music 14 is missing. Run the asset and audio repair tools.","Faltam o atlas original 50 da Caverna Onda Trovoada ou a música 14. Execute as ferramentas de reparo de recursos e áudio."):tr("Faltan los recursos de Bosque Menudo o la música 125. Ejecuta el importador actualizado.","Tiny Woods assets or music 125 are missing. Run the updated importer.","Faltam os recursos da Floresta Pequena ou a música 125. Execute o importador atualizado."));});
 }
 function postExpedition(kind:string,extra:Record<string,unknown>={}){
  // Labels are presentation-only; the authoritative view and move slots stay untouched.
  const locale=language==="es"?"es":language==="pt-BR"?"pt-BR":"en";
  const moveLabels=Object.fromEntries((lastView?.hero.moves??[]).map(move=>[move.name,localizeMoveName(move.name,locale)]));
  frame?.contentWindow?.postMessage({kind,...extra,moveLabels},location.origin);
 }
 function saveResult(){
  if(pendingIdentity&&send("create",{identity:pendingIdentity})){
   root.append(note(tr("Guardando partida…","Saving game…","Salvando partida…")));
  }
 }
 const receive=(event:MessageEvent)=>{
  if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow)return;
  const d=event.data;
  if(expeditionFrame){
   if(!selected||!lastView)return;
   if(d?.kind==="mondria-tiny-woods-ready"){
    const config=settings?.()??{musicVolume:.7,effectsVolume:.85,renderer:"auto"};
    postExpedition("mondria-tiny-woods-init",{selection:{hero:selected.hero,partner:selected.partner,heroName:selected.heroName,partnerName:selected.partnerName,locale:language,campaignReplay,...config},view:lastView});
   }else if(d?.kind==="mondria-tiny-woods-turn"&&typeof d.requestId==="string"&&/^tw_\d{1,9}$/.test(d.requestId)&&!pending&&lastView.status==="active"){
    const command=JSON.stringify({version:1,kind:"expedition",requestId:d.requestId,action:"turn",turn:d.action});
    if(!send("expedition",{command,runId:lastView.runId}))postExpedition("mondria-tiny-woods-result",{result:{kind:"error",requestId:d.requestId,code:"UNAVAILABLE"}});
   }else if(d?.kind==="mondria-tiny-woods-return"&&!pending){
    showExpeditionResult();
   }else if(d?.kind==="mondria-tiny-woods-failed"){fail(tr("No se pudo iniciar el renderizador de la expedición.","Expedition renderer could not start.","Não foi possível iniciar o renderizador da expedição."));}
   return;
  }
  if(!draftId||pending||pendingIdentity)return;
  if(d?.kind==="mondria-explorers-language"){changeLanguage(d.language);return;}
  if(d?.kind!=="mondria-explorers-intro-complete")return;
  changeLanguage(d.language);pendingIdentity={id:draftId,hero:d.hero,partner:d.partner,heroName:d.heroName,partnerName:d.partnerName};
  saveResult();
 };
 window.addEventListener("message",receive);
 function connect(){
  if(disposed)return;socket?.close();pending=null;leaveAfterAck=false;deleteTarget=null;
  clear();setMenuMusic(true);showConnectionScreen(tr("Verificando tu sesión y tus partidas…","Checking your session and saved games…","Verificando sua sessão e suas partidas…"));
  const url=new URL("/explorers-campaign",location.href);url.protocol=location.protocol==="https:"?"wss:":"ws:";
  const ws=new WebSocket(url);socket=ws;
  ws.onmessage=event=>{
   if(socket!==ws||disposed)return;
   let d;try{d=JSON.parse(event.data);}catch{return;}
   if(d.kind==="town-presence"){town?.receive(d);return;}
   if(d.kind==="ready"){if(pendingIdentity)saveResult();else if(selected)send("select",{id:selected.id});else send("list");return;}
   if(!pending||d.requestId!==pending.id)return;
   const requested=pending.kind;pending=null;
   if(requested==="town"&&d.kind==="town-ack"){if(leaveAfterAck){leaveAfterAck=false;send("town",{command:JSON.stringify({kind:"town-presence",version:1,action:"leave"})});}return;}
   if(d.kind==="list"&&requested==="list"&&Array.isArray(d.saves)){
    saves=d.saves;deleteTarget=null;if(!saves.length&&!showEmptySelector)startNew();else menu();
   }else if(d.kind==="delete-prepared"&&requested==="prepare-delete"){
    const target=deleteTarget;deleteTarget=null;
    if(!target||d.save?.id!==target.id||d.save.heroName!==target.heroName||d.save.partnerName!==target.partnerName||typeof d.token!=="string"){
     fail(deletionText("No se pudo confirmar la identidad de la partida.","Could not confirm save identity.","Não foi possível confirmar a identidade da partida."));return;
    }
    const token=d.token;
    menu();
    showAccountDeleteConfirmation(root,target,language,()=>{
     if(send("confirm-delete",{id:target.id,token})){
      loadingLobby(deletionText("Eliminando partida…","Deleting save…","Excluindo partida…"));return true;
     }
     fail(deletionText("No se envió la eliminación. Reconecta y revisa tus partidas.","Deletion was not sent. Reconnect and check your saves.","A exclusão não foi enviada. Reconecte e confira suas partidas."));return false;
    },()=>{
     // Listing invalidates the unused server challenge and restores the selector.
     if(send("list"))loadingLobby(deletionText("Eliminación cancelada.","Deletion cancelled.","Exclusão cancelada."));
     else fail(deletionText("Reconecta para ver tus partidas.","Reconnect to view your saves.","Reconecte para ver suas partidas."));
    });
   }else if(d.kind==="deleted"&&requested==="confirm-delete"&&typeof d.deleted==="boolean"){
    deleteNotice=d.deleted?deletionText("Partida eliminada correctamente.","Save deleted.","Partida excluída."):deletionText("La partida ya no está disponible.","The save is no longer available.","A partida não está mais disponível.");
    if(send("list"))loadingLobby(deleteNotice);else fail(deleteNotice);
   }else if(d.kind==="error"&&(requested==="prepare-delete"||requested==="confirm-delete")){
    deleteTarget=null;
    deleteNotice=deletionText("No se confirmó la eliminación. Revisa tus partidas antes de reintentar.","Deletion was not confirmed. Check your saves before retrying.","A exclusão não foi confirmada. Confira suas partidas antes de tentar novamente.");
    if(send("list"))loadingLobby(deleteNotice);else fail(deleteNotice);
   }else if((d.kind==="created"&&requested==="create")||(d.kind==="selected"&&requested==="select")){
    try{showSave(d.save,requested==="create");}catch(error){console.error("[explorers] Save transition failed",error);fail(tr("No se pudo recuperar la partida. Intenta reconectar.","Could not resume the saved game. Try reconnecting.","Não foi possível recuperar a partida. Tente reconectar."));}
   }
   else if(d.kind==="team-named"&&requested==="name-team"&&selected&&typeof d.teamName==="string"){selected.teamName=d.teamName;showStory(d.step);}
   else if(d.kind==="rescue-story"&&requested==="rescue-story"){if(selected)selected.reunionReward=d.reunionReward;showStory(d.step);}
   else if(d.kind==="reunion-storage"&&requested==="claim-reunion-storage"&&selected){selected.reunionReward=d.reunionReward;selected.thunderwaveReward=d.thunderwaveReward;if(Number.isSafeInteger(d.teamMoney)&&d.teamMoney>=0&&d.teamMoney<=99999)selected.teamMoney=d.teamMoney;showExpeditionResult(true);const status=root.querySelector<HTMLElement>(".refuge-hint");if(status)status.textContent=d.claimed>0?tr("Objetos recuperados: ","Items retrieved: ","Itens recuperados: ")+d.claimed:tr("No hay espacio o recompensas pendientes.","No space or pending rewards.","Sem espaço ou recompensas pendentes.");}
   else if(d.kind==="mt-steel-story"&&requested==="mt-steel-story"&&selected&&lastView?.dungeonId==="mt-steel"&&lastView.status==="cleared"){
    if(!Number.isInteger(d.step)||d.step<0||d.step>7){fail("Invalid Mt. Steel story");return;}selected.steelStep=d.step;selected.steelReward=d.reward;if(Array.isArray(d.reserves))selected.reserves=d.reserves;if(d.departure)selected.departure=d.departure;if(Number.isSafeInteger(d.teamMoney)&&d.teamMoney>=0&&d.teamMoney<=99999)selected.teamMoney=d.teamMoney;
    if(d.step===7){revisitStages=["tiny-woods","thunderwave-cave","mt-steel"];showExpeditionResult(true);return;}const current=selected,step=d.step,runId=lastView.runId;clear();root.style.padding="0";setMenuMusic(false);steelArrival=mountMtSteelArrival(root,current,language,false,settings?.().musicVolume??.7,settings?.().effectsVolume??.85,nickname=>lastView?.runId===runId&&send("mt-steel-story",{expectedStep:step,...(nickname===undefined?{}:{nickname})}),()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},step);
   }
   else if(d.kind==="sinister-prelude"&&requested==="sinister-prelude"&&selected&&lastView?.dungeonId==="mt-steel"&&lastView.status==="cleared"){
    if(!Number.isInteger(d.step)||d.step<0||d.step>6||!Number.isInteger(d.clears)||d.clears<0||d.clears>3){fail("Invalid Sinister Woods story");return;}
    selected.sinisterStep=d.step;selected.sinisterClears=d.clears;
    if(d.step===1||d.step===6){showExpeditionResult(true,true);return;}
    const current=selected,step=d.step,runId=lastView.runId;
    clear();root.style.padding="0";setMenuMusic(false);
    steelArrival=mountMtSteelArrival(root,current,language,false,settings?.().musicVolume??.7,settings?.().effectsVolume??.85,()=>lastView?.runId===runId&&send("sinister-prelude",{expectedStep:step}),()=>{if(send("list"))loadingLobby(tr("Cargando partidas…","Loading saves…","Carregando partidas…"));},undefined,step);
   }
   else if(d.kind==="team-plan"&&requested==="team-plan"&&selected){selected.departure=d.departure;showExpeditionResult(true,true);}
   else if(d.kind==="team-release"&&requested==="team-release"&&selected&&Array.isArray(d.reserves)&&d.departure){selected.reserves=d.reserves;selected.departure=d.departure;showExpeditionResult(true,true);}
   else if(d.kind==="error"&&requested==="team-release"){showExpeditionResult(true,true);const status=root.querySelector<HTMLElement>(".account-team-plan-status");if(status)status.textContent=tr("No se pudo despedir al integrante.","Could not release the member.","Não foi possível despedir o membro.");}
   else if(d.kind==="error"&&requested==="team-plan"){showExpeditionResult(true,true);const status=root.querySelector<HTMLElement>(".account-team-plan-status");if(status)status.textContent=tr("No se pudo guardar la formación.","Could not save the formation.","Não foi possível salvar a formação.");}
   else if(d.kind==="thunderwave-story"&&requested==="thunderwave-story"&&selected){selected.thunderwaveReward=d.reward;if(Number.isSafeInteger(d.teamMoney)&&d.teamMoney>=0&&d.teamMoney<=99999)selected.teamMoney=d.teamMoney;showStory(d.step,true);}
   else if(d.kind==="expedition"&&(requested==="expedition"||requested==="retry-expedition"||requested==="next-expedition"||requested==="revisit-expedition")){
    const event=parseDungeonGameEvent(d.event);
    if(!event){fail(tr("Respuesta de expedición inválida.","Invalid expedition response.","Resposta de expedição inválida."));return;}
    if(selected&&Number.isInteger(d.event.sinisterStep)&&d.event.sinisterStep>=0&&d.event.sinisterStep<=6&&Number.isInteger(d.event.sinisterClears)&&d.event.sinisterClears>=0&&d.event.sinisterClears<=3){selected.sinisterStep=d.event.sinisterStep;selected.sinisterClears=d.event.sinisterClears;}
    if(event.kind==="session"){
     lastView=event.view;
     campaignReplay=d.event.campaignReplay===true;
     revisitStages=Array.isArray(d.event.revisitStages)?d.event.revisitStages.filter((stage:unknown):stage is RevisitStage=>stage==="tiny-woods"||stage==="thunderwave-cave"||stage==="mt-steel"):[];
     const enter=autoEnter||requested==="retry-expedition"||requested==="revisit-expedition";autoEnter=false;
     const board=returnToBoard;returnToBoard=false;
     if(enter&&event.view.status==="active")renderExpedition(event.view);else if(board&&!campaignReplay)showExpeditionResult(true,true);else showExpeditionResult();
    }
    else if(campaignReplay&&event.kind==="abandon"&&lastView){
     lastView={...lastView,status:"abandoned",revision:event.revision};showExpeditionResult();
    }
    else if(expeditionFrame){
     if(event.kind==="turn")lastView=event.view;
     if(selected&&Array.isArray(d.event.reserves)){selected.reserves=d.event.reserves;if(d.event.departure)selected.departure=d.event.departure;}
     postExpedition("mondria-tiny-woods-result",{result:{...event,events:Array.isArray(d.event.events)?d.event.events:[]}});
    }
   }
   else if(d.kind==="error"){clear();setMenuMusic(true);showConnectionScreen(accountCampaignError(d.error,language),tr("Reintentar","Retry","Tentar novamente"));}
  };
  ws.onclose=event=>{
   if(socket!==ws||disposed)return;
   fail("connection-interrupted");
  };
 }
 connect();
 return ()=>{disposed=true;gamepadPolling.destroy();disposeExpedition();window.removeEventListener("message",receive);socket?.close();root.remove();setMenuMusic(false);};
}
