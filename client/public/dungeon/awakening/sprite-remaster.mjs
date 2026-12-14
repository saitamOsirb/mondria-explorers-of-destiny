import {hqxPixels} from "./vendor/hqx.mjs";
import {xbr2x,xbr3x,xbr4x} from "./vendor/xbr.mjs";
// Presentation-only pixel filters. Source sheets and logical coordinates remain unchanged.
export const GRAPHICS_FILTERS=Object.freeze(["original","scale2x","scale3x","scale4x","edge2x","edge3x","xbr2x","xbr3x","xbr4x","hq2x","hq3x","hq4x","smooth"]);
export function normalizeFilter(value){return GRAPHICS_FILTERS.includes(value)?value:"original";}
export function sceneScale(filter,w,h){
 const requested=(filter==="scale4x"||filter==="xbr4x"||filter==="hq4x")?4:(filter==="scale3x"||filter==="edge3x"||filter==="xbr3x"||filter==="hq3x")?3:(filter==="scale2x"||filter==="edge2x"||filter==="xbr2x"||filter==="hq2x")?2:1;
 for(const s of requested===4?[4,2]:requested===3?[3,2]:requested===2?[2]:[])if(w*s<=2048&&h*s<=2048&&w*h*s*s<=4194304)return s;
 return 1;
}
// Canonical Scale2x: only matching orthogonal neighbours replace corner pixels.
export function scale2x(input,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||input.length!==w*h)throw RangeError("Invalid pixel buffer");
 const out=new Uint32Array(w*h*4),stride=w*2;
 const at=(x,y)=>input[Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x))];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const e=at(x,y),b=at(x,y-1),d=at(x-1,y),f=at(x+1,y),h0=at(x,y+1),i=y*2*stride+x*2;
  const edge=b!==h0&&d!==f;
  out[i]=edge&&d===b?d:e;out[i+1]=edge&&b===f?f:e;
  out[i+stride]=edge&&d===h0?d:e;out[i+stride+1]=edge&&h0===f?f:e;
 }
 return out;
}
// Canonical Scale3x uses the diagonal neighbours to preserve corner continuity.
export function scale3x(input,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||input.length!==w*h)throw RangeError("Invalid pixel buffer");
 const out=new Uint32Array(w*h*9),stride=w*3;
 const at=(x,y)=>input[Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x))];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=at(x-1,y-1),b=at(x,y-1),c=at(x+1,y-1),d=at(x-1,y),e=at(x,y),f=at(x+1,y),g=at(x-1,y+1),h0=at(x,y+1),i=at(x+1,y+1);
  const p=y*3*stride+x*3;
  const edge=b!==h0&&d!==f;
  out[p]=edge&&d===b?d:e;
  out[p+1]=edge&&((d===b&&e!==c)||(b===f&&e!==a))?b:e;
  out[p+2]=edge&&b===f?f:e;
  out[p+stride]=edge&&((d===b&&e!==g)||(d===h0&&e!==a))?d:e;
  out[p+stride+1]=e;
  out[p+stride+2]=edge&&((b===f&&e!==i)||(h0===f&&e!==c))?f:e;
  out[p+2*stride]=edge&&d===h0?d:e;
  out[p+2*stride+1]=edge&&((d===h0&&e!==i)||(h0===f&&e!==g))?h0:e;
  out[p+2*stride+2]=edge&&h0===f?f:e;
 }
 return out;
}
// Mondria Edge: original colour-aware corner interpolation, not HQx or xBRZ.
// RGBA byte order is explicit; alpha boundaries never mix with opaque colours.
function colorDistance(a,b){
 if((a>>>24)!==(b>>>24))return Infinity;
 const r=(a&255)-(b&255),g=((a>>>8)&255)-((b>>>8)&255),bl=((a>>>16)&255)-((b>>>16)&255);
 return 2*r*r+4*g*g+bl*bl;
}
function mixColor(a,b,weight){
 const channel=shift=>Math.round(((a>>>shift)&255)*(1-weight)+((b>>>shift)&255)*weight);
 return (channel(0)|(channel(8)<<8)|(channel(16)<<16)|(a&0xff000000))>>>0;
}
export function edgeScale(input,w,h,scale){
 if(![2,3].includes(scale)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||input.length!==w*h)throw RangeError("Invalid edge filter buffer");
 const out=new Uint32Array(w*h*scale*scale),stride=w*scale;
 const at=(x,y)=>input[Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x))];
 const corners=[[-1,-1],[1,-1],[-1,1],[1,1]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const e=at(x,y),start=y*scale*stride+x*scale;
  for(let yy=0;yy<scale;yy++)out.fill(e,start+yy*stride,start+yy*stride+scale);
  if((e>>>24)!==255)continue;
  for(const [dx,dy] of corners){
   const a=at(x+dx,y),b=at(x,y+dy),diagonal=at(x+dx,y+dy);
   if((a>>>24)!==255||(b>>>24)!==255)continue;
   const agreement=colorDistance(a,b),contrast=Math.min(colorDistance(e,a),colorDistance(e,b));
   if(agreement>900||contrast<1600||agreement*4>=contrast)continue;
   // Require the opposing orthogonal neighbours to support an actual edge.
   if(colorDistance(a,at(x-dx,y))<1600||colorDistance(b,at(x,y-dy))<1600)continue;
   if(colorDistance(e,diagonal)<contrast*.25)continue;
   const colour=mixColor(a,b,.5);
   const xx=dx<0?0:scale-1,yy=dy<0?0:scale-1;
   out[start+yy*stride+xx]=mixColor(e,colour,.75);
   if(scale===3){
    const horizontal=start+yy*stride+1,vertical=start+stride+xx;
    if(out[horizontal]===e)out[horizontal]=mixColor(e,colour,.25);
    if(out[vertical]===e)out[vertical]=mixColor(e,colour,.25);
   }
  }
 }
 return out;
}
export function preserveTileBorder(output,input,w,h,scale){
 const stride=w*scale;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(x!==0&&x!==w-1&&y!==0&&y!==h-1)continue;
  for(let yy=0;yy<scale;yy++)output.fill(input[y*w+x],(y*scale+yy)*stride+x*scale,(y*scale+yy)*stride+(x+1)*scale);
 }
 return output;
}
// Cache isolated frames, never the entire atlas: adjacent animations cannot bleed.
// Bounded lifetime budget also bounds the GPU renderer's texture references.
let cache=new WeakMap();const usedBytes={actor:0,world:0};
let activeFilter=null,frameGeneration=0,frameRevision=0;
export function remasteredFrameRevision(){return frameRevision;}
export function resetFrameCache(){cache=new WeakMap();usedBytes.actor=0;usedBytes.world=0;activeFilter=null;frameGeneration++;frameQueue.length=0;}
export function frameCacheUsage(){return {...usedBytes};}
export function frameWorkerDiagnostics(){return {queued:frameQueue.length,busy:frameBusy};}
const LIMIT={actor:24*1024*1024,world:8*1024*1024};
const frameQueue=[];let frameBusy=false,frameWorker;
const PENDING=Symbol("pending");
function queueFrame(job){
 if(frameQueue.length>=48)return false;
 frameQueue.push(job);if(!frameBusy){frameBusy=true;setTimeout(drainFrames,0);}return true;
}
async function drainFrames(){
 const job=frameQueue.shift();if(!job){frameBusy=false;return;}
 try{
  if(job.generation!==frameGeneration)return;
  const {pixels,w,h,scale,filter,category,doc,frames,key,bucket,bytes}=job;
  let output;
  try{frameWorker??=createPixelWorker();output=await frameWorker.run(pixels,w,h,scale,filter,category);}
  catch{if(job.generation!==frameGeneration)return;output=scalePixels(pixels,w,h,scale,filter,category);}
  if(job.generation!==frameGeneration)return;
  const canvas=doc.createElement("canvas");canvas.width=w*scale;canvas.height=h*scale;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("No canvas");
  const data=ctx.createImageData(canvas.width,canvas.height);data.data.set(new Uint8ClampedArray(output.buffer));ctx.putImageData(data,0,0);
  frames.set(key,canvas);frameRevision++;
 }catch{if(job.generation===frameGeneration){job.frames.set(job.key,null);usedBytes[job.bucket]-=job.bytes;}}
 finally{setTimeout(drainFrames,0);}
}

