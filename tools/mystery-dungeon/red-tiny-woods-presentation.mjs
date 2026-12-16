// Presentation-only exploration memory. Never retain unseen actors, items or
// undisclosed cells. Clear memory on floor/run change, not on ordinary turns.
export function rememberTerrain(previous,view){
 const {rows,width,height}=view.floor;
 const compatible=previous?.runId===view.runId&&previous.floorNumber===view.floorNumber&&previous.width===width&&previous.height===height;
 return {runId:view.runId,floorNumber:view.floorNumber,width,height,rows:rows.map((row,y)=>[...row].map((cell,x)=>cell==="?"&&compatible?previous.rows[y]?.[x]??"?":cell).join(""))};
}
export function smoothCamera(hero,width,height,columns=10,rows=7){
 const w=Math.min(columns,width),h=Math.min(rows,height);
 return {x:Math.max(0,Math.min(width-w,hero.x-Math.floor(w/2))),y:Math.max(0,Math.min(height-h,hero.y-Math.floor(h/2))),width:w,height:h};
}
// A fixed logical viewport prevents small floors from magnifying native art.
// Zoom changes the visible world window only, never the authoritative projection.
export const DUNGEON_ZOOM_LEVELS=Object.freeze([50,65,80,100]);
export const DEFAULT_DUNGEON_ZOOM=80;
export function normalizeDungeonZoom(value){
 const zoom=typeof value==="number"?value:typeof value==="string"?Number(value):NaN;
 return DUNGEON_ZOOM_LEVELS.includes(zoom)?zoom:DEFAULT_DUNGEON_ZOOM;
}
export function nextDungeonZoom(value){
 const index=DUNGEON_ZOOM_LEVELS.indexOf(normalizeDungeonZoom(value));
 return DUNGEON_ZOOM_LEVELS[(index+1)%DUNGEON_ZOOM_LEVELS.length];
}
export function zoomedDungeonCamera(hero,width,height,zoom=DEFAULT_DUNGEON_ZOOM){
 const ratio=normalizeDungeonZoom(zoom)/100;
 const w=Math.ceil(10/ratio),h=Math.ceil(7/ratio);
 const origin=(position,floorSize,span)=>floorSize<span
  ? (floorSize-span)/2
  : Math.max(0,Math.min(floorSize-span,position-Math.floor(span/2)));
 return {x:origin(hero.x,width,w),y:origin(hero.y,height,h),width:w,height:h};
}
// Screen-space scale: larger displays reveal more tiles, not larger sprites.
export function fullscreenDungeonCamera(hero,width,height,zoom,viewportWidth,viewportHeight){
 const vw=Math.max(1,Math.floor(Number.isFinite(viewportWidth)?viewportWidth:1));
 const vh=Math.max(1,Math.floor(Number.isFinite(viewportHeight)?viewportHeight:1));
 const baseline=Math.min(5,Math.max(2,Math.min(vw,vh)/168));
 const scale=baseline*normalizeDungeonZoom(zoom)/100;
 const pixelWidth=Math.ceil(vw/scale),pixelHeight=Math.ceil(vh/scale);
 const w=pixelWidth/24,h=pixelHeight/24;
 const origin=(position,floorSize,span)=>floorSize<span
  ?(floorSize-span)/2
  :Math.max(0,Math.min(floorSize-span,position-span/2+.5));
 return {x:origin(hero.x,width,w),y:origin(hero.y,height,h),width:w,height:h,pixelWidth,pixelHeight};
}
// Decorative, opaque forest canopy/rock in the unrevealed background.
// The pattern is periodic and depends only on visual coordinates, never on
// the real floor layout, seed, objects, or actors. Cache its pixels once.
export const FOREST_BACKDROP_SIZE=192;
export const FOREST_BACKDROP_TILE=24;
export const FOREST_BACKDROP_COLOR="#304130";
const BACKDROP_PALETTE=Object.freeze([
 [33,45,34],[39,52,37],[45,59,40],[51,66,44],[58,73,48],[65,79,52]
]);
function backdropNoise(x,y,period,salt){
 const ix=((x%period)+period)%period,iy=((y%period)+period)%period;
 let h=Math.imul(ix+salt,374761393)^Math.imul(iy+salt*3,668265263);
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function backdropField(x,y,step,salt){
 const gx=Math.floor(x/step),gy=Math.floor(y/step),period=FOREST_BACKDROP_SIZE/step;
 const ease=t=>t*t*(3-2*t),u=ease((x-gx*step)/step),v=ease((y-gy*step)/step);
 const a=backdropNoise(gx,gy,period,salt),b=backdropNoise(gx+1,gy,period,salt);
 const c=backdropNoise(gx,gy+1,period,salt),d=backdropNoise(gx+1,gy+1,period,salt);
 return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}
export function forestBackdropPixels(){
 const size=FOREST_BACKDROP_SIZE,rgba=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  // Clustered native pixels, muted foliage highlights and soft rock shadows.
  const coarse=backdropField(x,y,24,13),medium=backdropField(x,y,8,37),fine=backdropField(x,y,3,61);
  const value=coarse*.45+medium*.4+fine*.15;
  const i=Math.max(0,Math.min(BACKDROP_PALETTE.length-1,Math.floor(value*BACKDROP_PALETTE.length)));
  const offset=(y*size+x)*4;rgba.set(BACKDROP_PALETTE[i],offset);rgba[offset+3]=255;
 }
 return rgba;
}
export function forestBackdropSource(x,y){
 const count=FOREST_BACKDROP_SIZE/FOREST_BACKDROP_TILE;
 const wrap=n=>((n%count)+count)%count*FOREST_BACKDROP_TILE;
 return {sx:wrap(x),sy:wrap(y),sw:FOREST_BACKDROP_TILE,sh:FOREST_BACKDROP_TILE};
}
export function actorKey(a){return (a.kind==="enemy"||a.kind==="reserve")?a.kind+":"+a.entityId:a.kind;}
export function stepInput(held){
 let x=0,y=0;
 for(const [dx,dy] of held.values()){x+=dx;y+=dy;}
 return [Math.sign(x),Math.sign(y)];
}

