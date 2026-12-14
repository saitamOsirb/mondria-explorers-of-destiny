import {filterFrame,sceneScale,readGraphicsFilter,normalizeFilter,GRAPHICS_SETTINGS_KEY} from "./sprite-remaster.mjs";
// Shared dialogue/HUD portrait component. Never display a complete animation atlas.
export function portraitFrame({id,name="",idle,doc=document,makeImage=()=>new Image()}){
 const frame=doc.createElement("div");frame.className="pmd-portrait";frame.setAttribute("role","img");frame.setAttribute("aria-label",name||"Pokémon");
 const inner=doc.createElement("div");inner.className="pmd-portrait-inner";frame.append(inner);
 const placeholder=doc.createElement("span");placeholder.className="pmd-portrait-placeholder";placeholder.textContent=String(name||"?").trim().slice(0,1).toUpperCase()||"?";inner.append(placeholder);
 const img=makeImage();img.alt="";img.decoding="async";
 let source=null;
 function present(filter=readGraphicsFilter()){
  if(!source)return;
  const {image,sx,sy,sw,sh}=source;
  const q=filterFrame(source,sceneScale(filter,sw,sh),doc,filter,"portrait");
  if(q.image===img&&sx===0&&sy===0&&sw===img.naturalWidth&&sh===img.naturalHeight){
   img.style.imageRendering=filter==="smooth"?"auto":"pixelated";inner.replaceChildren(img);return;
  }
  const canvas=doc.createElement("canvas");canvas.width=q.sw;canvas.height=q.sh;
  const ctx=canvas.getContext("2d");if(!ctx)return;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(q.image,q.sx,q.sy,q.sw,q.sh,0,0,q.sw,q.sh);
  canvas.style.imageRendering=filter==="smooth"?"auto":"pixelated";inner.replaceChildren(canvas);
 }
 // Listen only while attached; one observer per document is avoided by using
 // a shared weak registry rather than retaining each replaced portrait.
 registerPortrait(doc,frame,present);
 function fallback(){
  if(!idle||!Number.isInteger(id)||id<1)return;
  const sheet=makeImage();
  sheet.onload=()=>{
   const {width,height}=idle;
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||sheet.naturalWidth<width||sheet.naturalHeight<height)return;
   source={image:sheet,sx:0,sy:0,sw:width,sh:height};present();
  };
  sheet.src="./awakening-sprite/"+id+".webp";
 }
 img.onload=()=>{if(img.naturalWidth>0&&img.naturalHeight>0){source={image:img,sx:0,sy:0,sw:img.naturalWidth,sh:img.naturalHeight};present();}else fallback();};
 img.onerror=fallback;
 img.src="./portrait/"+id+".webp";
 return frame;
}

const registries=new WeakMap();
function registerPortrait(doc,frame,present){
 let registry=registries.get(doc);
 if(!registry){
  registry=new WeakMap();registries.set(doc,registry);
  const refresh=filter=>{for(const node of doc.querySelectorAll(".pmd-portrait"))registry.get(node)?.(filter);};
  doc.addEventListener("mondria:graphics-filter",event=>refresh(normalizeFilter(event.detail)));
  doc.defaultView?.addEventListener("storage",event=>{if(event.key===GRAPHICS_SETTINGS_KEY)refresh(readGraphicsFilter());});
 }
 registry.set(frame,present);
}
