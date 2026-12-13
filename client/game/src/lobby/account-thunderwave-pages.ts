import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {baseText,type BasePage} from "./account-base-pages.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
export const THUNDERWAVE_ENTRY_STEP=16; // presentation only; never a persisted checkpoint
export const THUNDERWAVE_RETRY_STEP=17, THUNDERWAVE_DEFEAT_STEP=18; // presentation only
export const THUNDERWAVE_DREAM_STEP=19;
export const THUNDERWAVE_MAILBOX_STEP=20, THUNDERWAVE_MAILBOX_WARNING_STEP=21, THUNDERWAVE_MAILBOX_REMINDER_STEP=22;
export const isThunderwavePresentation=(step:number)=>step>=11&&step<=THUNDERWAVE_MAILBOX_REMINDER_STEP;
const mailboxFields={20:"mailbox",21:"mailboxWarning",22:"mailboxReminder"} as const;
type MailboxField=typeof mailboxFields[keyof typeof mailboxFields];
function mailboxField(step:number):MailboxField|undefined{return mailboxFields[step as keyof typeof mailboxFields];}
type Package=Partial<Record<MailboxField,BasePage[]>>&{version:3;scene:"thunderwave-rescue";timingVerified:false;entry:BasePage[];dream?:BasePage[];defeat?:BasePage[];retries?:Record<string,BasePage[]>;variants:Record<string,Record<string,BasePage[]>>;language?:string;romMd5?:string};
const counts=[1,5,5,4,9],takes=[0,1,0,0,1];
function validPage(e:BasePage,speaker:BasePage["speaker"],take:number){
 return !!e&&e.speaker===speaker&&e.take===take&&typeof e.text==="string"&&e.text.length>0&&e.text.length<=4096&&Number.isInteger(e.waitFrames)&&e.waitFrames>=0&&e.waitFrames<=180;
}
export function validateThunderwavePackage(raw:unknown,step?:number,language="en"):Package{
 const p=raw as Package;
 if(!p||p.version!==3||p.scene!=="thunderwave-rescue"||p.timingVerified!==false)throw Error("Invalid Thunderwave package");
 if(language!=="en"&&(p.language!==language||p.romMd5!=="9837da1fdfe900c52f2109d9718d4e85"))throw Error("Invalid localized Thunderwave package");
 const field=step===undefined?undefined:mailboxField(step);
 if(field){const a=p[field],thought=field==="mailboxReminder";if(!a||a.length!==(thought?1:2)||a.some(e=>!validPage(e,thought?"hero":"narrator",0)||e.mode!==(thought?"thought":"notice")))throw Error("Missing original Thunderwave "+field);return p;}
 if(step===THUNDERWAVE_DREAM_STEP){const a=p.dream;if(!a||a.length!==10||a.some(e=>!validPage(e,"hero",0)||e.mode!=="thought"))throw Error("Missing original Thunderwave dream");return p;}
 if(step===THUNDERWAVE_ENTRY_STEP){
  if(!Array.isArray(p.entry)||p.entry.length!==3||p.entry.some(e=>!validPage(e,"magnemite",0)||e.speakerSlot!==2)||!p.entry[2]!.text.includes("{VALUE_0}"))throw Error("Invalid Thunderwave entry");
  return p;
 }
 if(step===THUNDERWAVE_DEFEAT_STEP){if(p.defeat?.length!==1||!validPage(p.defeat[0]!,"narrator",0)||p.defeat[0]!.mode!=="dark")throw Error("Missing Thunderwave defeat");return p;}
 if(step===THUNDERWAVE_RETRY_STEP){for(const v of ["1","2","3"]){const a=p.retries?.[v];if(a?.length!==2||a.some(e=>!validPage(e,"guide",0)))throw Error("Missing Thunderwave retry");}return p;}
 for(const v of ["1","2","3"])for(let s=11;s<=15;s++){
  if(step!==undefined&&s!==step)continue;
  const pages=p.variants?.[v]?.[String(s)],slots=[4,5,4,3,2];
  const speaker=s===12?"magnemite":s===14?"hero":"guide";
  if(!Array.isArray(pages)||pages.length!==counts[s-11]||pages.some((e,i)=>!validPage(e,speaker,takes[s-11]!)||s===12&&e.speakerSlot!==slots[i]||s===14&&e.mode!=="thought"))throw Error("Invalid Thunderwave pages");
 }
 return p;
}
export function thunderwavePages(p:Package,step:number,save:AccountCampaignSave):BasePage[]{
 const variant=String(nativePartnerTalkKind(save.partner));
 const field=mailboxField(step);
 const pages=field?p[field]??[]:step===THUNDERWAVE_DREAM_STEP?p.dream??[]:step===THUNDERWAVE_ENTRY_STEP?p.entry:step===THUNDERWAVE_DEFEAT_STEP?p.defeat??[]:step===THUNDERWAVE_RETRY_STEP?p.retries?.[variant]??[]:p.variants[variant]?.[String(step)]??[];
 return pages.map(page=>({...page,text:baseText(page.text.replaceAll("{NAME_2}","Magnemite"),save).replaceAll("{VALUE_0}","6")}));
}
export async function loadThunderwavePackage(step:number,language:string):Promise<Package>{
 const locale=["es","de","fr","it"].includes(language)?language:"en";
 const path="/dungeon/story-local/thunderwave"+(locale==="en"?"":"-"+locale)+".json";
 const r=await fetch(path,{cache:"no-cache",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("Original Thunderwave package missing: "+path);
 return validateThunderwavePackage(await r.json(),step,locale);
}
