#!/usr/bin/env node
/** Local-only browser preview; does not connect to Mondria production sessions. */
import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const PREVIEW_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mondria · Vista local PMDO</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#101d25;color:#f6e7bc;font:15px system-ui,sans-serif;display:grid;grid-template-rows:auto 1fr auto}
header,footer{padding:12px 18px;background:#182b32}header{display:flex;gap:15px;align-items:center;flex-wrap:wrap}h1{font-size:18px;margin:0}main{display:grid;place-items:center;min-height:0;overflow:auto;padding:16px}
canvas{image-rendering:pixelated;max-width:100%;max-height:calc(100vh - 185px);height:auto;background:#24422f;border:2px solid #a98857;box-shadow:0 10px 36px #0008}
button,select{background:#294b48;color:#fff1ce;border:1px solid #b99860;padding:7px 12px;border-radius:5px;cursor:pointer}
footer{line-height:1.6}#error{color:#ffb9aa}#status{font-weight:600}
</style></head><body>
<header><h1>Mondria · Vista local de mapas PMDO</h1><label>Mapa <select id="map"></select></label><button id="collision">Colisiones: ocultas</button><span id="status"></span></header>
<main><canvas id="stage" aria-label="Escenario PMDO local"></canvas></main>
<footer>WASD o flechas: caminar · E: transición cercana · Los marcadores amarillos indican salidas · Esta vista es local y no representa la sesión multijugador. <span id="error" role="alert"></span></footer>
<script type="module">
const $=id=>document.getElementById(id);
const canvas=$('stage'),ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
let manifest,maps,links=[],state=null,collisions=false,ticks=0;
const sourceMarkers={West_Exit:'entrance_west',East_Exit:'entrance_east',Hut_Entrance:'entrance_hut',South_Exit:'entrance_south'};
async function json(path){const response=await fetch('/data/'+path);if(!response.ok)throw Error('No se encuentra '+path);return response.json()}
async function load(id,arrival){
 const entry=manifest.maps.find(m=>m.id===id);if(!entry)throw Error('Mapa no incluido: '+id);
 const [terrain,plan,markers]=await Promise.all([json(id+'.terrain.json'),json(id+'.render-plan.json'),json(id+'.markers.json').catch(()=>({entryMarkers:[]}))]);
 if(terrain.id!==id||plan.id!==id||terrain.tags.length!==terrain.width*terrain.height)throw Error('Datos incompatibles del mapa');
 const atlases={};for(const [name,resource] of Object.entries(entry.atlases)){
  if(resource.file!=='atlases/'+name+'.png'||!/^[\\w.-]+$/.test(name))throw Error('Atlas inválido');
  const image=new Image();image.src='/data/'+resource.file;await image.decode();atlases[name]=image;
 }
 const center=markers.entryMarkers.find(m=>m.id==='entrance_center')||markers.entryMarkers[0]||{x:1,y:1};
 const spawn=arrival||center;if(terrain.tags[spawn.y*terrain.width+spawn.x]!==0)throw Error('Entrada bloqueada');
 state={id,terrain,plan,markers,atlases,player:{x:spawn.x,y:spawn.y}};
 canvas.width=terrain.width*8;canvas.height=terrain.height*8;$('map').value=id;
}
function draw(){
 if(!state)return;const {terrain,plan,atlases,player,markers}=state;ctx.clearRect(0,0,canvas.width,canvas.height);
 const size=plan.cellSize;
 for(const layer of [...plan.layers].sort((a,b)=>a.order-b.order))if(layer.visible)
  for(const cell of layer.cells){const index=Math.floor(ticks/(cell.frameLength||1))%cell.frames.length;
   const frame=cell.frames[index];ctx.drawImage(atlases[frame.sheet],frame.tx*size,frame.ty*size,size,size,cell.x,cell.y,size,size)}
 if(collisions){ctx.fillStyle='#d9373577';for(let y=0;y<terrain.height;y++)for(let x=0;x<terrain.width;x++)
  if(terrain.tags[y*terrain.width+x]!==0)ctx.fillRect(x*8,y*8,8,8)}
 for(const marker of markers.entryMarkers){ctx.strokeStyle='#ffe078';ctx.lineWidth=1;ctx.strokeRect(marker.x*8+.5,marker.y*8+.5,7,7)}
 ctx.fillStyle='#1c3850';ctx.beginPath();ctx.arc(player.x*8+4,player.y*8+5,5,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#fff2c1';ctx.beginPath();ctx.arc(player.x*8+4,player.y*8+3,4,0,Math.PI*2);ctx.fill();
 $('status').textContent=state.id+' · '+player.x+','+player.y;
 ticks++;requestAnimationFrame(draw);
}
function walk(dx,dy){if(!state)return;const {terrain,player}=state;const x=player.x+dx,y=player.y+dy;
 if(x>=0&&y>=0&&x<terrain.width&&y<terrain.height&&terrain.tags[y*terrain.width+x]===0){player.x=x;player.y=y}}
async function portal(){if(!state)return;for(const link of links){if(link.from!==state.id)continue;
 const marker=state.markers.entryMarkers.find(m=>m.id===sourceMarkers[link.portal]);
 if(marker&&Math.max(Math.abs(marker.x-state.player.x),Math.abs(marker.y-state.player.y))<=1){await load(link.to,link.arrival);return}}
 $('error').textContent='Acércate a una entrada conectada';}
window.addEventListener('keydown',async event=>{const move={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
 if(move[event.code]){event.preventDefault();walk(...move[event.code])}else if(event.code==='KeyE'){
  event.preventDefault();try{await portal()}catch(error){$('error').textContent=error.message}}});
$('collision').onclick=()=>{collisions=!collisions;$('collision').textContent='Colisiones: '+(collisions?'visibles':'ocultas')};
try{manifest=await json('manifest.json');links=(await json('ground-links.json').catch(()=>({links:[]}))).links||[];
 for(const m of manifest.maps){const option=document.createElement('option');option.value=m.id;option.textContent=m.id;$('map').append(option)}
 $('map').onchange=()=>load($('map').value).catch(error=>$('error').textContent=error.message);
 await load(manifest.maps[0].id);requestAnimationFrame(draw)}catch(error){$('error').textContent=error.message}
</script></body></html>`;

export function createPreviewServer(packageRoot) {
  const root=resolve(packageRoot);
  if(!existsSync(join(root,'manifest.json')))throw new Error('Missing packaged manifest.json');
  return createServer((req,res)=>{
    const path=req.url?.split('?')[0]||'/';
    if(path==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end(PREVIEW_HTML);return;
    }
    if(!/^\/data\/(?:[a-zA-Z0-9_-]+\.\w+\.json|ground-links\.json|manifest\.json|atlases\/[\w.-]+\.png)$/.test(path)){
      res.writeHead(404);res.end();return;
    }
    const file=join(root,path.slice('/data/'.length));
    try{
      const body=readFileSync(file);
      res.writeHead(200,{'Content-Type':extname(file)==='.png'?'image/png':'application/json','Cache-Control':'no-store'});
      res.end(body);
    }catch{res.writeHead(404);res.end()}
  });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==3){process.stderr.write('Usage: node preview-pmdo-ground.mjs <local-pack-directory>\n');process.exitCode=1}
  else try{const server=createPreviewServer(process.argv[2]);server.listen(0,'127.0.0.1',()=>{
    const address=server.address();process.stdout.write(`PMDO local preview: http://127.0.0.1:${address.port}/\n`);
  });}catch(error){process.stderr.write(`${error.message}\n`);process.exitCode=1}
}