export function scalePixels(pixels,sw,sh,scale,filter,category="actor"){
 const method=filter.startsWith("hq")?"hq":filter.startsWith("xbr")?"xbr":filter==="edge2x"||filter==="edge3x"?"edge":"scale";
 let output=method==="hq"?hqxPixels(pixels,sw,sh,scale):method==="xbr"?xbrScale(pixels,sw,sh,scale):method==="edge"&&scale!==4?edgeScale(pixels,sw,sh,scale):scale===3?scale3x(pixels,sw,sh):scale2x(pixels,sw,sh);
 if(scale===4&&method!=="xbr"&&method!=="hq")output=scale2x(output,sw*2,sh*2);
 if(category==="terrain")preserveTileBorder(output,pixels,sw,sh,scale);
 return output;
}
export function filterFrame(q,scale,doc,filter="original",category="actor"){
 if(scale!==2&&scale!==3&&scale!==4)return q;
 const {image,sx,sy,sw,sh}=q;
 if(![sx,sy,sw,sh].every(Number.isInteger)||sx<0||sy<0||sw<1||sh<1||sw>256||sh>256)return q;
 const transient=category==="map-block";
 if(!transient&&activeFilter!==filter){resetFrameCache();activeFilter=filter;}
 let frames=cache.get(image);if(!frames){frames=new Map();if(!transient)cache.set(image,frames);}
 const bucket=category==="terrain"||category==="world"||transient?"world":"actor";
 const method=filter.startsWith("hq")?"hq":filter.startsWith("xbr")?"xbr":filter==="edge2x"||filter==="edge3x"?"edge":"scale";
 const key=[sx,sy,sw,sh,scale,method,category].join(":");
 let result=transient?undefined:frames.get(key);
 if(result===PENDING)return q;
 if(result===undefined){
  const bytes=sw*sh*scale*scale*4;
  if(!transient&&usedBytes[bucket]+bytes>LIMIT[bucket])return q;
  try{
   const input=doc.createElement("canvas");input.width=sw;input.height=sh;
   const ctx=input.getContext("2d",{willReadFrequently:true});if(!ctx)return q;
   ctx.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
   const rgba=ctx.getImageData(0,0,sw,sh).data;
   const pixels=new Uint32Array(rgba.buffer,rgba.byteOffset,sw*sh);
   // Normalize invisible RGB to avoid false edges caused by hidden atlas colours.
   for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]===0)pixels[i/4]=0;
   if(!transient&&category!=="portrait"&&typeof globalThis.Worker==="function"&&(method==="hq"||method==="xbr"||method==="edge")){
    if(queueFrame({pixels,w:sw,h:sh,scale,filter,category,doc,frames,key,bucket,bytes,generation:frameGeneration})){
     frames.set(key,PENDING);usedBytes[bucket]+=bytes;
    }
    return q;
   }
   const output=scalePixels(pixels,sw,sh,scale,filter,category);
   result=doc.createElement("canvas");result.width=sw*scale;result.height=sh*scale;
   const dst=result.getContext("2d");if(!dst)return q;
   const data=dst.createImageData(result.width,result.height);
   data.data.set(new Uint8ClampedArray(output.buffer));dst.putImageData(data,0,0);
   if(!transient){usedBytes[bucket]+=bytes;frames.set(key,result);}
  }catch{if(!transient)frames.set(key,null);return q;}
 }
 return result?{...q,image:result,sx:0,sy:0,sw:result.width,sh:result.height}:q;
}

