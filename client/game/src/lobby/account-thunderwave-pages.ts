import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {baseText,type BasePage} from "./account-base-pages.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
type Package={version:2;scene:"thunderwave-rescue";timingVerified:false;variants:Record<string,Record<string,BasePage[]>>};
const counts=[1,5,5,1,9],takes=[0,1,0,0,1];
export function validateThunderwavePackage(raw:unknown):Package{
 const p=raw as Package;
 if(!p||p.version!==2||p.scene!=="thunderwave-rescue"||p.timingVerified!==false)throw Error("Invalid Thunderwave package");
 for(const v of ["1","2","3"])for(let step=11;step<=15;step++){
  const pages=p.variants?.[v]?.[String(step)],slots=[4,5,4,3,2];
  const speaker=step===12?"magnemite":step===14?"narrator":"guide";
  if(!Array.isArray(pages)||pages.length!==counts[step-11]||pages.some((e,i)=>!e||e.speaker!==speaker||e.take!==takes[step-11]||typeof e.text!=="string"||!e.text||e.text.length>4096||!Number.isInteger(e.waitFrames)||e.waitFrames<0||e.waitFrames>180||step===12&&e.speakerSlot!==slots[i]))throw Error("Invalid Thunderwave pages");
 }
 return p;
}
export function thunderwavePages(p:Package,step:number,save:AccountCampaignSave):BasePage[]{
 return (p.variants[String(nativePartnerTalkKind(save.partner))]?.[String(step)]??[]).map(page=>({...page,text:baseText(page.text,save)}));
}
