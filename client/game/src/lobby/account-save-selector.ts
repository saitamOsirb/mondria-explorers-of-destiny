import {ensureExplorersDialogStyle,bindExplorersChoices} from "./explorers-dialog-ui.js";
/** Save selection is deliberately separate from the illustrated rescue board. */
export type AccountDeparturePlan={selectedId:string;members:number;bodySize:number;maxMembers:number;maxBodySize:number;combatReady:boolean;candidates:readonly {id:string;dexId:number;bodySize:number;eligible:boolean}[]};
export type AccountCampaignSave={id:string;hero:number;partner:number;heroName:string;partnerName:string;checkpoint:string;departure?:AccountDeparturePlan;reserves?:readonly {slot:number;member:{id:string;pmdId:number;name:string;progress:{level:number;experience:number;hp:number;maxHp:number}}}[];steelStep?:number;sinisterStep?:number;sinisterClears?:number;steelReward?:{poke:number;cashCredited:number;items:readonly {nativeId:number;kind:string;quantity:number;destination:string}[]}|null;teamMoney?:number;teamName?:string|null;reunionReward?:{delivered?:boolean;items:readonly {nativeId:number;kind:string;quantity:number;destination?:"bag"|"reserved"}[]}|null;thunderwaveReward?:{poke:number;delivered?:boolean;items:readonly {kind:string;quantity:number;nativeId?:number;destination?:"bag"|"reserved"}[]}|null};
export const CAMPAIGN_SPECIES:Readonly<Record<number,string>>=Object.freeze({1:"Bulbasaur",4:"Charmander",7:"Squirtle",25:"Pikachu",52:"Meowth",54:"Psyduck",66:"Machop",104:"Cubone",133:"Eevee",152:"Chikorita",155:"Cyndaquil",158:"Totodile",252:"Treecko",255:"Torchic",258:"Mudkip",300:"Skitty"});
interface Options {
 language:string;saves:readonly AccountCampaignSave[];onSelect:(save:AccountCampaignSave)=>void;onNew:()=>void;onExit:()=>void;onDelete:(save:AccountCampaignSave)=>void;onSettings?:()=>void;
}
const STYLE=`
[data-account-save-selector]{--save-atlas:url("/ui/mystery-dungeon/dialog/explorers-dialog-atlas.webp?v=b747a538");box-sizing:border-box;width:100%;min-height:100%;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:clamp(12px,2vh,22px);padding:clamp(12px,3vh,30px) 16px;background:linear-gradient(180deg,#15291b25,#182b2580 55%,#13251ce0),url('/ui/mystery-dungeon/title/explorers-background.webp') center/cover;color:#fff0bb;font:600 14px "Lucida Console",Consolas,monospace}
[data-account-save-selector] *{box-sizing:border-box}
[data-account-save-selector] [hidden]{display:none!important}
[data-account-save-selector] .save-logo{flex:none;width:min(430px,72vw);height:clamp(68px,16dvh,150px);object-fit:contain;filter:drop-shadow(0 6px 8px #15291b)}
[data-account-save-selector] .save-panel{flex:none;width:min(900px,100%);min-width:0;padding:clamp(16px,2.5vw,28px);border:4px solid #c19a59;border-radius:0;background:#233e30;box-shadow:0 0 0 2px #33251b,inset 0 0 0 2px #785734,0 10px 30px #101c15a0}
[data-account-save-selector][data-save-art="ready"] .save-panel{border:28px solid transparent;border-image:var(--save-atlas) 32 stretch;padding:10px clamp(8px,1.5vw,18px) 12px;background-clip:padding-box;box-shadow:0 8px 24px #101c15a0}
[data-account-save-selector] .save-header{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;margin:0 0 16px}
[data-account-save-selector] .save-kicker{margin:0;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#e1c68e}
[data-account-save-selector] h1{margin:0;font:800 clamp(21px,3vw,32px)/1.2 "Lucida Console",Consolas,monospace;color:#ffe7ad;text-shadow:2px 2px #172d21}
[data-account-save-selector] .save-description{color:#e1d4b0;margin:0;font-size:12px;line-height:1.5}
[data-account-save-selector] .save-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-height:38dvh;overflow:auto;padding:5px;overscroll-behavior:contain;scrollbar-color:#b89760 #233e30}
[data-account-save-selector] button{font:inherit;cursor:pointer;color:inherit}
[data-account-save-selector] .save-card{position:relative;display:flex;flex-direction:column;gap:8px;text-align:left;padding:12px;min-width:0;border:3px double #aa8b56;border-radius:0;background:#f0dfb6;color:#49331f;box-shadow:0 3px #19271c}
[data-account-save-selector][data-save-art="ready"] .save-card{background-image:var(--save-atlas);background-size:266.666667% 400%;background-position:12.5% 10.416667%;background-origin:padding-box;background-clip:padding-box;background-repeat:no-repeat}
[data-account-save-selector] .save-card[aria-pressed="true"]{border-color:#ffe2a0;box-shadow:0 0 0 2px #b98d4d,0 3px 0 #15291e}
[data-account-save-selector] .save-card[aria-pressed="true"] .save-slot{background:#315640;color:#fff0bb;border-color:#d4ae61}
[data-account-save-selector] .save-slot{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;border:1px solid #ac8b54;background:#d9c197;color:#60472e;font-size:10px;letter-spacing:.03em}
[data-account-save-selector] .save-selected{visibility:hidden}
[data-account-save-selector] .save-card[aria-pressed="true"] .save-selected{visibility:visible}
[data-account-save-selector] .save-members{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
[data-account-save-selector] .save-member{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;min-width:0}
[data-account-save-selector] .save-portrait{position:relative;width:clamp(60px,7vw,86px);aspect-ratio:1;display:grid;place-items:center;border:3px double #c29a52;background:#315640;color:#fff0bb;overflow:hidden}
[data-account-save-selector][data-save-art="ready"] .save-portrait{border:0;background-color:transparent;background-image:var(--save-atlas);background-size:640% 640%;background-position:9.259259% 56.481481%;background-repeat:no-repeat}
[data-account-save-selector] .save-portrait img{width:65%;height:65%;object-fit:contain;image-rendering:pixelated}
[data-account-save-selector] .save-member strong{max-width:100%;overflow-wrap:anywhere;font-size:14px;color:#49331f}
[data-account-save-selector] .save-member small{color:#72563b;font-size:10px}
[data-account-save-selector] .save-role{color:#5b6841;font-size:10px;text-transform:uppercase;letter-spacing:.04em}
[data-account-save-selector] .save-empty{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:20px 12px 24px;border:3px double #a88850;background:#f0dfb6;color:#49331f}
[data-account-save-selector][data-save-art="ready"] .save-empty{background-image:var(--save-atlas);background-size:266.666667% 400%;background-position:12.5% 10.416667%;background-repeat:no-repeat;background-origin:padding-box;background-clip:padding-box}
[data-account-save-selector] .save-empty-emblem{display:grid;place-items:center;width:64px;height:64px;background:#315640;color:#ffe7ad;border:3px double #d4ae61;font:900 32px monospace}
[data-account-save-selector][data-save-art="ready"] .save-empty-emblem{background-color:transparent;background-image:var(--save-atlas);background-size:512px 512px;background-position:-136px -244px;background-repeat:no-repeat;border:0;color:transparent}
[data-account-save-selector] .save-empty h2{margin:0;font:800 clamp(17px,2.5vw,24px)/1.3 "Lucida Console",Consolas,monospace}
[data-account-save-selector] .save-empty p{margin:0;max-width:42ch;color:#735536;line-height:1.5;font-size:12px}
[data-account-save-selector] .save-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin-top:15px}
[data-account-save-selector] .save-action{min-height:43px;padding:10px 22px;border:3px double #d4ae61;border-radius:0;background:#315640;color:#fff0bb;font-weight:700;text-shadow:1px 2px #182e25}
[data-account-save-selector][data-save-art="ready"] .save-action:not(.save-action--quiet):not(.save-action--danger){background-color:transparent;background-image:var(--save-atlas);background-size:266.666667% 1163.636364%;background-position:12.5% 39.316239%;background-repeat:no-repeat;border:0;padding:12px 24px;image-rendering:pixelated}
[data-account-save-selector] .save-action--primary{min-width:190px;font-size:15px}
[data-account-save-selector] .save-action--danger{min-height:34px;padding:6px 10px;background:transparent;border:0;color:#ffc3aa;font-size:11px;text-shadow:none}
[data-account-save-selector] .save-action--quiet{min-height:34px;padding:6px 10px;background:transparent;border:0;color:#e0cba1;font-size:11px;text-shadow:none}
[data-account-save-selector] .save-footer{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;border-top:1px solid #aa8b5577;padding-top:6px}
[data-account-save-selector] .save-status{margin:0;min-height:18px;flex:1;color:#e1d4b0;font-size:11px;line-height:1.5}
[data-account-save-selector] button:focus-visible{outline:2px dashed #fff4b6;outline-offset:3px}
[data-account-save-selector] .save-action:not(:disabled):hover{filter:brightness(1.18)}
[data-account-save-selector] button:disabled{opacity:.55;cursor:default}
[data-account-save-selector][data-save-empty="true"] .save-panel{max-width:660px}
[data-account-save-selector][data-save-empty="true"] .save-actions{margin:0}
@media(max-width:640px){[data-account-save-selector] .save-list{grid-template-columns:1fr;max-height:43dvh}[data-account-save-selector][data-save-art="ready"] .save-panel{border-width:20px}[data-account-save-selector] .save-action--primary{min-width:0}[data-account-save-selector] .save-footer{flex-wrap:wrap}[data-account-save-selector] .save-status{flex-basis:100%;text-align:center}}
@media(max-height:540px){[data-account-save-selector]{gap:8px;padding:10px}[data-account-save-selector] .save-logo{height:64px}[data-account-save-selector] .save-header{margin-bottom:8px}[data-account-save-selector][data-save-art="ready"] .save-panel{border-width:18px}[data-account-save-selector] .save-empty{padding:10px;gap:6px}[data-account-save-selector] .save-empty-emblem{transform:scale(.75);margin:-8px 0}[data-account-save-selector] .save-list{max-height:35dvh}[data-account-save-selector] .save-actions{margin-top:8px}}
`;
export function renderAccountSaveSelector(host:HTMLElement,o:Options):void{
 const doc=host.ownerDocument,es=o.language==="es",pt=o.language==="pt-BR";
 const t=(a:string,b:string,c=b)=>es?a:pt?c:b;
 const make=<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",value?:string):HTMLElementTagNameMap[K]=>{
  const n=doc.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;
 };
 const button=(label:string,cls:string,action:()=>void)=>{
  const n=make("button",cls,label);n.type="button";n.addEventListener("click",action);return n;
 };
 const style=make("style");style.textContent=STYLE;
 const scene=make("section");scene.dataset.accountSaveSelector="true";scene.dataset.saveArt="fallback";scene.dataset.saveEmpty=String(!o.saves.length);
 const logo=make("img","save-logo");logo.src="/ui/mystery-dungeon/title/explorers-logo.webp";logo.alt="Mondria: Explorers of Destiny";logo.addEventListener("error",()=>{logo.hidden=true;},{once:true});
 const panel=make("section","save-panel"),heading=make("h1","",t("Selecciona tu partida","Select your save","Selecione sua partida"));heading.id="explorers-save-title";panel.setAttribute("aria-labelledby",heading.id);
 const header=make("header","save-header");
 header.append(make("p","save-kicker",t("Diario de exploradores","Explorer journal","Diário de exploradores")),heading,make("p","save-description",o.saves.length?t("Elige el equipo que continuará la aventura.","Choose the team that will continue the adventure.","Escolha a equipe que continuará a aventura."):t("Tu próxima aventura comienza aquí.","Your next adventure begins here.","Sua próxima aventura começa aqui.")));
 panel.append(header);
 const list=make("div","save-list");list.setAttribute("role","group");list.setAttribute("aria-label",t("Partidas guardadas","Saved games","Partidas salvas"));
 let chosen=o.saves[0]??null;
 const cards:HTMLButtonElement[]=[];
 const status=make("p","save-status");status.dataset.accountLobbyStatus="true";status.setAttribute("role","status");
 const proceed=button(t("Continuar","Continue","Continuar"),"save-action save-action--primary",()=>{if(chosen)o.onSelect(chosen);});
 const remove=button(t("Eliminar partida","Delete save","Excluir partida"),"save-action save-action--danger",()=>{if(chosen)o.onDelete(chosen);});
 const select=(save:AccountCampaignSave)=>{
  chosen=save;cards.forEach((card,i)=>card.setAttribute("aria-pressed",String(o.saves[i]?.id===save.id)));
  proceed.disabled=false;remove.disabled=false;status.textContent=t("Partida seleccionada","Selected save","Partida selecionada")+" · "+save.heroName+" / "+save.partnerName;
 };
 for(const [index,save] of o.saves.entries()){
  const card=button("","save-card",()=>select(save));card.setAttribute("aria-pressed",String(chosen?.id===save.id));
  card.addEventListener("dblclick",()=>{if(!proceed.disabled)proceed.click();});
  const slot=make("span","save-slot");
  slot.append(make("span","",t("PARTIDA","SAVE","PARTIDA")+" "+String(index+1).padStart(2,"0")),make("span","save-selected",t("SELECCIONADA","SELECTED","SELECIONADA")));
  const members=make("span","save-members");
  for(const member of [{id:save.hero,name:save.heroName,role:t("Protagonista","Hero","Protagonista")},{id:save.partner,name:save.partnerName,role:t("Compañero","Partner","Parceiro")}]){
   const entry=make("span","save-member"),portrait=make("span","save-portrait"),image=make("img");
   image.src="/dungeon/awakening/portrait/"+member.id+".webp";image.alt=CAMPAIGN_SPECIES[member.id]??"Pokémon";
   image.addEventListener("error",()=>{portrait.textContent=(CAMPAIGN_SPECIES[member.id]??member.name).slice(0,1);},{once:true});
   portrait.append(image);entry.append(make("span","save-role",member.role),portrait,make("strong","",member.name),make("small","",CAMPAIGN_SPECIES[member.id]??"Pokémon"));members.append(entry);
  }
  card.append(slot,members);cards.push(card);list.append(card);
 }
 proceed.disabled=!chosen;remove.disabled=!chosen;proceed.hidden=!chosen;remove.hidden=!chosen;
 if(chosen)select(chosen);
 const actions=make("div","save-actions");
 const create=button(t("Nueva partida","New game","Nova partida"),chosen?"save-action":"save-action save-action--primary",o.onNew);
 if(chosen){
  actions.append(proceed,create);panel.append(list,actions);
 }else{
  const empty=make("div","save-empty"),emblem=make("span","save-empty-emblem","+");emblem.setAttribute("aria-hidden","true");
  empty.append(emblem,make("h2","",t("Una nueva aventura","A new adventure","Uma nova aventura")),make("p","",t("Aún no tienes un equipo de rescate. Descubre qué Pokémon eres y encuentra a tu compañero.","You do not have a rescue team yet. Discover which Pokémon you are and meet your partner.","Você ainda não tem uma equipe de resgate. Descubra qual Pokémon você é e encontre seu parceiro.")));
  actions.append(create);empty.append(actions);panel.append(empty);
 }
 const footer=make("footer","save-footer");footer.append(status,remove,button(t("Cerrar sesión","Sign out","Sair"),"save-action save-action--quiet",o.onExit));
 if(o.onSettings)footer.append(button(t("Configuración","Settings","Configurações"),"save-action save-action--quiet",o.onSettings));
 panel.append(footer);scene.append(logo,panel);host.replaceChildren(style,scene);
 const atlas=make("img");
 atlas.onload=()=>{if(scene.isConnected&&atlas.naturalWidth===512&&atlas.naturalHeight===512)scene.dataset.saveArt="ready";};
 atlas.onerror=()=>{if(scene.isConnected)scene.dataset.saveArt="fallback";};
 atlas.src="/ui/mystery-dungeon/dialog/explorers-dialog-atlas.webp?v=b747a538";
 (chosen?cards[0]:create)?.focus({preventScroll:true});
}