export const GRAPHICS_SETTINGS_KEY="mondria.explorers.settings.v1";
export function readGraphicsFilter(storage){
 try{return normalizeFilter(JSON.parse((storage??localStorage).getItem(GRAPHICS_SETTINGS_KEY)||"{}")?.graphicsFilter);}catch{return "original";}
}
export function writeGraphicsFilter(filter,storage){
 const normalized=normalizeFilter(filter);
 try{const store=storage??localStorage;const saved=JSON.parse(store.getItem(GRAPHICS_SETTINGS_KEY)||"{}");store.setItem(GRAPHICS_SETTINGS_KEY,JSON.stringify({...saved,graphicsFilter:normalized}));}catch{}
 return normalized;
}
export function graphicsFilterLabel(filter){return {original:"Original",scale2x:"Scale2x",scale3x:"Scale3x",scale4x:"Scale4x",edge2x:"Mondria Edge 2x",edge3x:"Mondria Edge 3x",xbr2x:"xBR 2x",xbr3x:"xBR 3x",xbr4x:"xBR 4x",hq2x:"HQ2x",hq3x:"HQ3x",hq4x:"HQ4x",smooth:"Smooth"}[normalizeFilter(filter)];}

export function mapBlocks(w,h,block=64,pad=2){
 if(![w,h,block,pad].every(Number.isInteger)||w<1||h<1||block<1||pad<0)throw RangeError("Invalid map dimensions");
 const result=[];
 for(let y=0;y<h;y+=block)for(let x=0;x<w;x+=block){
  const bw=Math.min(block,w-x),bh=Math.min(block,h-y),sx=Math.max(0,x-pad),sy=Math.max(0,y-pad);
  result.push({x,y,bw,bh,sx,sy,sw:Math.min(w,x+bw+pad)-sx,sh:Math.min(h,y+bh+pad)-sy});
 }
 return result;
}
export function createMapRemaster({doc=document,maxBytes=24*1024*1024,onReady=()=>{},schedule}={}){
 const entries=new Map();let bytes=0,active=null,disposed=false;
 const pixelWorker=createPixelWorker();
 const defer=schedule??(fn=>{const win=doc.defaultView;if(win?.requestIdleCallback)win.requestIdleCallback(fn,{timeout:100});else setTimeout(fn,0);});
 function remove(source){const entry=entries.get(source);if(!entry)return;entries.delete(source);bytes-=entry.bytes;if(active===entry)active=null;}
 function get(source,filter){
  if(disposed||!source)return undefined;
  const w=source.naturalWidth??source.width,h=source.naturalHeight??source.height;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)return undefined;
  const scale=sceneScale(filter,w,h);
  if(scale===1)return undefined;
  let entry=entries.get(source);
  if(entry&&entry.filter===filter&&entry.scale===scale){
   entries.delete(source);entries.set(source,entry);
   return entry.ready?entry:undefined;
  }
  if(entry)remove(source);
  if(active)return undefined; // one outstanding job, no animation-frame backlog
  const cost=w*h*scale*scale*4;
  if(cost>maxBytes)return undefined;
  while(bytes+cost>maxBytes&&entries.size)remove(entries.keys().next().value);
  const canvas=doc.createElement("canvas");canvas.width=w*scale;canvas.height=h*scale;
  const ctx=canvas.getContext("2d");if(!ctx)return undefined;
  entry={source,filter,scale,canvas,bytes:cost,ready:false};entries.set(source,entry);bytes+=cost;active=entry;
  const blocks=mapBlocks(w,h);let index=0;
  async function work(){
   if(disposed||entries.get(source)!==entry)return;
   try{
    const b=blocks[index++];let q;
    const sourceQuad={image:source,sx:b.sx,sy:b.sy,sw:b.sw,sh:b.sh};
    try{
     const input=doc.createElement("canvas");input.width=b.sw;input.height=b.sh;
     const read=input.getContext("2d",{willReadFrequently:true});if(!read)throw Error("No canvas");
     read.drawImage(source,b.sx,b.sy,b.sw,b.sh,0,0,b.sw,b.sh);
     const rgba=read.getImageData(0,0,b.sw,b.sh).data;
     const output=await pixelWorker.run(new Uint32Array(rgba.buffer,rgba.byteOffset,b.sw*b.sh),b.sw,b.sh,scale,filter,"map-block");
     if(disposed||entries.get(source)!==entry)return;
     const image=doc.createElement("canvas");image.width=b.sw*scale;image.height=b.sh*scale;
     const dst=image.getContext("2d");if(!dst)throw Error("No canvas");
     const data=dst.createImageData(image.width,image.height);data.data.set(new Uint8ClampedArray(output.buffer));dst.putImageData(data,0,0);
     q={image,sx:0,sy:0,sw:image.width,sh:image.height};
    }catch{
     if(disposed||entries.get(source)!==entry)return;
     q=filterFrame(sourceQuad,scale,doc,filter,"map-block");
    }
    const factor=q.sw/b.sw;
    ctx.imageSmoothingEnabled=false;ctx.drawImage(q.image,q.sx+(b.x-b.sx)*factor,q.sy+(b.y-b.sy)*factor,b.bw*factor,b.bh*factor,b.x*scale,b.y*scale,b.bw*scale,b.bh*scale);
    if(index<blocks.length)defer(work);else{entry.ready=true;active=null;onReady();}
   }catch{remove(source);}
  }
  defer(work);return undefined;
 }
 return {get,clear(){for(const key of entries.keys())remove(key);},dispose(){disposed=true;pixelWorker.dispose();for(const key of entries.keys())remove(key);},get bytes(){return bytes;}};
}

