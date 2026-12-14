// Shared image-quad presentation. Each backend owns a fresh canvas. GPU
// backends upload source artwork, not a painted Canvas2D framebuffer.
export const RENDERER_ORDER=["webgpu","webgl","canvas2d"];
export async function createSceneRenderer({doc=document,loadPixi,preference="auto",strict=false,onBackend=()=>{},onFailure=()=>{}}){
 const order=preference==="auto"?RENDERER_ORDER:strict?[preference]:RENDERER_ORDER.slice(RENDERER_ORDER.indexOf(preference));
 if(!order.length||!RENDERER_ORDER.includes(preference)&&preference!=="auto")throw Error("Unknown renderer "+preference);
 let backend=null,index=-1,disposed=false,opening=null,last=null,activeCanvas=null,frames=0;
 const canvas=()=>doc.createElement("canvas");
 async function openNext(){
  if(opening)return opening;
  opening=(async()=>{
   backend?.destroy();backend=null;activeCanvas=null;frames=0;
   for(let i=index+1;i<order.length&&!disposed;i++){
    index=i;const name=order[i],surface=canvas();let candidate=null;
    try{
     candidate=name==="canvas2d"?canvasBackend(surface):await pixiBackend(surface,await loadPixi(),name,()=>recover());
     if(disposed){candidate.destroy();return;}
     if(last){candidate.draw(...last);frames++;}
     backend=candidate;activeCanvas=surface;onBackend(name,surface);return;
    }catch(error){candidate?.destroy();surface.remove();onFailure(name,String(error?.message??error));console.warn("[Explorers renderer] "+name,error); }
   }
   if(!disposed)onBackend("unavailable",null);
  })().finally(()=>{opening=null;});
  return opening;
 }
 function recover(){if(disposed)return;void openNext();}
 await openNext();
 return {get name(){return backend?.name??"unavailable";},get canvas(){return activeCanvas;},get frames(){return frames;},get textureBytes(){return backend?.textureBytes??0;},
  draw(width,height,quads){
   if(disposed)return false;
   last=[width,height,quads];
   if(!backend)return false;
   try{backend.draw(width,height,quads);frames++;return true;}catch(error){onFailure(backend.name,String(error?.message??error));console.warn("[Explorers renderer] draw failed",error);recover();return false;}
  },
  destroy(){disposed=true;backend?.destroy();backend=null;activeCanvas=null;last=null;}
 };
}
function canvasBackend(canvas){
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Canvas2D unavailable");
 return {name:"canvas2d",draw(w,h,quads){
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1;ctx.fillStyle="#000";ctx.fillRect(0,0,w,h);
  for(const q of quads){
   ctx.globalAlpha=q.alpha??1;
   if(q.image){ctx.imageSmoothingEnabled=q.smooth===true;ctx.drawImage(q.image,q.sx,q.sy,q.sw,q.sh,q.x,q.y,q.w,q.h);}
   else{ctx.fillStyle=q.color??"#000";ctx.fillRect(q.x,q.y,q.w,q.h);}
  }
  ctx.globalAlpha=1;
 },destroy(){canvas.width=canvas.height=1;canvas.remove();}};
}
async function pixiBackend(canvas,P,name,onLost){
 if(!P?.Application)throw Error("Local PixiJS unavailable");
 const app=new P.Application();
 let lost=false;
 const fail=e=>{e?.preventDefault?.();if(!lost){lost=true;onLost();}};
 try{
  await app.init({canvas,width:1,height:1,preference:[name],autoStart:false,antialias:false,resolution:1,backgroundAlpha:1,background:0x000000});
  if(app.renderer.name!==name)throw Error("Unexpected backend "+app.renderer.name);
  if(name==="webgl"&&app.renderer.gl?.getParameter){const gl=app.renderer.gl;if(!String(gl.getParameter(gl.VERSION)).includes("WebGL 2"))throw Error("WebGL2 required");}
 }catch(error){try{app.destroy();}catch{}throw error;}
 const stage=app.stage,pool=[],textures=new Map();
 let frameNumber=0,textureBytes=0;
 const MAX_TEXTURE_BYTES=64*1024*1024,MAX_IDLE_FRAMES=180;
 function release(image,entry){
  for(const t of entry.frames.values())try{t.destroy(false);}catch{}
  try{entry.base.destroy(true);}catch{}
  textures.delete(image);textureBytes-=entry.bytes;
 }
 function prune(){
  for(const [image,entry] of textures){if(entry.last!==frameNumber&&(frameNumber-entry.last>MAX_IDLE_FRAMES||textureBytes>MAX_TEXTURE_BYTES))release(image,entry);}
 }
 const lostDevice=app.renderer.gpu?.device?.lost;
 if(lostDevice)lostDevice.then(()=>fail()).catch(()=>{});
 canvas.addEventListener("webglcontextlost",fail);
 function texture(q){
  if(!q.image)return P.Texture.WHITE;
  let entry=textures.get(q.image);
  if(!entry){
   const bytes=(q.image.naturalWidth??q.image.width)*(q.image.naturalHeight??q.image.height)*4;
   const Source=typeof q.image.getContext==="function"?P.CanvasSource:P.ImageSource;
   const source=new Source({resource:q.image});
   entry={base:new P.Texture({source}),frames:new Map(),bytes,last:frameNumber};textures.set(q.image,entry);textureBytes+=bytes;
  }
  entry.last=frameNumber;
  const key=[q.sx,q.sy,q.sw,q.sh,q.smooth?1:0].join(":");
  if(!entry.frames.has(key)){
   entry.frames.set(key,new P.Texture({source:entry.base.source,frame:new P.Rectangle(q.sx,q.sy,q.sw,q.sh)}));
  }
  entry.base.source.scaleMode=q.smooth?"linear":"nearest";
  return entry.frames.get(key);
 }
 return {name,get textureBytes(){return textureBytes;},draw(w,h,quads){
  if(lost)throw Error("GPU device/context lost");
  frameNumber++;
  if(app.screen.width!==w||app.screen.height!==h)app.renderer.resize(w,h);
  for(let i=0;i<quads.length;i++){
   const q=quads[i];let sprite=pool[i];
   if(!sprite){sprite=new P.Sprite(P.Texture.WHITE);pool.push(sprite);stage.addChild(sprite);}
   sprite.texture=texture(q);sprite.tint=q.image?0xffffff:(q.color??"#000000");
   sprite.position.set(q.x,q.y);sprite.width=q.w;sprite.height=q.h;sprite.alpha=q.alpha??1;sprite.visible=true;
  }
  for(let i=quads.length;i<pool.length;i++){pool[i].visible=false;pool[i].texture=P.Texture.WHITE;}
  app.render();prune();
 },destroy(){lost=true;canvas.removeEventListener("webglcontextlost",fail);
  try{app.destroy(true,{children:true});}catch{}
  for(const [image,entry] of textures)release(image,entry);
  textures.clear();canvas.remove();
 }};
}
