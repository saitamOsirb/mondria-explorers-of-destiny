import {loadExplorersSettings,type ExplorersGraphicsFilter} from "./explorers-settings.js";
type Frame={image:HTMLImageElement|HTMLCanvasElement;sx:number;sy:number;sw:number;sh:number};
type Runtime={sceneScale:(filter:string,w:number,h:number)=>number;filterFrame:(q:Frame,scale:number,doc:Document,filter?:string,category?:string)=>Frame};
let runtime:Runtime|undefined;
let selected=loadExplorersSettings().graphicsFilter;
let loading=false;
let revision=0;
export function graphicsRevision():number{return revision;}
function ensureRuntime():void{
 if(loading)return;loading=true;
 const url="/dungeon/awakening/sprite-remaster.mjs";
 void import(/* @vite-ignore */ url).then((module:Runtime)=>{runtime=module;revision++;}).catch(()=>{loading=false;});
}
export function setGraphicsFilter(filter:ExplorersGraphicsFilter):void{
 if(selected!==filter)revision++;
 selected=filter;if(typeof document!=="undefined")document.dispatchEvent(new CustomEvent("mondria:graphics-filter",{detail:filter}));if(filter==="scale2x"||filter==="scale3x"||filter==="scale4x"||filter==="edge2x"||filter==="edge3x")ensureRuntime();
}
export function currentGraphicsFilter():ExplorersGraphicsFilter{return selected;}
export function remasterScale(filter:ExplorersGraphicsFilter,w:number,h:number):number{return runtime?.sceneScale(filter,w,h)??1;}
export function prepareRemasteredCanvas(ctx:CanvasRenderingContext2D,w:number,h:number,filter:ExplorersGraphicsFilter):number{
 const scale=remasterScale(filter,w,h);
 const canvas=ctx.canvas;
 if(canvas.width!==w*scale)canvas.width=w*scale;
 if(canvas.height!==h*scale)canvas.height=h*scale;
 ctx.setTransform(scale,0,0,scale,0,0);
 ctx.imageSmoothingEnabled=false;
 canvas.style.imageRendering=filter==="smooth"?"auto":"pixelated";
 return scale;
}
export function drawRemasteredActor(ctx:CanvasRenderingContext2D,scale:number,image:Frame["image"],sx:number,sy:number,sw:number,sh:number,x:number,y:number,w:number,h:number):void{
 const frame=runtime?.filterFrame({image,sx,sy,sw,sh},scale,ctx.canvas.ownerDocument,selected)??{image,sx,sy,sw,sh};
 ctx.drawImage(frame.image,frame.sx,frame.sy,frame.sw,frame.sh,x,y,w,h);
}
setGraphicsFilter(selected);

type MapSource=HTMLImageElement|HTMLCanvasElement;
type MapEntry={filter:ExplorersGraphicsFilter;scale:number;canvas:HTMLCanvasElement;ready:boolean};
const maps=new WeakMap<MapSource,MapEntry>();
let mapRevision=0;
export function remasteredMapRevision():number{return mapRevision;}
export function remasteredMap(source:MapSource,filter=currentGraphicsFilter()):MapEntry|undefined{
 if(!runtime||filter==="original"||filter==="smooth")return undefined;
 const w="naturalWidth" in source?source.naturalWidth:source.width,h="naturalHeight" in source?source.naturalHeight:source.height;
 if(w<1||h<1)return undefined;
 const scale=remasterScale(filter,w,h);if(scale===1)return undefined;
 const old=maps.get(source);if(old?.filter===filter&&old.scale===scale)return old.ready?old:undefined;
 const doc=source.ownerDocument,canvas=doc.createElement("canvas");canvas.width=w*scale;canvas.height=h*scale;
 const ctx=canvas.getContext("2d");if(!ctx)return undefined;
 const entry={filter,scale,canvas,ready:false};maps.set(source,entry);
 const block=64;let x=0,y=0;
 const schedule=(fn:()=>void)=>{const win=doc.defaultView;if(win&&"requestIdleCallback" in win)win.requestIdleCallback(fn,{timeout:150});else setTimeout(fn,0);};
 function work():void{
  if(maps.get(source)!==entry||currentGraphicsFilter()!==filter){if(maps.get(source)===entry)maps.delete(source);return;}
  const bw=Math.min(block,w-x),bh=Math.min(block,h-y);
  // Two native pixels of overlap allow both passes of Scale4x to see neighbours.
  const sx=Math.max(0,x-2),sy=Math.max(0,y-2),sw=Math.min(w,x+bw+2)-sx,sh=Math.min(h,y+bh+2)-sy;
  const q=runtime!.filterFrame({image:source,sx,sy,sw,sh},scale,doc,filter,"world");
  const factor=q.sw/sw;
  ctx!.imageSmoothingEnabled=false;
  ctx!.drawImage(q.image,q.sx+(x-sx)*factor,q.sy+(y-sy)*factor,bw*factor,bh*factor,x*scale,y*scale,bw*scale,bh*scale);
  x+=block;if(x>=w){x=0;y+=block;}
  if(y<h)schedule(work);else{entry.ready=true;mapRevision++;}
 }
 schedule(work);return undefined;
}
export function drawRemasteredMap(ctx:CanvasRenderingContext2D,source:MapSource,sx:number,sy:number,sw:number,sh:number,x:number,y:number,w:number,h:number):void{
 const entry=remasteredMap(source);
 if(entry){const s=entry.scale;ctx.drawImage(entry.canvas,sx*s,sy*s,sw*s,sh*s,x,y,w,h);}
 else ctx.drawImage(source,sx,sy,sw,sh,x,y,w,h);
}
