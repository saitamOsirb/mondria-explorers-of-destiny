import {loadExplorersSettings,type ExplorersGraphicsFilter} from "./explorers-settings.js";
type Frame={image:HTMLImageElement|HTMLCanvasElement;sx:number;sy:number;sw:number;sh:number};
type Runtime={sceneScale:(filter:string,w:number,h:number)=>number;filterFrame:(q:Frame,scale:number,doc:Document,filter?:string)=>Frame};
let runtime:Runtime|undefined;
let selected=loadExplorersSettings().graphicsFilter;
let loading=false;
function ensureRuntime():void{
 if(loading)return;loading=true;
 const url="/dungeon/awakening/sprite-remaster.mjs";
 void import(/* @vite-ignore */ url).then((module:Runtime)=>{runtime=module;}).catch(()=>{loading=false;});
}
export function setGraphicsFilter(filter:ExplorersGraphicsFilter):void{
 selected=filter;if(filter==="scale2x"||filter==="scale3x"||filter==="scale4x"||filter==="edge2x"||filter==="edge3x")ensureRuntime();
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