// Original xBR kernels; alpha scaling disabled to preserve sprite silhouettes.
export function xbrScale(input,w,h,scale){
 if(![2,3,4].includes(scale)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||input.length!==w*h)throw RangeError("Invalid xBR buffer");
 return ({2:xbr2x,3:xbr3x,4:xbr4x})[scale](input,w,h,{blendColors:true,scaleAlpha:false});
}

export {hqxPixels};

 // A single bounded worker per map processor; unsupported browsers keep the synchronous path.
export function createPixelWorker(WorkerClass=globalThis.Worker){
 let worker=null,pending=null,serial=0,disabled=false;
 function fail(){
  disabled=true;worker?.terminate();worker=null;
  if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(Error("Remaster worker unavailable"));}
 }
 function run(pixels,w,h,scale,filter,category){
  if(disabled||!WorkerClass||pending)return Promise.reject(Error("Remaster worker unavailable or busy"));
  try{
   if(!worker){
    worker=new WorkerClass(new URL("./remaster-worker.mjs",import.meta.url),{type:"module"});
    worker.onerror=fail;worker.onmessageerror=fail;
    worker.onmessage=({data})=>{
     if(!pending||data.id!==pending.id)return;
     const p=pending;pending=null;clearTimeout(p.timer);
     if(data.error||!(data.buffer instanceof ArrayBuffer)||data.buffer.byteLength!==p.bytes)p.reject(Error(data.error??"Invalid worker response"));
     else p.resolve(new Uint32Array(data.buffer));
    };
   }
   return new Promise((resolve,reject)=>{
    const id=++serial,timer=setTimeout(fail,10000);
    pending={id,resolve,reject,timer,bytes:w*h*scale*scale*4};
    try{const buffer=pixels.slice().buffer;worker.postMessage({id,w,h,scale,filter,category,buffer},[buffer]);}catch{fail();}
   });
  }catch(error){fail();return Promise.reject(error);}
 }
 return {run,dispose:fail};
}