// PMD source pixels are world pixels (24px terrain tiles). A sheet's padded
// frame size is not the creature's apparent size. Never fit per motion/frame.
export const ACTOR_PIXEL_SCALE=1;
export function shadowAnchors(rgba,sheetWidth,sheetHeight,frameWidth,frameHeight){
 if(!Number.isInteger(frameWidth)||!Number.isInteger(frameHeight)||frameWidth<=0||frameHeight<=0||sheetWidth%frameWidth||sheetHeight%frameHeight||rgba.length!==sheetWidth*sheetHeight*4)return [];
 const columns=sheetWidth/frameWidth,rows=sheetHeight/frameHeight,anchors=[];
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  let sx=0,sy=0,count=0;
  for(let y=0;y<frameHeight;y++)for(let x=0;x<frameWidth;x++){
   const i=((row*frameHeight+y)*sheetWidth+col*frameWidth+x)*4;
   // PMD Shadow.png white marker, not colored shadow extents.
   if(rgba[i]===255&&rgba[i+1]===255&&rgba[i+2]===255&&rgba[i+3]===255){sx+=x;sy+=y;count++;}
  }
  anchors.push(count?{x:Math.round(sx/count),y:Math.round(sy/count)}:null);
 }
 return anchors;
}
export function actorSpriteQuad(meta,frame,row,groundX,groundY,anchors=[]){
 const columns=meta.sheetWidth/meta.width;
 const anchor=anchors[row*columns+frame]??{x:Math.floor(meta.width/2),y:Math.floor(meta.height/2)};
 return {sx:frame*meta.width,sy:row*meta.height,sw:meta.width,sh:meta.height,
  x:Math.round(groundX-anchor.x*ACTOR_PIXEL_SCALE),y:Math.round(groundY-anchor.y*ACTOR_PIXEL_SCALE),
  w:meta.width*ACTOR_PIXEL_SCALE,h:meta.height*ACTOR_PIXEL_SCALE};
}


