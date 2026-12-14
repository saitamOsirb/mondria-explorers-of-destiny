// Presentation-only pixel filters. Source sheets and logical coordinates remain unchanged.
export const GRAPHICS_FILTERS=Object.freeze(["original","scale2x","scale4x","smooth"]);
export function normalizeFilter(value){return GRAPHICS_FILTERS.includes(value)?value:"original";}
export function sceneScale(filter,w,h){
 const requested=filter==="scale4x"?4:filter==="scale2x"?2:1;
 for(let s=requested;s>1;s/=2)if(w*s<=2048&&h*s<=2048&&w*h*s*s<=4194304)return s;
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
// Cache isolated frames, never the entire atlas: adjacent animations cannot bleed.
// Bounded lifetime budget also bounds the GPU renderer's texture references.
const cache=new WeakMap();let usedBytes=0;
const LIMIT=24*1024*1024;
export function filterFrame(q,scale,doc){
 if(scale!==2&&scale!==4)return q;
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
   let output=scale2x(pixels,sw,sh);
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
