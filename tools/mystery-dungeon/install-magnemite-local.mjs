import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {ensureSource,REVISION} from "./install-wigglytuff-local.mjs";
import {loadAwakeningSprite} from "./red-awakening.mjs";
const hashes={"AnimData.xml":"f5496a27826d859ec55532b0f62bdc994f7273b4","Idle-Anim.png":"d6bdfa041403b90478d731ced0854832f5e4f149","Walk-Anim.png":"70168d4bfb41c0dd329314e5457da69086d8b9d6","Attack-Anim.png":"01d12c863ce4746562b5406eadd1f9bab272b596","Hurt-Anim.png":"a3e292efb781f339f54b5ecf80b3129a009da06b","Idle-Shadow.png":"7220065cf4fbaff36f4c48ed508464a49c2e16e4","Walk-Shadow.png":"6033435b147a09a5a1f5e574f1e1690b375ac5e5","Attack-Shadow.png":"89c1bb79cc460549d19600f8e3d537eb5e3b4ff4","Hurt-Shadow.png":"97dcdf664a9468d8065eebfbc7945ff40dfe0034","credits.txt":"0627e4b516023c455efc53570d9707b8b440f4d8"};
const files=[...Object.entries(hashes).map(([name,sha])=>["sprite/0081/"+name,"Sprite/0081/"+name,sha]),["LICENSE.md","LICENSE.md","2d957ecc26984781602d44e0bb7b813e18370996"]];
const here=dirname(fileURLToPath(import.meta.url)),root=await ensureSource(join(here,"local-rom-assets","spritecollab-magnemite-"+REVISION.slice(0,8)),{files,check:async path=>{
 for(const [motion,w,h,n] of [["Idle",24,32,4],["Walk",24,32,6],["Attack",72,72,19],["Hurt",48,56,2]]){
  const s=await loadAwakeningSprite(path,81,motion);
  if(s.width!==w||s.height!==h||s.sheetWidth!==w*n||s.sheetHeight!==h*8||!s.hasShadow)throw Error("Unexpected PMD 0081 "+motion);
 }
}});
const result=spawnSync(process.execPath,[join(here,"repair-explorers-story-assets.mjs"),"--repair-magnemite","--assets",root],{stdio:"inherit"});
if(result.error||result.status!==0)throw Error("Magnemite installation failed");
console.log("Verified PMD 0081 Idle/Walk/Attack/Hurt. No Faint entry in native XML.");
