import {CAMPAIGN_SPECIES} from "./account-save-selector.js";
import {nativePartnerTalkKind} from "./account-partner-talk.js";
export type BasePage={speaker:"hero"|"guide"|"narrator"|"magnemite"|"pelipper";text:string;take:number;waitFrames:number;expressionRaw?:number;speakerSlot?:number};
export type BaseChoice={at:number;labels:{accept:string;reject:string};reject:BasePage[];repeatLabels:{accept:string;reject:string}};
type Package={version:2;scene:"first-base-morning";timingVerified:false;choicePath:"interactive";variants:Record<string,Record<string,BasePage[]>>;choices:Record<string,Record<string,BaseChoice>>};
export function validateBasePackage(raw:unknown,onlyStep?:number,language?:string):Package{
 const p=raw as Package&{checkpoint?:number;language?:string;romMd5?:string};
 if(!p||p.version!==2||p.scene!=="first-base-morning"||p.timingVerified!==false||p.choicePath!=="interactive")throw Error("Invalid first base package");
 if(onlyStep!==undefined&&(!Number.isInteger(onlyStep)||onlyStep<3||onlyStep>10||p.checkpoint!==onlyStep||p.language!==language||p.romMd5!=="9837da1fdfe900c52f2109d9718d4e85"))throw Error("Invalid localized checkpoint");
 for(const v of ["1","2","3"])for(let step=3;step<=10;step++){
  if(onlyStep!==undefined&&step!==onlyStep)continue;
  const pages=p.variants?.[v]?.[String(step)];
  if(!Array.isArray(pages)||!pages.length||pages.length>80||pages.some(e=>!e||!["hero","guide","narrator","magnemite","pelipper"].includes(e.speaker)||typeof e.text!=="string"||!e.text||e.text.length>4096||!Number.isInteger(e.take)||e.take<0||e.take>2||!Number.isInteger(e.waitFrames)||e.waitFrames<0||e.waitFrames>180))throw Error("Invalid first base checkpoint");
 }
 for(const v of ["1","2","3"])for(const step of ["4","10"]){
  if(onlyStep!==undefined&&Number(step)!==onlyStep)continue;
  const c=p.choices?.[v]?.[step],n=p.variants[v]![step]!.length;
  if(!c||!Number.isInteger(c.at)||c.at<0||c.at>=n-1||!Array.isArray(c.reject)||c.reject.length<1||c.reject.length>20||c.reject.some(e=>!e||e.speaker!=="guide"||typeof e.text!=="string"||!e.text||e.text.length>4096||!Number.isInteger(e.waitFrames)||e.waitFrames<0||e.waitFrames>180||e.take!==(step==="4"?1:2))||![c.labels,c.repeatLabels].every(l=>l&&[l.accept,l.reject].every(s=>typeof s==="string"&&s.length>0&&s.length<=120)))throw Error("Invalid first base choice");
 }
 return p;
}
type Names={hero:number;partner:number;heroName:string;partnerName:string;teamName?:string|null};
export function baseText(text:string,save:Names):string{
 return text.replace(/\{(?:NAME_0|NAME_1|NAME_2|POKEMON_0|TEAM_NAME|COLOR [A-Z_]+|RESET)\}/g,token=>(({ "NAME_0":save.heroName,"NAME_1":save.partnerName,"NAME_2":"Caterpie","POKEMON_0":CAMPAIGN_SPECIES[save.hero]??save.heroName,"TEAM_NAME":save.teamName??""} as Record<string,string>)[token.slice(1,-1)]??""));
}
export function basePages(p:Package,step:number,save:Names):BasePage[]{
 return (p.variants[String(nativePartnerTalkKind(save.partner))]?.[String(step)]??[]).map(page=>({...page,text:baseText(page.text,save)}));
}
export function baseChoice(p:Package,step:number,save:Names):BaseChoice|null{
 const c=p.choices[String(nativePartnerTalkKind(save.partner))]?.[String(step)];
 return c?{...c,reject:c.reject.map(page=>({...page,text:baseText(page.text,save)}))}:null;
}
