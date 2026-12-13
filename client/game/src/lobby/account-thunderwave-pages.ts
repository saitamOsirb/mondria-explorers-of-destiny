import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {baseText,type BasePage} from "./account-base-pages.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
export const THUNDERWAVE_ENTRY_STEP=16; // presentation only; never a persisted checkpoint
type Package={version:3;scene:"thunderwave-rescue";timingVerified:false;entry:BasePage[];variants:Record<string,Record<string,BasePage[]>>;language?:string;romMd5?:string};
const counts=[1,5,5,4,9],takes=[0,1,0,0,1];
function validPage(e:BasePage,speaker:BasePage["speaker"],take:number){
 return !!e&&e.speaker===speaker&&e.take===take&&typeof e.text==="string"&&e.text.length>0&&e.text.length<=4096&&Number.isInteger(e.waitFrames)&&e.waitFrames>=0&&e.waitFrames<=180;
}
export function validateThunderwavePackage(raw:unknown,step?:number,language="en"):Package{
 const p=raw as Package;
 if(!p||p.version!==3||p.scene!=="thunderwave-rescue"||p.timingVerified!==false)throw Error("Invalid Thunderwave package");
 if(language!=="en"&&(p.language!==language||p.romMd5!=="9837da1fdfe900c52f2109d9718d4e85"))throw Error("Invalid localized Thunderwave package");
 if(step===THUNDERWAVE_ENTRY_STEP){
  if(!Array.isArray(p.entry)||p.entry.length!==3||p.entry.some(e=>!validPage(e,"magnemite",0)||e.speakerSlot!==2)||!p.entry[2]!.text.includes("{VALUE_0}"))throw Error("Invalid Thunderwave entry");
  return p;
 }
 for(const v of ["1","2","3"])for(let s=11;s<=15;s++){
  if(step!==undefined&&s!==step)continue;
  const pages=p.variants?.[v]?.[String(s)],slots=[4,5,4,3,2];
  const speaker=s===12?"magnemite":s===14?"hero":"guide";
  if(!Array.isArray(pages)||pages.length!==counts[s-11]||pages.some((e,i)=>!validPage(e,speaker,takes[s-11]!)||s===12&&e.speakerSlot!==slots[i]||s===14&&e.mode!=="thought"))throw Error("Invalid Thunderwave pages");
 }
 return p;
}
export function thunderwavePages(p:Package,step:number,save:AccountCampaignSave):BasePage[]{
 const pages=step===THUNDERWAVE_ENTRY_STEP?p.entry:p.variants[String(nativePartnerTalkKind(save.partner))]?.[String(step)]??[];
 return pages.map(page=>({...page,text:baseText(page.text,save).replaceAll("{VALUE_0}","6")}));
}
export async function loadThunderwavePackage(step:number,language:string):Promise<Package>{
 const locale=["es","de","fr","it"].includes(language)?language:"en";
 const path="/dungeon/story-local/thunderwave"+(locale==="en"?"":"-"+locale)+".json";
 const r=await fetch(path,{cache:"no-cache",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("Original Thunderwave package missing: "+path);
 return validateThunderwavePackage(await r.json(),step,locale);
}
