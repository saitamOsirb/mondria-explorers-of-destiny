import {validateReunionTimeline,type ReunionTimeline} from "./account-reunion-timeline.js";
// Local reunion projection. No original text is stored in this module.
// Checkpoints remain 0..2; individual pages are presentation-only.
export const REUNION_GROUPS = [0, 7, 14, 19] as const;
export type ReunionPage = {speaker:"hero"|"guide"|"butterfree"|"caterpie";text:string;take:number;expressionRaw?:number};
export type ReunionPackage = {version:1;scene:"post-rescue-reunion";timingVerified:false;variants:Record<string,Record<string,ReunionPage[]>>;timelines?:Record<string,ReunionTimeline>};
export function validateReunionPackage(value:unknown):ReunionPackage {
 const p=value as ReunionPackage;
 if(!p||p.version!==1||p.scene!=="post-rescue-reunion"||p.timingVerified!==false)throw Error("Invalid reunion package");
 for(const variant of ["0","1"])for(const language of ["es","en",...(p.timelines?["de","fr","it"]:[])]){
  const pages=p.variants?.[variant]?.[language];
  if(!Array.isArray(pages)||pages.length!==19||pages.some((page,i)=>!page||!["hero","guide","butterfree","caterpie"].includes(page.speaker)||(page.expressionRaw!==undefined&&(!Number.isInteger(page.expressionRaw)||page.expressionRaw<0||page.expressionRaw>65535))||typeof page.text!=="string"||page.text.length>4096||page.take!==(i<14?i<7?0:1:2)))throw Error("Invalid reunion pages");
 }
 if(p.timelines)for(const variant of ["0","1"])validateReunionTimeline(p.timelines[variant]);
 return p;
}
export function reunionPages(p:ReunionPackage,checkpoint:number,language:string,variant:0|1,names:{heroName:string;partnerName:string}):ReunionPage[]{
 if(!Number.isInteger(checkpoint)||checkpoint<0||checkpoint>=3)return [];
 const pages=p.variants[String(variant)]?.[language];
 if(!pages)return [];
 return pages.slice(REUNION_GROUPS[checkpoint],REUNION_GROUPS[checkpoint+1]).map(page=>({...page,text:page.text.replace(/\$n[013]/g,token=>token==="$n0"?names.heroName:token==="$n1"?names.partnerName:"Caterpie")}));
}
