import { inputPrompt } from "../../../src/shared/browser/gamepad/input-prompts.js";
import type {AppLanguage} from "../../../src/shared/i18n.js";
import {ensureExplorersDialogStyle,bindExplorersChoices} from "./explorers-dialog-ui.js";
import {normalizeExplorersSettings,saveExplorersSettings,DEFAULT_EXPLORERS_SETTINGS,
 type ExplorersSettings,type ExplorersRenderer,type ExplorersGraphicsFilter} from "../explorers-settings.js";

/** Native RPG window using the same atlas, focus and gamepad navigation as
 * the save confirmation.
 */
export function openExplorersSettings(doc:Document,initial:ExplorersSettings,language:AppLanguage,
 onChange:(settings:ExplorersSettings)=>void):void{
 if(doc.querySelector("dialog[data-explorers-settings][open]"))return;
 ensureExplorersDialogStyle(doc);
 const t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 let settings=normalizeExplorersSettings(initial);
 const dialog=doc.createElement("dialog");dialog.className="explorers-rpg-window";dialog.dataset.explorersSettings="true";
 const title=doc.createElement("h2");title.className="rpg-title";title.id="explorers-settings-title";title.textContent=t("Configuración","Settings","Configurações");
 dialog.setAttribute("aria-labelledby",title.id);
 const detail=doc.createElement("p");detail.className="rpg-text";detail.textContent=t("Preferencias de Explorers of Destiny. Se guardan en este dispositivo.","Explorers of Destiny preferences. Saved on this device.","Preferências de Explorers of Destiny. Salvas neste dispositivo.");
 const choices=doc.createElement("div");choices.className="rpg-choices";choices.style.width="100%";
 const buttons:HTMLButtonElement[]=[];
 const button=(action:()=>void)=>{const b=doc.createElement("button");b.type="button";b.className="rpg-choice";b.onclick=action;buttons.push(b);choices.append(b);return b;};
 const commit=(patch:Partial<ExplorersSettings>)=>{
  settings=normalizeExplorersSettings({...settings,...patch});saveExplorersSettings(settings);onChange(settings);refresh();
 };
 const step=(field:"musicVolume"|"effectsVolume",delta:number)=>{
  const value=Math.round(settings[field]*100);
  const next=delta>0?(value>=100?0:Math.min(100,value+5)):(value<=0?100:Math.max(0,value-5));
  commit({[field]:next/100});
 };
 const music=button(()=>step("musicVolume",5)),effects=button(()=>step("effectsVolume",5));
 const renderers:readonly ExplorersRenderer[]=["auto","webgpu","webgl","canvas2d"];
 const renderer=button(()=>commit({renderer:renderers[(renderers.indexOf(settings.renderer)+1)%renderers.length]!}));
 const filters:readonly ExplorersGraphicsFilter[]=["original","scale2x","scale3x","scale4x","edge2x","edge3x","xbr2x","xbr3x","xbr4x","hq2x","hq3x","hq4x","smooth"];
 const changeFilter=(delta:number)=>commit({graphicsFilter:filters[(filters.indexOf(settings.graphicsFilter)+delta+filters.length)%filters.length]!});
 const graphics=button(()=>changeFilter(1));
 const lab=button(()=>{const url="/dungeon-runtime/graphics-lab.html?lang="+encodeURIComponent(language);doc.defaultView?.open(url,"_blank","noopener,noreferrer");});
 lab.textContent=t("Comparar filtros gráficos","Compare graphics filters","Comparar filtros gráficos");
 const fullscreen=button(()=>{
  const request=doc.fullscreenElement?doc.exitFullscreen?.():doc.documentElement.requestFullscreen?.();
  void request?.catch(()=>{}).finally(refresh);
 });
 fullscreen.disabled=!doc.fullscreenEnabled&&!doc.fullscreenElement;
 const reset=button(()=>commit(DEFAULT_EXPLORERS_SETTINGS));
 reset.textContent=t("Restablecer valores","Restore defaults","Restaurar padrões");
 const close=button(()=>dialog.close());close.textContent=t("Volver","Back","Voltar");
 const hint=doc.createElement("p");hint.className="rpg-hint";hint.append(inputPrompt(doc,"↑ ↓ ← →","dpad"), t(" Seleccionar y ajustar · "," Select and adjust · "," Selecionar e ajustar · "),
   inputPrompt(doc,"Enter",0),t(" Confirmar · "," Confirm · "," Confirmar · "),
   inputPrompt(doc,"Esc",1),t(" Volver. El motor cambia en la próxima expedición."," Back. Renderer applies to the next expedition."," Voltar. O motor muda na próxima expedição."));
 function refresh(){
  music.textContent=t("Música","Music","Música")+"  ◀ "+Math.round(settings.musicVolume*100)+"% ▶";
  effects.textContent=t("Efectos","Effects","Efeitos")+"  ◀ "+Math.round(settings.effectsVolume*100)+"% ▶";
  const name=settings.renderer==="auto"?t("Automático","Automatic","Automático"):settings.renderer==="webgl"?"WebGL2":settings.renderer==="webgpu"?"WebGPU":"Canvas2D";
  renderer.textContent=t("Motor de expedición","Expedition renderer","Motor da expedição")+"  · "+name;
  graphics.textContent=t("Filtro gráfico","Graphics filter","Filtro gráfico")+"  ◀ "+(settings.graphicsFilter==="original"?t("Original","Original","Original"):settings.graphicsFilter==="smooth"?t("Suave","Smooth","Suave"):settings.graphicsFilter==="scale2x"?"Scale2x":settings.graphicsFilter==="scale3x"?"Scale3x":settings.graphicsFilter==="edge2x"?"Mondria Edge 2x":settings.graphicsFilter==="edge3x"?"Mondria Edge 3x":settings.graphicsFilter==="xbr2x"?"xBR 2x":settings.graphicsFilter==="xbr3x"?"xBR 3x":settings.graphicsFilter==="xbr4x"?"xBR 4x":settings.graphicsFilter==="hq2x"?"HQ2x":settings.graphicsFilter==="hq3x"?"HQ3x":settings.graphicsFilter==="hq4x"?"HQ4x":"Scale4x")+" ▶";
  fullscreen.textContent=doc.fullscreenElement?t("Salir de pantalla completa","Exit fullscreen","Sair da tela cheia"):t("Pantalla completa","Fullscreen","Tela cheia");
 }
 dialog.addEventListener("keydown",event=>{
  if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return;
  const delta=event.key==="ArrowRight"?1:-1;
  if(doc.activeElement===music||doc.activeElement===effects){event.preventDefault();step(doc.activeElement===music?"musicVolume":"effectsVolume",delta);}
  else if(doc.activeElement===graphics){event.preventDefault();changeFilter(delta);}
  else if(doc.activeElement===renderer){event.preventDefault();commit({renderer:renderers[(renderers.indexOf(settings.renderer)+delta+renderers.length)%renderers.length]!});}
 });
 dialog.append(title,detail,choices,hint);(doc.fullscreenElement??doc.body).append(dialog);
 const prior=doc.activeElement;
 refresh();dialog.showModal();
 const dispose=bindExplorersChoices(dialog,buttons,()=>dialog.close());
 doc.addEventListener("fullscreenchange",refresh);
 dialog.addEventListener("close",()=>{dispose();doc.removeEventListener("fullscreenchange",refresh);dialog.remove();if(prior instanceof HTMLElement&&prior.isConnected)prior.focus({preventScroll:true});},{once:true});
 music.focus({preventScroll:true});
}
