import type {DungeonTownLocale} from "./town-model.js";

type Area = {id:number;name:string;capacity:number;occupied:number;method:string;price:number};
type Member = {slot:number;pmdId:number;speciesId:number;areaId:number;role:"hero"|"companion"};
export type StarterFriendAreas = {shopOpen:false;recruitmentEnabled:false;areas:Area[];members:Member[]};

const obj=(raw:unknown):Record<string,unknown>|null=>raw!==null&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
const int=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=min&&n<=max;

// This projection is intentionally read-only until the native story
// introduction can be completed in the campaign. Do not accept fabricated
// unlock flags or client-provided area ownership.
export function parseStarterFriendAreas(raw:unknown):StarterFriendAreas|null {
 const v=obj(raw);
 if(!v||v.shopOpen!==false||v.recruitmentEnabled!==false||!Array.isArray(v.areas)||v.areas.length<1||v.areas.length>2||!Array.isArray(v.members)||v.members.length!==2)return null;
 const areas:Area[]=[],members:Member[]=[];
 for(const entry of v.areas){
  const a=obj(entry);
  if(!a||!int(a.id,1,57)||typeof a.name!=="string"||!a.name.trim()||a.name.length>64||!int(a.capacity,1,15)||!int(a.occupied,1,a.capacity)||
   typeof a.method!=="string"||!["story-shop","postgame-shop","wonder-mail","legendary"].includes(a.method)||!int(a.price,0,99999)||areas.some(row=>row.id===a.id))return null;
  areas.push({id:a.id,name:a.name,capacity:a.capacity,occupied:a.occupied,method:a.method,price:a.price});
 }
 for(const entry of v.members){
  const m=obj(entry);
  if(!m||!int(m.slot,0,412)||!int(m.pmdId,1,419)||!int(m.speciesId,1,386)||!int(m.areaId,1,57)||
    (m.role!=="hero"&&m.role!=="companion")||!areas.some(a=>a.id===m.areaId)||members.some(row=>row.slot===m.slot||row.role===m.role))return null;
  members.push({slot:m.slot,pmdId:m.pmdId,speciesId:m.speciesId,areaId:m.areaId,role:m.role});
 }
 if(areas.some(a=>members.filter(m=>m.areaId===a.id).length!==a.occupied))return null;
 return {shopOpen:false,recruitmentEnabled:false,areas,members};
}

export function friendAreaStatus(locale:DungeonTownLocale,raw:unknown):string {
 const t=(es:string,en:string,pt:string)=>locale==="es"?es:locale==="pt-BR"?pt:en;
 const state=parseStarterFriendAreas(raw);
 const locked=t("El club y el reclutamiento se desbloquean más adelante en la historia.","The club and recruitment unlock later in the story.","O clube e o recrutamento são desbloqueados mais adiante na história.");
 if(!state)return locked;
 const heading=t("Zonas de recreo de tu equipo:","Your team's Friend Areas:","Áreas de amizade da equipe:");
 return [locked,heading,...state.areas.map(a=>a.name+" · "+a.occupied+"/"+a.capacity)].join("\n");
}

export type FriendAreaShop = {money:number;outcome:string;available:Area[];areas:{shopOpen:boolean;areas:Area[]}};
export function parseFriendAreaShop(raw:unknown):FriendAreaShop|null {
 const v=obj(raw),state=obj(v?.areas);
 if(!v||!state||typeof state.shopOpen!=="boolean"||state.recruitmentEnabled!==false||!int(v.money,0,99999)||
    typeof v.outcome!=="string"||!["ready","locked","purchased","owned","unknown","insufficient"].includes(v.outcome)||
    !Array.isArray(v.available)||v.available.length>57||!Array.isArray(state.areas)||state.areas.length>57)return null;
 const parse=(raw:unknown,owned:boolean):Area|null=>{
  const a=obj(raw);
  if(!a||!int(a.id,1,57)||typeof a.name!=="string"||a.name.length<1||a.name.length>64||!int(a.capacity,1,15)||
     !int(a.price,0,99999)||typeof a.method!=="string"||
     !["story-shop","postgame-shop","wonder-mail","legendary"].includes(a.method)||
     (owned&&!int(a.occupied,0,a.capacity))||(!owned&&a.method!=="story-shop"))return null;
  return {id:a.id,name:a.name,capacity:a.capacity,price:a.price,method:a.method,occupied:owned?Number(a.occupied):0};
 };
 const areas:Area[]=[],available:Area[]=[],seen=new Set<number>();
 for(const [rows,owned] of [[state.areas,true],[v.available,false]] as const){
  for(const raw of rows){
   const a=parse(raw,owned);if(!a||seen.has(a.id))return null;
   seen.add(a.id);(owned?areas:available).push(a);
  }
 }
 if(!state.shopOpen&&available.length)return null;
 return {money:v.money,outcome:v.outcome,available,areas:{shopOpen:state.shopOpen,areas}};
}
