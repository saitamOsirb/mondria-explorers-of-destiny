import { gameVersion } from "../../../src/shared/browser/game-versions.js";
import { openModeNews } from "../../../src/shared/browser/mode-news.js";
/** Account-only lobby adapter over the original expedition skin and native destination art.
 * The lobby uses the campaign socket. */
import { DUNGEON_LOBBY_STYLE } from "./lobby-style.js";
import type { DungeonView } from "../expedition/dungeon-session-protocol.js";
import { type AccountCampaignSave, CAMPAIGN_SPECIES } from "./account-save-selector.js";
export function campaignLobbyAction(status:DungeonView["status"]):"resume"|"retry"|"complete"{
 return status==="active"?"resume":status==="cleared"?"complete":"retry";
}
interface Options {
 language:string;selected:AccountCampaignSave;view:DungeonView;
 onExit:()=>void;onBack:()=>void;onPlay:()=>void;onPlanReserve?:(id:string)=>void;onReleaseReserve?:(id:string)=>void;onRefuge?:()=>void;onSettings?:()=>void;
 campaignReplay?:boolean;revisitStages?:readonly ("tiny-woods"|"thunderwave-cave"|"mt-steel")[];onRevisit?:(stage:"tiny-woods"|"thunderwave-cave"|"mt-steel")=>void;onLeaveRevisit?:()=>void;
}
// Original skin expects these base flex primitives from DungeonHub's stylesheet.
// Scoped to the adapter, so the awakening and expedition iframe are untouched.
const BASE=`
[data-account-lobby]{position:relative;width:100%;height:100%;min-height:0;display:flex;overflow:hidden;font:600 14px system-ui;color:#fff5d8}
[data-account-lobby] *{box-sizing:border-box}
[data-account-lobby] .mondria-dungeon__shell{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden}
[data-account-lobby] .mondria-dungeon__header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
[data-account-lobby] .mondria-dungeon__brand{display:flex;align-items:center;min-width:0}
[data-account-lobby] .mondria-dungeon__body--lobby{flex:1;min-height:0}
[data-account-lobby] .mondria-dungeon__play{display:flex;flex-direction:column}
[data-account-lobby] button{cursor:pointer;font-family:inherit}
[data-account-lobby] .account-team{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;grid-column:1/-1;min-width:0;width:100%;flex-shrink:0}
[data-account-lobby] .account-team .mondria-dungeon__companion{margin:0;min-height:96px}
[data-account-lobby] .account-team .mondria-dungeon__companion-art{image-rendering:pixelated;object-fit:contain;border:2px solid #cba95f;border-radius:8px;background:#173448;width:72px;height:72px;flex:0 0 72px}
[data-account-lobby] .account-team small{color:#e5ddff;overflow-wrap:anywhere}
[data-account-lobby] .account-mechanics-profile{margin:0;padding:8px 10px;border-radius:6px;border:1px solid #789487;background:#173e42;color:#d1e6dc;font-size:12px;line-height:1.4}
[data-account-lobby] .account-mechanics-profile[data-mechanics-profile="legacy"]{border-color:#cba66a;background:#40301d;color:#ffe4ad}
[data-account-lobby] .account-team .account-reward{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;min-width:0;width:100%;max-width:100%;box-sizing:border-box;margin:0;padding:8px 10px;color:#392716;background:#f6e4b6;border:1px solid #b28b51;border-radius:6px;font-size:13px;font-weight:700;line-height:1.35;text-shadow:none;white-space:normal;overflow-wrap:anywhere;word-break:normal}
[data-account-lobby] .account-reward-title{display:block;min-width:0;font-weight:800}
[data-account-lobby] .account-reward-items{display:flex;flex-wrap:wrap;gap:4px 10px;min-width:0}
[data-account-lobby] .account-reward-items span{max-width:100%;min-width:0;overflow-wrap:anywhere;font-size:12px;font-weight:650}
[data-account-lobby] .account-lobby-status{padding:12px 15px;border:1px solid #cba66a;border-radius:9px;background:#102f3c;color:#fff0c3;margin:0}
[data-account-lobby] .account-revisit-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(156px,1fr));gap:9px;margin-top:12px}
[data-account-lobby] .account-stage-card{display:flex;align-items:center;gap:9px;padding:7px;border:1px solid #789487;border-radius:8px;background:#102f38;color:#fff5d8;text-align:left;min-width:0;min-height:58px}
[data-account-lobby] .account-stage-card img{width:58px;height:44px;flex:0 0 58px;object-fit:contain;image-rendering:pixelated;background:#102f29;border-radius:4px}
[data-account-lobby] .account-stage-card span{display:grid;gap:3px;min-width:0}
[data-account-lobby] .account-stage-card strong{font-size:12px;line-height:1.2}
[data-account-lobby] .account-stage-card small{font-size:10px;color:#b2d7cd}
[data-account-lobby] .account-stage-card[aria-pressed="true"]{border-color:#f1d28b;background:#264d4c;box-shadow:inset 0 0 0 1px #f1d28b}
[data-account-lobby] .account-stage-card:focus-visible{outline:2px solid #ffe3a4;outline-offset:2px}
[data-account-lobby] .account-stage-card:hover:not(:disabled){background:#254c52}
[data-account-lobby] .account-stage-heading{font-size:13px;margin:12px 0 0;color:#f5dc9a}
@media(max-width:540px){[data-account-lobby] .account-revisit-list{grid-template-columns:repeat(2,minmax(0,1fr))}[data-account-lobby] .account-stage-card{flex-direction:column;align-items:stretch}[data-account-lobby] .account-stage-card img{width:100%;height:40px;flex:auto}}
[data-account-lobby] .account-roster-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;grid-column:1/-1;min-width:0;width:100%;flex-shrink:0}
[data-account-lobby] .account-roster-actions button{min-height:42px}
[data-account-lobby] .mondria-dungeon__feature-illustration{width:100%;display:block;object-fit:contain;object-position:center;image-rendering:pixelated;background:#102f29}
[data-account-lobby] img[data-stage-art-missing]{visibility:hidden}
[data-account-lobby] .account-stage-art-warning{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;color:#fff0c3;pointer-events:none}
@media(max-width:1020px){[data-account-lobby] .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{display:flex;flex-direction:column}}
@media(max-width:760px){[data-account-lobby] .mondria-dungeon__header-actions{gap:5px}}
`;
export function renderAccountLobby(host:HTMLElement,o:Options):void{
 const doc=host.ownerDocument,es=o.language==="es",pt=o.language==="pt-BR";
 const t=(a:string,b:string,c:string)=>es?a:pt?c:b;
 const make=<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",value?:string):HTMLElementTagNameMap[K]=>{
  const n=doc.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=value;return n;
 };
 const button=(text:string,cls:string,action:()=>void)=>{
  const n=make("button",cls,text);n.type="button";n.addEventListener("click",action);return n;
 };
 const portrait=(id:number,cls="")=>{
  const img=make("img",cls);img.src="/dungeon/awakening/portrait/"+id+".webp";img.alt=CAMPAIGN_SPECIES[id]??"Pokémon";img.addEventListener("error",()=>{img.hidden=true;},{once:true});return img;
 };
 const style=make("style");style.textContent=DUNGEON_LOBBY_STYLE+"\n"+BASE;
 // The original class selectors provide the skin while the adapter is mounted.
 // Removing this view removes its stylesheet as well.
 const scene=make("section","mondria-dungeon");scene.dataset.accountLobby="true";
 const shell=make("section","mondria-dungeon__shell");
 const header=make("header","mondria-dungeon__header"),brand=make("div","mondria-dungeon__brand"),emblem=make("img");
 emblem.src="/ui/menu/mystery_dungeon_icon.svg";emblem.alt="";
 const headings=make("div");headings.append(make("h1","","Explorers of Destiny"),make("div","mondria-dungeon__sub",t("Expediciones de Mondria","Mondria Expeditions","Expedições de Mondria")+" · v"+gameVersion("explorers")));brand.append(emblem,headings);
 const actions=make("div","mondria-dungeon__header-actions");
 if(o.onSettings)actions.append(button(t("Configuración","Settings","Configurações"),"mondria-dungeon__fullscreen",o.onSettings));
 actions.append(button(t("Novedades","News","Novidades"),"mondria-dungeon__fullscreen",()=>openModeNews(host,"explorers",es?"es":pt?"pt-BR":"en")));
 actions.append(button(t("Volver a partidas","Back to saves","Voltar às partidas"),"mondria-dungeon__fullscreen",o.onBack));
 actions.append(button(t("Pantalla completa","Fullscreen","Tela cheia"),"mondria-dungeon__fullscreen",()=>{if(doc.fullscreenElement)void doc.exitFullscreen?.().catch(()=>{});else void host.requestFullscreen?.().catch(()=>{});}),button(t("Cerrar sesión","Sign out","Sair"),"mondria-dungeon__close",o.onExit));
 header.append(brand,actions);
 const body=make("div","mondria-dungeon__body--lobby"),layout=make("div","mondria-dungeon__layout--lobby"),play=make("section","mondria-dungeon__play"),roster=make("aside","mondria-dungeon__roster");
 const board=make("section","mondria-dungeon__stage-select"),heading=make("div","mondria-dungeon__board-heading"),titles=make("div","mondria-dungeon__board-titles");
 titles.append(make("span","mondria-dungeon__board-eyebrow",t("TABLÓN DE RESCATES","RESCUE BOARD","QUADRO DE RESGATES")),make("h2","",t("Tu próxima aventura","Your next adventure","Sua próxima aventura")),make("p","",t("Continúa la historia de tu equipo de rescate.","Continue your rescue team's story.","Continue a história da sua equipe.")));heading.append(titles);board.append(heading);
 type Stage="tiny-woods"|"thunderwave-cave"|"mt-steel";
 const v=o.view,completed=v.status==="cleared",mainStage:Stage=v.dungeonId==="mt-steel"||v.dungeonId==="thunderwave-cave"&&completed&&!o.campaignReplay?"mt-steel":v.dungeonId==="thunderwave-cave"||completed&&!o.campaignReplay?"thunderwave-cave":"tiny-woods";
 const stageName=(stage:Stage)=>stage==="mt-steel"?t("Monte Acero","Mt. Steel","Monte Aço"):stage==="thunderwave-cave"?t("Cueva Onda Trueno","Thunderwave Cave","Caverna Onda Trovoada"):t("Bosque Menudo","Tiny Woods","Floresta Pequena");
 // Reuse the original entrance scenes from the local Awakening pipeline.
 // Main feature and thumbnail share one small lossless entrance WebP; never show a terrain atlas.
 const stageArt:Record<Stage,string>={
  "tiny-woods":"/dungeon/awakening/awakening-wide.webp",
  "thunderwave-cave":"/dungeon/awakening/story-maps/thunderwave-entry.webp",
  "mt-steel":"/dungeon/awakening/story-maps/mt-steel-entry.webp"
 };
 function setStageArt(img:HTMLImageElement,stage:Stage,thumbnail=false):void{
  img.alt=thumbnail?"":stageName(stage);
  img.decoding="async";
  img.loading=thumbnail?"lazy":"eager";
  img.addEventListener("error",()=>{img.dataset.stageArtMissing="true";if(!thumbnail&&stage==="mt-steel"){const warning=make("span","account-stage-art-warning",t("Falta instalar la entrada original de Monte Acero.","Install the original Mt. Steel entrance.","Instale a entrada original do Monte Aço."));img.parentElement?.append(warning);}},{once:true});
  img.src=stageArt[stage];
 }
 const workbench=make("div","mondria-dungeon__stage-workbench");board.append(workbench);
 let chosen:"tiny-woods"|"thunderwave-cave"|"mt-steel"|"story"="story";
 const cards=new Map<Stage|"story",HTMLButtonElement>();
 function renderFeature(){
  const optional=chosen!=="story"||o.campaignReplay===true;
  const stage=chosen==="story"?mainStage:chosen,cave=stage==="thunderwave-cave",steel=stage==="mt-steel";
  const feature=make("section","mondria-dungeon__feature"),art=make("div","mondria-dungeon__feature-scene"),landscape=make("div","mondria-dungeon__feature-landscape"),image=make("img","mondria-dungeon__feature-illustration");
  setStageArt(image,stage);
  landscape.append(image,make("span","mondria-dungeon__feature-landscape-caption",optional?t("Zona desbloqueada","Unlocked area","Área desbloqueada"):t("Misión de historia","Story mission","Missão da história")));art.append(landscape);
  const content=make("div","mondria-dungeon__feature-content");
  content.append(make("span","mondria-dungeon__feature-eyebrow",optional?t("EXPLORACIÓN LIBRE","FREE EXPLORATION","EXPLORAÇÃO LIVRE"):t("CAMPAÑA PRINCIPAL","MAIN CAMPAIGN","CAMPANHA PRINCIPAL")),make("h3","",stageName(stage)),make("p","mondria-dungeon__feature-objective",optional?t("Explora la mazmorra, recoge objetos y encuentra el portal de salida.","Explore, collect items and find the exit portal.","Explore, recolha itens e encontre o portal de saída."):steel?t("Rescata a Diglett y derrota a Skarmory.","Rescue Diglett and defeat Skarmory.","Resgate Diglett e derrote Skarmory."):cave?t("Rescata a los dos Magnemite atrapados.","Rescue the two trapped Magnemite.","Resgate os dois Magnemite presos."):t("Encuentra y rescata a Caterpie.","Find and rescue Caterpie.","Encontre e resgate Caterpie.")));
  const badges=make("div","mondria-dungeon__feature-badges");badges.append(make("span","",steel?"9F":cave?"5F + B6F":"3F + B4F"),make("span","",optional?t("Exploración libre","Free exploration","Exploração livre"):t("Misión de rescate","Rescue mission","Missão de resgate")));content.append(badges);
  const status=make("p","account-lobby-status");status.dataset.accountLobbyStatus="true";status.setAttribute("role","status");
  // The next story is distinct from replaying Mt. Steel. Do not advertise
  // an unimplemented dungeon as playable.
  if(chosen==="story"&&!o.campaignReplay&&v.dungeonId==="mt-steel"&&completed&&o.selected.steelStep===7){
   const unlocked=o.selected.sinisterStep===6;
   const count=o.selected.sinisterClears??0;
   content.replaceChildren(
    make("span","mondria-dungeon__feature-eyebrow",t("CAMPAÑA PRINCIPAL","MAIN CAMPAIGN","CAMPANHA PRINCIPAL")),
    make("h3","",unlocked?t("Bosque Siniestro","Sinister Woods","Floresta Sinistra"):t("Días de rescate","Rescue days","Dias de resgate")),
    make("p","mondria-dungeon__feature-objective",unlocked?t("Caterpie solicita rescatar a Metapod. La historia ya desbloqueó el destino.","Caterpie requests Metapod's rescue. The story has unlocked the destination.","Caterpie pede o resgate de Metapod. A história desbloqueou o destino."):t("Completa expediciones en destinos desbloqueados para avanzar al siguiente día.","Complete expeditions in unlocked destinations to advance to the next day.","Conclua expedições em destinos desbloqueados para avançar ao próximo dia.")),
    status);
   status.textContent=unlocked?t("Mazmorra todavía no integrada","Dungeon not yet integrated","Masmorra ainda não integrada"):t("Expediciones completadas","Completed expeditions","Expedições concluídas")+" · "+count+"/3";
   // Avoid representing the previous mission art as the new destination.
   art.replaceChildren();art.style.cssText="min-height:250px;display:grid;place-items:center;padding:24px";
   art.append(make("span","mondria-dungeon__feature-eyebrow",unlocked?t("Próximo destino","Next destination","Próximo destino"):t("Tablón de rescates","Rescue board","Quadro de resgates")));
   feature.append(art,content);workbench.replaceChildren(feature);
   for(const [key,card] of cards)card.setAttribute("aria-pressed",String(key===chosen));
   return;
  }
  const action=campaignLobbyAction(v.status);
  if(chosen!=="story"){
   const target=chosen;
   status.textContent=t("Rescate completado · disponible para explorar","Rescue completed · available to explore","Resgate concluído · disponível para explorar");
   content.append(status,button(t("Iniciar exploración","Start exploration","Iniciar exploração"),"mondria-dungeon__start",()=>o.onRevisit?.(target)));
  }else{
   status.textContent=action==="complete"&&stage!==v.dungeonId&&!o.campaignReplay?t("Nuevo rescate disponible","New rescue available","Novo resgate disponível"):action==="resume"?t("Expedición guardada","Saved expedition","Expedição salva")+" · B"+v.floorNumber+"F · "+t("Turno","Turn","Turno")+" "+v.turn:action==="complete"?(v.dungeonId==="mt-steel"?t("¡Diglett rescatado!","Diglett rescued!","Diglett resgatado!"):v.dungeonId==="thunderwave-cave"?t("¡Magnemite rescatados!","Magnemite rescued!","Magnemite resgatados!"):t("¡Caterpie rescatado!","Caterpie rescued!","Caterpie resgatado!")):v.status==="fainted"?t("Tu equipo se ha debilitado. Puedes volver a intentarlo.","Your team fainted. You can try again.","Sua equipe desmaiou. Tente novamente."):t("Expedición abandonada.","Expedition abandoned.","Expedição abandonada.");
   content.append(status);
   if(action!=="complete")content.append(button(action==="resume"?t("Continuar expedición","Continue expedition","Continuar expedição"):t("Reintentar rescate","Retry rescue","Tentar resgate novamente"),"mondria-dungeon__start",o.onPlay));
   else if(v.dungeonId==="tiny-woods"||v.dungeonId==="thunderwave-cave")content.append(button(t("Iniciar rescate","Start rescue","Iniciar resgate"),"mondria-dungeon__start",o.onPlay));
   else content.append(make("p","mondria-dungeon__feature-footnote",t("Diglett está a salvo. Explora los destinos desbloqueados; el siguiente rescate aún no está integrado.","Diglett is safe. Explore unlocked destinations; the next rescue is not yet integrated.","Diglett está a salvo. Explore os destinos desbloqueados; o próximo resgate ainda não está integrado.")));
   if(o.campaignReplay){
    content.append(make("p","mondria-dungeon__feature-footnote",t("Tu misión principal está guardada.","Your main mission is saved.","Sua missão principal está salva.")));
    if(o.onLeaveRevisit)content.append(button(t("Salir de exploración y volver a campaña","Leave exploration and return to story","Sair da exploração e voltar à campanha"),"mondria-dungeon__rescue-secondary",o.onLeaveRevisit));
   }
  }
  feature.append(art,content);workbench.replaceChildren(feature);
  for(const [key,card] of cards)card.setAttribute("aria-pressed",String(key===chosen));
 }
 if(!o.campaignReplay&&o.revisitStages?.length&&o.onRevisit){
  const label=make("h3","account-stage-heading",t("Destinos desbloqueados","Unlocked destinations","Destinos desbloqueados")),sections=make("section","account-revisit-list");sections.dataset.accountRevisitList="true";
  const addCard=(key:"tiny-woods"|"thunderwave-cave"|"mt-steel"|"story",stage:Stage,title:string,subtitle:string)=>{
   const card=button("","account-stage-card",()=>{chosen=key;renderFeature();});
   card.dataset.revisitStage=key;const preview=make("img");setStageArt(preview,stage,true);
   const copy=make("span");copy.append(make("strong","",title),make("small","",subtitle));card.append(preview,copy);cards.set(key,card);sections.append(card);
  };
  addCard("story",mainStage,t("Historia principal","Main story","História principal"),t("Continuar campaña","Continue campaign","Continuar campanha"));
  for(const stage of o.revisitStages)addCard(stage,stage,stageName(stage),t("Exploración libre","Free exploration","Exploração livre"));
  board.append(label,sections);
 }
 renderFeature();play.append(board);
 roster.append(make("h2","mondria-dungeon__roster-kicker",t("Equipo de rescate","Rescue team","Equipe de resgate")));
 {
  const team=make("div","account-team");
  for(const member of [{id:o.selected.hero,name:o.selected.heroName,role:t("PROTAGONISTA","HERO","PROTAGONISTA")},{id:o.selected.partner,name:o.selected.partnerName,role:t("COMPAÑERO","PARTNER","PARCEIRO")}]){
   const card=make("div","mondria-dungeon__companion"),info=make("div","mondria-dungeon__companion-info");info.append(make("span","",member.role),make("strong","",member.name),make("small","",CAMPAIGN_SPECIES[member.id]??String(member.id)));card.append(portrait(member.id,"mondria-dungeon__companion-art"),info);team.append(card);
  }
  // The server projects species thresholds only for the original progression
  // profile. Do not imply that loading catalogs migrated an existing save.
  const originalProgress=v.hero.expLevelStart!==undefined;
  const profile=make("p","account-mechanics-profile",v.originalMovesEnabled?
   t("Progresión y movimientos GBA activos · IA en piloto","GBA progression and moves active · AI pilot","Progressão e movimentos GBA ativos · IA piloto"):originalProgress?
   t("Progresión GBA activa · combate aún en migración","GBA progression active · combat still migrating","Progressão GBA ativa · combate em migração"):
   t("Partida con reglas anteriores · progresión GBA y combate del compañero no activados","Legacy save · GBA progression and partner combat are not active","Partida legada · progressão GBA e combate do parceiro não ativos"));
  profile.dataset.mechanicsProfile=v.originalMovesEnabled?"gba-combat":originalProgress?"gba-progression":"legacy";
  team.append(profile);
  if(v.recruitment){
   const text=v.recruitment.enabled?t("Reclutamiento activo · especies con recursos PMD instalados.","Recruitment active · species with installed PMD assets.","Recrutamento ativo · espécies com recursos PMD instalados.") : v.recruitment.reason==="dungeon-disabled"?
    t("Reclutamiento no permitido en esta mazmorra.","Recruitment is unavailable in this dungeon.","Recrutamento indisponível nesta masmorra."):
    v.recruitment.reason==="actor-support-pending"?
    t("Reclutamiento narrativo desbloqueado · compañeros adicionales aún en desarrollo.","Story recruitment unlocked · additional allies not yet supported.","Recrutamento narrativo desbloqueado · aliados adicionais em desenvolvimento."):
    t("Reclutamiento bloqueado por la historia.","Recruitment locked by story progression.","Recrutamento bloqueado pela história.");
   const status=make("small","account-recruitment-status",text);
   team.append(status);
  }
  if(o.selected.thunderwaveReward){
   const reward=o.selected.thunderwaveReward,summary=make("div","account-reward"),items=make("div","account-reward-items");
   summary.append(make("strong","account-reward-title",t("Recompensa de Magnemite registrada:","Magnemite reward recorded:","Recompensa de Magnemite registrada:")));
   items.append(make("span","",reward.poke+" Poké"));
   for(const item of reward.items){
    const name=item.kind==="reviver-seed"?t("Semilla Revivir","Reviver Seed","Semente Reviver"):
      item.kind==="rawst-berry"?t("Baya Safre","Rawst Berry","Fruta Rawst"):
      t("Objeto","Item","Item")+" ("+item.kind+")";
    items.append(make("span","",name+" ×"+item.quantity));
   }
   summary.append(items);team.append(summary);
  }
  if(o.selected.steelReward){const reward=o.selected.steelReward,summary=make("div","account-reward"),items=make("div","account-reward-items");summary.append(make("strong","account-reward-title",t("Recompensa de Diglett","Diglett reward","Recompensa de Diglett")));items.append(make("span","",reward.cashCredited+" Poké"));for(const item of reward.items){const name=item.nativeId===20?t("Pañuelo Pecha","Pecha Scarf","Lenço Pecha"):item.nativeId===73?"Ginseng":item.kind;items.append(make("span","",name+" ×"+item.quantity+" · "+t("pendiente de implementación","pending item support","suporte pendente")));}summary.append(items);team.append(summary);}
  if(o.selected.reserves?.length){
   const reserve=make("div","account-reward"),items=make("div","account-reward-items"),plan=o.selected.departure;
   reserve.append(make("strong","account-reward-title",t("Integrantes en áreas de amigos","Friend Area residents","Membros em áreas de amizade")));
   for(const row of o.selected.reserves){
    const m=row.member,candidate=plan?.candidates.find(c=>c.id===m.id),chosen=plan?.selectedId===m.id;
    const item=make("div","");item.append(make("span","",m.name+" · "+t("Nv. ","Lv. ","Nv. ")+m.progress.level+" · "+(chosen?t("Preparado","Prepared","Preparado"):t("Reserva","Reserve","Reserva"))));
    if(candidate&&plan&&!o.campaignReplay&&v.status==="cleared"&&o.onPlanReserve){
     const control=button(chosen?t("Dejar en reserva","Stand by","Deixar em reserva"):t("Preparar salida","Prepare departure","Preparar saída"),"mondria-dungeon__rescue-secondary",()=>o.onPlanReserve?.(chosen?"":m.id));
     control.disabled=!chosen&&!candidate.eligible;control.setAttribute("aria-pressed",String(chosen));item.append(control);
    }
    if(plan&&!o.campaignReplay&&v.status==="cleared"&&o.onReleaseReserve){
     const farewell=button(t("Despedir","Say farewell","Despedir"),"mondria-dungeon__rescue-secondary",()=>{
      if(item.querySelector("[data-farewell-confirm]"))return;
      farewell.disabled=true;
      const prompt=make("div","");prompt.dataset.farewellConfirm="true";
      const message=make("span","",t("¿Despedir definitivamente a ","Permanently say farewell to ","Despedir definitivamente de ")+m.name+"?");
      prompt.append(message);
      const cancel=button(t("No","No","Não"),"mondria-dungeon__rescue-secondary",()=>{prompt.remove();farewell.disabled=false;farewell.focus();});
      let second=m.id==="story-magnemite";
      const yes=button(t("Sí","Yes","Sim"),"mondria-dungeon__rescue-secondary",()=>{
       if(second){second=false;message.textContent=t("¿Seguro? No podrás recuperar a este integrante.","Are you sure? You cannot recover this member.","Tem certeza? Não poderá recuperar este membro.");cancel.focus();return;}
       o.onReleaseReserve?.(m.id);
      });
      prompt.append(cancel,yes);item.append(prompt);cancel.focus();
     });
     item.append(farewell);
    }
    items.append(item);
   }
   reserve.append(items);
   if(plan){
    reserve.append(make("small","",t("Formación prevista: ","Planned formation: ","Formação prevista: ")+plan.members+"/"+plan.maxMembers+" · "+t("Tamaño corporal: ","Body size: ","Tamanho corporal: ")+plan.bodySize+"/"+plan.maxBodySize));
    const status=make("p","account-team-plan-status",plan.combatReady?(plan.selectedId?t("El integrante seleccionado participará en la siguiente exploración.","The selected member will join the next expedition.","O membro selecionado participará da próxima exploração."):t("La pareja original puede salir.","The original pair can depart.","A dupla original pode sair.")):t("Selección guardada. El tercer integrante todavía no combate; las expediciones actuales mantienen la pareja original.","Selection saved. The third member cannot fight yet; current expeditions retain the original pair.","Seleção salva. O terceiro membro ainda não combate; as expedições atuais mantêm a dupla original."));
    status.setAttribute("role","status");reserve.append(status);
   }
   team.append(reserve);
  }
  roster.append(team);
 }
 const rosterActions=make("div","account-roster-actions");
 rosterActions.append(button(t("Cambiar partida","Change save","Trocar partida"),"mondria-dungeon__rescue-secondary",o.onBack));
 if(o.onRefuge)rosterActions.append(button(t("Volver al refugio","Return to base","Voltar à base"),"mondria-dungeon__rescue-secondary",o.onRefuge));
 roster.append(rosterActions);layout.append(play,roster);body.append(layout);shell.append(header,body);scene.append(shell);host.replaceChildren(style,scene);
}
