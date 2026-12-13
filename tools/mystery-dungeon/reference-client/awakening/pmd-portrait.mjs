// Shared dialogue/HUD portrait component. Never display a complete animation atlas.
export function portraitFrame({id,name="",idle,doc=document,makeImage=()=>new Image()}){
 const frame=doc.createElement("div");frame.className="pmd-portrait";frame.setAttribute("role","img");frame.setAttribute("aria-label",name||"Pokémon");
 const inner=doc.createElement("div");inner.className="pmd-portrait-inner";frame.append(inner);
 const placeholder=doc.createElement("span");placeholder.className="pmd-portrait-placeholder";placeholder.textContent=String(name||"?").trim().slice(0,1).toUpperCase()||"?";inner.append(placeholder);
 const img=makeImage();img.alt="";img.decoding="async";
 function fallback(){
  if(!idle||!Number.isInteger(id)||id<1)return;
  const sheet=makeImage();
  sheet.onload=()=>{
   const {width,height}=idle;
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||sheet.naturalWidth<width||sheet.naturalHeight<height)return;
   const canvas=doc.createElement("canvas");canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext("2d");if(!ctx)return;
   ctx.imageSmoothingEnabled=false;ctx.drawImage(sheet,0,0,width,height,0,0,width,height);
   inner.replaceChildren(canvas);
  };
  sheet.src="./awakening-sprite/"+id+".webp";
 }
 img.onload=()=>{if(img.naturalWidth>0&&img.naturalHeight>0)inner.replaceChildren(img);else fallback();};
 img.onerror=fallback;
 img.src="./portrait/"+id+".webp";
 return frame;
}
