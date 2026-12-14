import {GRAPHICS_FILTERS,graphicsFilterLabel,sceneScale,scalePixels,createPixelWorker} from "../dungeon/awakening/sprite-remaster.mjs";
const $=id=>document.getElementById(id);
const lang=new URLSearchParams(location.search).get("lang")||"es";
const tr=(es,en,pt)=>lang==="en"?en:lang==="pt-BR"?pt:es;
document.documentElement.lang=lang==="pt-BR"?"pt-BR":lang==="en"?"en":"es";
const labels={intro:tr("Compara filtros sobre la misma imagen. Puedes cargar un sprite local; no se envía a ningún servidor.","Compare filters on the same image. Local sprites are never uploaded.","Compare filtros na mesma imagem. Sprites locais não são enviados."),"sample-label":tr("Imagen local (opcional)","Local image (optional)","Imagem local (opcional)"),"left-label":tr("Referencia","Reference","Referência"),"right-label":tr("Comparación","Comparison","Comparação"),benchmark:tr("Medir filtros","Benchmark filters","Medir filtros"),cancel:tr("Cancelar","Cancel","Cancelar"),"results-title":tr("Tiempos de procesamiento","Processing times","Tempos de processamento"),"filter-col":tr("Filtro","Filter","Filtro"),"size-col":tr("Salida RGBA","RGBA output","Saída RGBA"),note:tr("La medición incluye el transporte al Worker cuando está disponible, no mide FPS ni VRAM. Los tiempos varían según el equipo. La configuración del juego no se modifica.","Timing includes worker transport when available; it does not measure FPS or VRAM. Game settings are unchanged.","O tempo inclui transporte ao Worker quando disponível; não mede FPS ou VRAM. As configurações do jogo não mudam.")};
for(const [id,value] of Object.entries(labels))$(id).textContent=value;
for(const id of ["left","right"])for(const filter of GRAPHICS_FILTERS){const option=document.createElement("option");option.value=filter;option.textContent=graphicsFilterLabel(filter);$(id).append(option);}
$("left").value="original";$("right").value="xbr3x";
let source=sample(),revision=0,benchmarkRun=0,running=false;
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
function sample(){
 const canvas=document.createElement("canvas");canvas.width=48;canvas.height=48;const ctx=canvas.getContext("2d");
 // Synthetic sprite with diagonal edges, transparency, outlines and a colour ramp.
 ctx.fillStyle="#263350";ctx.fillRect(10,15,28,22);ctx.fillRect(15,10,18,32);
 ctx.fillStyle="#587b9d";ctx.fillRect(12,16,24,19);ctx.fillRect(17,12,14,28);
 ctx.fillStyle="#91c6d3";for(let i=0;i<10;i++)ctx.fillRect(16+i,13+i,9,2);
 ctx.fillStyle="#f6d483";ctx.fillRect(14,20,7,7);ctx.fillRect(27,20,7,7);
 ctx.fillStyle="#172038";ctx.fillRect(17,22,3,4);ctx.fillRect(28,22,3,4);
 return {w:48,h:48,pixels:new Uint32Array(ctx.getImageData(0,0,48,48).data.buffer)};
}
function put(canvas,pixels,w,h,filter){canvas.width=w;canvas.height=h;canvas.style.imageRendering=filter==="smooth"?"auto":"pixelated";const ctx=canvas.getContext("2d");const data=ctx.createImageData(w,h);data.data.set(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength));ctx.putImageData(data,0,0);}
async function process(input,filter,worker){
 const scale=sceneScale(filter,input.w,input.h);
 if(scale===1)return {scale,pixels:input.pixels,mode:"native"};
 const args=[input.pixels,input.w,input.h,scale,filter,"actor"];
 try{return {scale,pixels:await worker.run(...args),mode:"worker"};}catch{return {scale,pixels:scalePixels(...args),mode:"cpu"};}
}
async function preview(){
 const id=++revision,input=source,worker=createPixelWorker();
 try{for(const side of ["left","right"]){const filter=$(side).value;const output=await process(input,filter,worker);if(id!==revision)return;put($(side+"-canvas"),output.pixels,input.w*output.scale,input.h*output.scale,filter);$(side+"-name").textContent=graphicsFilterLabel(filter);$(side+"-info").textContent=input.w*output.scale+" × "+input.h*output.scale+" px";}}
 finally{worker.dispose();}
}
for(const id of ["left","right"])$(id).addEventListener("change",()=>void preview());
$("file").addEventListener("change",async()=>{
 const file=$("file").files?.[0];if(!file)return;
 if(file.size>8*1024*1024){$("status").textContent=tr("Máximo 8 MiB.","Maximum 8 MiB.","Máximo 8 MiB.");return;}
 try{const img=await createImageBitmap(file);try{if(img.width>256||img.height>256)throw Error("256 × 256");const canvas=document.createElement("canvas");canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0);source={w:img.width,h:img.height,pixels:new Uint32Array(ctx.getImageData(0,0,img.width,img.height).data.buffer)};}finally{img.close();}benchmarkRun++;await preview();}
 catch{$("status").textContent=tr("Imagen no válida o superior a 256 × 256.","Invalid image or larger than 256 × 256.","Imagem inválida ou maior que 256 × 256.");}
});
$("cancel").onclick=()=>{benchmarkRun++;$("status").textContent=tr("Cancelando…","Cancelling…","Cancelando…");};
$("benchmark").onclick=async()=>{
 if(running)return;running=true;const run=++benchmarkRun,input=source,worker=createPixelWorker();
 $("benchmark").disabled=true;$("cancel").disabled=false;$("results").replaceChildren();
 try{
  for(const filter of GRAPHICS_FILTERS){
   if(run!==benchmarkRun)break;
   $("status").textContent=graphicsFilterLabel(filter);
   await process(input,filter,worker); // warmup
   const times=[];let output;
   for(let i=0;i<7;i++){if(run!==benchmarkRun)break;await yieldTask();const start=performance.now();output=await process(input,filter,worker);times.push(performance.now()-start);}
   if(run!==benchmarkRun||!output)break;
   times.sort((a,b)=>a-b);const row=document.createElement("tr");
   for(const value of [graphicsFilterLabel(filter)+" ("+output.mode+")",times[3].toFixed(2),times[Math.ceil(times.length*.95)-1].toFixed(2),(output.pixels.byteLength/1024).toFixed(1)+" KiB"]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}
   $("results").append(row);
  }
  $("status").textContent=run===benchmarkRun?tr("Medición terminada.","Benchmark complete.","Medição concluída."):tr("Medición cancelada.","Benchmark cancelled.","Medição cancelada.");
 }finally{worker.dispose();running=false;$("benchmark").disabled=false;$("cancel").disabled=true;}
};
void preview();
