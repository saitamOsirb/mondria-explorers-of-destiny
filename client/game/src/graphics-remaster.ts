import {loadExplorersSettings,type ExplorersGraphicsFilter} from "./explorers-settings.js";
type Frame={image:HTMLImageElement|HTMLCanvasElement;sx:number;sy:number;sw:number;sh:number};
type MapSource=HTMLImageElement|HTMLCanvasElement;
type MapEntry={filter:ExplorersGraphicsFilter;scale:number;canvas:HTMLCanvasElement;ready:boolean};
type MapProcessor={get:(source:MapSource,filter:ExplorersGraphicsFilter)=>MapEntry|undefined;clear:()=>void};
type Runtime={remasteredFrameRevision:()=>number;createMapRemaster:(options:{doc:Document;onReady:()=>void})=>MapProcessor;sceneScale:(filter:string,w:number,h:number)=>number;filterFrame:(q:Frame,scale:number,doc:Document,filter?:string,category?:string)=>Frame};
let runtime:Runtime|undefined;
let mapProcessor:MapProcessor|undefined;
let mapRevision=0;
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
 if(selected!==filter){revision++;mapProcessor?.clear();}
 selected=filter;if(typeof document!=="undefined")document.dispatchEvent(new CustomEvent("mondria:graphics-filter",{detail:filter}));if(filter==="scale2x"||filter==="scale3x"||filter==="scale4x"||filter==="edge2x"||filter==="edge3x"||filter==="xbr2x"||filter==="xbr3x"||filter==="xbr4x"||filter==="hq2x"||filter==="hq3x"||filter==="hq4x")ensureRuntime();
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

export function remasteredMapRevision():number{return mapRevision+(runtime?.remasteredFrameRevision()??0);}
export function remasteredMap(source:MapSource,filter=currentGraphicsFilter()):MapEntry|undefined{
 if(!runtime)return undefined;
 mapProcessor??=runtime.createMapRemaster({doc:source.ownerDocument,onReady:()=>{mapRevision++;}});
 return mapProcessor.get(source,filter);
}
export function drawRemasteredMap(ctx:CanvasRenderingContext2D,source:MapSource,sx:number,sy:number,sw:number,sh:number,x:number,y:number,w:number,h:number):void{
 const entry=remasteredMap(source);
 if(entry){const s=entry.scale;ctx.drawImage(entry.canvas,sx*s,sy*s,sw*s,sh*s,x,y,w,h);}
 else ctx.drawImage(source,sx,sy,sw,sh,x,y,w,h);
}