// Player-facing messages; ordinary movement is not a debug log event.
function dungeonLocaleIndex(locale){return locale===true||locale==="es"?0:locale==="pt-BR"?2:1;}
const combatSpeciesNames=Object.freeze({"10":"Caterpie","16":"Pidgey","19":"Rattata","21":"Spearow","23":"Ekans","25":"Pikachu","29":"Nidoran♀","32":"Nidoran♂","41":"Zubat","42":"Golbat","43":"Oddish","46":"Paras","48":"Venonat","58":"Growlithe","66":"Machop","69":"Bellsprout","74":"Geodude","75":"Graveler","76":"Golem","77":"Ponyta","81":"Magnemite","82":"Magneton","84":"Doduo","94":"Gengar","95":"Onix","100":"Voltorb","102":"Exeggcute","109":"Koffing","112":"Rhydon","125":"Electabuzz","126":"Magmar","127":"Pinsir","144":"Articuno","145":"Zapdos","146":"Moltres","191":"Sunkern","193":"Yanma","207":"Gligar","215":"Sneasel","216":"Teddiursa","218":"Slugma","219":"Magcargo","220":"Swinub","221":"Piloswine","225":"Delibird","227":"Skarmory","231":"Phanpy","236":"Tyrogue","239":"Elekid","240":"Magby","261":"Poochyena","263":"Zigzagoon","265":"Wurmple","304":"Aron","307":"Meditite","308":"Medicham","309":"Electrike","311":"Plusle","312":"Minun","322":"Numel","333":"Swablu","334":"Altaria","337":"Lunatone","343":"Baltoy","344":"Claydol","354":"Banette","356":"Dusclops","361":"Snorunt","362":"Glalie","364":"Sealeo","365":"Walrein","374":"Beldum","383":"Groudon","384":"Rayquaza"});
export function formatDungeonEvents(events,locale=false,supplyName=kind=>kind){
 const tr=(es,en,pt)=>[es,en,pt][dungeonLocaleIndex(locale)];
 const lines=[];
 for(const e of events){
  const amount=e.amount??0;
  const attacker=Number.isInteger(e.attackerSpeciesId)?combatSpeciesNames[e.attackerSpeciesId]??tr("Pokémon #","Pokémon #","Pokémon #")+e.attackerSpeciesId:null;
  switch(e.type){
   case "hit":lines.push(tr("¡Impacto! "+amount+" PS de daño.","Hit! "+amount+" HP damage.","Acertou! "+amount+" PS de dano."));break;
   case "enemy-hit":lines.push(attacker?tr(attacker+" te golpeó: "+amount+" PS de daño.",attacker+" hit you: "+amount+" HP damage.",attacker+" atingiu você: "+amount+" PS de dano."):tr("¡Recibiste "+amount+" PS de daño!","Took "+amount+" HP damage!","Você recebeu "+amount+" PS de dano!"));break;
   case "reserve-hit":lines.push(tr("Un aliado causó "+amount+" PS de daño.","An ally dealt "+amount+" HP damage.","Um aliado causou "+amount+" PS de dano."));break;
   case "enemy-hit-reserve":lines.push(tr("Un aliado recibió "+amount+" PS de daño.","An ally took "+amount+" HP damage.","Um aliado recebeu "+amount+" PS de dano."));break;
   case "companion-hit":lines.push(tr("Tu compañero causó "+amount+" PS de daño.","Your partner dealt "+amount+" HP damage.","Seu parceiro causou "+amount+" PS de dano."));break;
   case "enemy-hit-companion":lines.push(attacker?tr(attacker+" golpeó a tu compañero: "+amount+" PS de daño.",attacker+" hit your partner: "+amount+" HP damage.",attacker+" atingiu seu parceiro: "+amount+" PS de dano."):tr("Tu compañero recibió "+amount+" PS de daño.","Your partner took "+amount+" HP damage.","Seu parceiro recebeu "+amount+" PS de dano."));break;
   case "companion-fainted":lines.push(tr("¡Tu compañero se debilitó!","Your partner fainted!","Seu parceiro desmaiou!"));break;
   case "enemy-fainted":lines.push(tr("¡Enemigo debilitado!","Enemy fainted!","Inimigo derrotado!"));break;
   case "item-picked":lines.push(tr("Recogiste "+supplyName(e.kind)+".","Picked up "+supplyName(e.kind)+".","Você recolheu "+supplyName(e.kind)+"."));break;
   case "item-used":lines.push(e.kind==="healing-herb"?tr("¡Recuperaste "+amount+" PS!","Recovered "+amount+" HP!","Você recuperou "+amount+" PS!"):tr("Usaste "+supplyName(e.kind)+".","Used "+supplyName(e.kind)+".","Você usou "+supplyName(e.kind)+"."));break;
   case "floor-changed":lines.push(tr("¡Nuevo piso!","A new floor!","Novo andar!"));break;
   case "level-up":lines.push(tr("¡Subiste de nivel!","Level up!","Você subiu de nível!"));break;
   case "starved":lines.push(tr("¡Tienes hambre!","You're hungry!","Você está com fome!"));break;
   case "trap-triggered":lines.push(tr("¡Una trampa!","A trap!","Uma armadilha!"));break;
   case "rescued":lines.push(tr("¡Rescate completado!","Rescue complete!","Resgate concluído!"));break;
  }
 }
 return lines.join(" ");
}
/** Display the authoritative expedition progression, not a fabricated species curve. */
export function expeditionProgress(hero){
 const level=hero.dungeonLevel,experience=hero.dungeonExperience;
 if(level>=100)return {level,experience,next:experience,remaining:0,percent:100};
 const previous=hero.expLevelStart??level*10,next=hero.expNextLevel??(level+1)*10;
 const span=next-previous;
 return {level,experience,next,remaining:Math.max(0,next-experience),percent:span>0?Math.max(0,Math.min(100,100*(experience-previous)/span)):100};
}
export function dungeonActionMessage(reason,locale=false){
 const messages={
  "no-pp":["¡No quedan PP!","No PP left!","Não há mais PP!"],
  "no-item":["No tienes ese objeto.","You don't have that item.","Você não tem esse item."],
  "not-needed":["No lo necesitas ahora.","You don't need that now.","Você não precisa disso agora."],
  "not-on-stairs":["Busca las escaleras.","Find the stairs.","Procure as escadas."],
  blocked:["No puedes hacerlo aquí.","You can't do that here.","Você não pode fazer isso aqui."],
  finished:["La expedición ha terminado.","The expedition has ended.","A expedição terminou."],
 };
 return (Object.hasOwn(messages,reason)?messages[reason]:["No puedes hacerlo ahora.","You can't do that now.","Você não pode fazer isso agora."])[dungeonLocaleIndex(locale)];
}
export function dungeonRequestError(code,locale="en"){
 const messages={
  UNAVAILABLE:["Servicio no disponible. Inténtalo de nuevo.","Service unavailable. Try again.","Serviço indisponível. Tente novamente."],
  default:["No se pudo procesar la acción.","Could not process the action.","Não foi possível processar a ação."],
 };
 return (code==="UNAVAILABLE"?messages.UNAVAILABLE:messages.default)[dungeonLocaleIndex(locale)];
}
export function nextCommandIndex(current,count,delta){
 if(count<=0)return -1;
 if(current<0||current>=count)return delta<0?count-1:0;
 return (current+(delta<0?-1:1)+count)%count;
}

/** Use only the visible, authenticated NPC and disclosed walkable neighbors. */
export function canTalkToCaterpie(view){
 const t=view.rescueTarget,h=view.hero;
 const valid=view.dungeonId==="tiny-woods"?t?.id==="caterpie"&&t.speciesId===10:view.dungeonId==="thunderwave-cave"?t?.id==="magnemite"&&t.speciesId===81:false;
 if(view.status!=="active"||view.floorNumber!==view.totalFloors||!valid)return false;
 const dx=t.x-h.x,dy=t.y-h.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))!==1)return false;
 const walk=(x,y)=>[".",">"].includes(view.floor.rows[y]?.[x]);
 return walk(h.x,h.y)&&walk(t.x,t.y)&&(!dx||!dy||(walk(h.x+dx,h.y)&&walk(h.x,h.y+dy)));
}
export function tinyWoodsPrimaryAction(view,facing){
 const t=view.rescueTarget;
 return canTalkToCaterpie(view)&&t.x-view.hero.x===facing[0]&&t.y-view.hero.y===facing[1]
  ?{type:"stairs"}:{type:"attack",dx:facing[0],dy:facing[1]};
}
