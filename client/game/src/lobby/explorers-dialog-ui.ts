import { activeGamepad } from "../../../src/shared/browser/gamepad/gamepad-device.js";
/** Shared presentation, not campaign or transport logic. */
export function ensureExplorersDialogStyle(doc:Document):void{
 if(doc.getElementById("explorers-rpg-dialog-css"))return;
 const link=doc.createElement("link");link.id="explorers-rpg-dialog-css";link.rel="stylesheet";link.href="/dungeon-runtime/explorers-dialog.css";doc.head.append(link);
}
/** A native dialog traps focus; this adds edge-triggered RPG navigation. */
export function bindExplorersChoices(dialog:HTMLDialogElement,buttons:readonly HTMLButtonElement[],onCancel:()=>void):()=>void{
 const win=dialog.ownerDocument.defaultView!;
 dialog.dataset.ownGamepad="";
 let raf=0,active=true;
 const select=(delta:number)=>{
  const entries=buttons.filter(b=>!b.disabled);
  if(!entries.length)return;
  const index=entries.findIndex(b=>b===dialog.ownerDocument.activeElement);
  entries[index<0?0:(index+delta+entries.length)%entries.length]?.focus({preventScroll:true});
 };
 const key=(e:KeyboardEvent)=>{
  if(!dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(["arrowup","arrowdown","w","s"].includes(k)){e.preventDefault();select(k==="arrowup"||k==="w"?-1:1);}
  else if(["z","enter"," "].includes(k)){e.preventDefault();if(!e.repeat&&buttons.some(b=>b===dialog.ownerDocument.activeElement)) (dialog.ownerDocument.activeElement as HTMLButtonElement).click();}
  else if(k==="x"){e.preventDefault();if(!e.repeat)onCancel();}
 };
 dialog.addEventListener("keydown",key);
 const read=()=>activeGamepad(win);
 const state=()=>{const pad=read();return {confirm:!!pad?.buttons[0]?.pressed,cancel:!!pad?.buttons[1]?.pressed,up:!!pad?.buttons[12]?.pressed||(pad?.axes[1]??0)<-.55,down:!!pad?.buttons[13]?.pressed||(pad?.axes[1]??0)>.55};};
 let before=state();
 function poll(){
  if(!active||!dialog.isConnected||!dialog.open){dispose();return;}
  const now=state();
  if(dialog.ownerDocument.hasFocus()){
   if(now.cancel&&!before.cancel)onCancel();
   else if(now.up&&!before.up)select(-1);
   else if(now.down&&!before.down)select(1);
   else if(now.confirm&&!before.confirm&&buttons.some(b=>b===dialog.ownerDocument.activeElement))(dialog.ownerDocument.activeElement as HTMLButtonElement).click();
  }
  before=now;if(active)raf=win.requestAnimationFrame(poll);
 }
 function dispose(){active=false;win.cancelAnimationFrame(raf);dialog.removeEventListener("keydown",key);}
 raf=win.requestAnimationFrame(poll);return dispose;
}
