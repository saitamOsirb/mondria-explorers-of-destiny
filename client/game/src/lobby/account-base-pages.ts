import {nativePartnerTalkKind} from "./account-partner-talk.js";
export type BasePage={speaker:"hero"|"guide"|"narrator"|"magnemite"|"pelipper";text:string;take:number;waitFrames:number;expressionRaw?:number};
type Package={version:1;scene:"first-base-morning";timingVerified:false;choicePath:"accept";variants:Record<string,Record<string,BasePage[]>>};
export function validateBasePackage(raw:unknown):Package{
 const p=raw as Package;
 if(!p||p.version!==1||p.scene!=="first-base-morning"||p.timingVerified!==false||p.choicePath!=="accept")throw Error("Invalid first base package");
 for(const v of ["1","2","3"])for(let step=3;step<=10;step++){
  const pages=p.variants?.[v]?.[String(step)];
  if(!Array.isArray(pages)||!pages.length||pages.length>80||pages.some(e=>!e||!["hero","guide","narrator","magnemite","pelipper"].includes(e.speaker)||typeof e.text!=="string"||!e.text||e.text.length>4096||!Number.isInteger(e.take)||e.take<0||e.take>2||!Number.isInteger(e.waitFrames)||e.waitFrames<0||e.waitFrames>180))throw Error("Invalid first base checkpoint");
 }
 return p;
}
export function basePages(p:Package,step:number,save:{partner:number;heroName:string;partnerName:string;teamName?:string|null}):BasePage[]{
 return (p.variants[String(nativePartnerTalkKind(save.partner))]?.[String(step)]??[]).map(page=>({...page,text:page.text.replaceAll("{NAME_0}",save.heroName).replaceAll("{NAME_1}",save.partnerName).replaceAll("{TEAM_NAME}",save.teamName??"").replaceAll("{COLOR YELLOW_D}","").replaceAll("{RESET}","")}));
}
