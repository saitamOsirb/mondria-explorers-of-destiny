// Presentation-only pixel filters. Source sheets and logical coordinates remain unchanged.
export const GRAPHICS_FILTERS=Object.freeze(["original","scale2x","scale3x","scale4x","smooth"]);
export function normalizeFilter(value){return GRAPHICS_FILTERS.includes(value)?value:"original";}
export function sceneScale(filter,w,h){
 const requested=filter==="scale4x"?4:filter==="scale3x"?3:filter==="scale2x"?2:1;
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
// Cache isolated frames, never the entire atlas: adjacent animations cannot bleed.
// Bounded lifetime budget also bounds the GPU renderer's texture references.
const cache=new WeakMap();let usedBytes=0;
const LIMIT=24*1024*1024;
export function filterFrame(q,scale,doc){
 if(scale!==2&&scale!==3&&scale!==4)return q;
 const {image,sx,sy,sw,sh}=q;
 if(![sx,sy,sw,sh].every(Number.isInteger)||sx<0||sy<0||sw<1||sh<1||sw>256||sh>256)return q;
 let frames=cache.get(image);if(!frames){frames=new Map();cache.set(image,frames);}
 const key=[sx,sy,sw,sh,scale].join(":");
 let result=frames.get(key);
 if(result===undefined){
  const bytes=sw*sh*scale*scale*4;
  if(usedBytes+bytes>LIMIT)return q;
  try{
   const input=doc.createElement("canvas");input.width=sw;input.height=sh;
   const ctx=input.getContext("2d",{willReadFrequently:true});if(!ctx)return q;
   ctx.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
   const rgba=ctx.getImageData(0,0,sw,sh).data;
   const pixels=new Uint32Array(rgba.buffer,rgba.byteOffset,sw*sh);
   // Normalize invisible RGB to avoid false edges caused by hidden atlas colours.
   for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]===0)pixels[i/4]=0;
   let output=scale===3?scale3x(pixels,sw,sh):scale2x(pixels,sw,sh);
   if(scale===4)output=scale2x(output,sw*2,sh*2);
   result=doc.createElement("canvas");result.width=sw*scale;result.height=sh*scale;
   const dst=result.getContext("2d");if(!dst)return q;
   const data=dst.createImageData(result.width,result.height);
   data.data.set(new Uint8ClampedArray(output.buffer));dst.putImageData(data,0,0);
   usedBytes+=bytes;frames.set(key,result);
  }catch{frames.set(key,null);return q;}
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
export function graphicsFilterLabel(filter){return {original:"Original",scale2x:"Scale2x",scale3x:"Scale3x",scale4x:"Scale4x",smooth:"Smooth"}[normalizeFilter(filter)];}
