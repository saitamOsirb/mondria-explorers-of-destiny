import {rescueDialogueVariant} from "./account-partner-talk.js";
import type {BasePage} from "./account-base-pages.js";
type Package={version:1;scene:"thunderwave-rescue";timingVerified:false;variants:Record<string,Record<string,BasePage[]>>};
export function validateThunderwavePackage(raw:unknown):Package{
 const p=raw as Package;
 if(!p||p.version!==1||p.scene!=="thunderwave-rescue"||p.timingVerified!==false)throw Error("Invalid Thunderwave package");
 for(const v of ["0","1"])for(const step of ["11","12"]){
  const pages=p.variants?.[v]?.[step],slots=[4,5,4,3,2];
  if(!Array.isArray(pages)||pages.length!==(step==="11"?1:5)||pages.some((e,i)=>!e||e.speaker!==(step==="11"?"guide":"magnemite")||e.take!==(step==="11"?0:1)||typeof e.text!=="string"||!e.text||e.text.length>4096||!Number.isInteger(e.waitFrames)||e.waitFrames<0||e.waitFrames>180||step==="12"&&e.speakerSlot!==slots[i]))throw Error("Invalid Thunderwave pages");
 }
 return p;
}
export function thunderwavePages(p:Package,step:number,partner:number):BasePage[]{
 return p.variants[String(rescueDialogueVariant(partner))]?.[String(step)]??[];
}
