import {scalePixels,normalizeFilter} from "./sprite-remaster.mjs";
self.onmessage=({data:m})=>{
 try{
  if(![2,3,4].includes(m.scale)||!Number.isInteger(m.w)||!Number.isInteger(m.h)||m.w<1||m.h<1||m.w>256||m.h>256||m.buffer.byteLength!==m.w*m.h*4)throw Error("Invalid remaster job");
  const pixels=new Uint32Array(m.buffer);
  for(let i=0;i<pixels.length;i++)if((pixels[i]>>>24)===0)pixels[i]=0;
  const out=scalePixels(pixels,m.w,m.h,m.scale,normalizeFilter(m.filter),m.category);
  self.postMessage({id:m.id,buffer:out.buffer},[out.buffer]);
 }catch(error){self.postMessage({id:m.id,error:String(error?.message??error)});}
};