/** Native modal makes the rest of the selector inert, traps focus and lets
 * Escape cancel. Only the explicit destructive button invokes onConfirm. */
export function showAccountDeleteConfirmation(host:HTMLElement,save:AccountCampaignSave,language:string,onConfirm:()=>boolean,onCancel:()=>void):void{
 const doc=host.ownerDocument,scene=host.querySelector<HTMLElement>("[data-account-save-selector]");
 if(!scene){onCancel();return;}
 const t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 ensureExplorersDialogStyle(doc);
 const dialog=doc.createElement("dialog");dialog.className="explorers-rpg-window";
 const title=doc.createElement("h2");title.className="rpg-title";title.id="explorers-delete-title";title.textContent=t("¿Eliminar esta partida?","Delete this save?","Excluir esta partida?");
 dialog.setAttribute("aria-labelledby",title.id);
 const team=doc.createElement("p");team.className="rpg-team";team.textContent=save.heroName+" / "+save.partnerName;
 const warning=doc.createElement("p");warning.className="rpg-text";warning.id="explorers-delete-warning";warning.textContent=t("Se perderán permanentemente el equipo, la historia y el progreso de esta partida. Esta acción no se puede deshacer.","This team's story and progress will be permanently lost. This action cannot be undone.","A equipe, a história e o progresso desta partida serão perdidos permanentemente. Esta ação não pode ser desfeita.");
 dialog.setAttribute("aria-describedby",warning.id);
 const actions=doc.createElement("div");actions.className="rpg-choices";
 const cancel=doc.createElement("button");cancel.type="button";cancel.className="rpg-choice";cancel.textContent=t("Cancelar","Cancel","Cancelar");cancel.autofocus=true;
 const confirm=doc.createElement("button");confirm.type="button";confirm.className="rpg-choice rpg-danger";confirm.textContent=t("Sí, eliminar definitivamente","Yes, permanently delete","Sim, excluir definitivamente");
 let finished=false,release=()=>{};
 const close=()=>{release();if(dialog.open)dialog.close();dialog.remove();};
 const abort=()=>{if(finished)return;finished=true;close();onCancel();};
 cancel.onclick=abort;
 dialog.addEventListener("cancel",event=>{event.preventDefault();abort();});
 dialog.addEventListener("close",()=>{if(!finished)abort();});
 confirm.onclick=()=>{if(finished)return;finished=true;confirm.disabled=true;cancel.disabled=true;close();onConfirm();};
 actions.append(cancel,confirm);dialog.append(title,team,warning,actions);scene.append(dialog);
 try{dialog.showModal();cancel.focus();release=bindExplorersChoices(dialog,[cancel,confirm],abort);}catch{abort();}
}
