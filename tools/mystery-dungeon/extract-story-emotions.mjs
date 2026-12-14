// Owner-local efob001 effects. Verified B24P archive and effect-table signature.
import {findSweatArchive,findSweatEffectRow} from "./inspect-reunion-sweat.mjs";
import {verifyEuropeanRedRom,gbaPointerOffset} from "./red-rom-reader.mjs";
import {encodeGroundPng} from "./ground-background-renderer.mjs";
const shapes=[[[8,8],[16,16],[32,32],[64,64]],[[16,8],[32,8],[32,16],[64,32]],[[8,16],[8,32],[16,32],[32,64]]];
const specs={88:{group:0,palette:0,loop:false,poses:[0,1,2,3,4,3,2,1,0],ticks:[1,1,1,2,2,4,4,4,4]},89:{group:1,palette:0,loop:false,poses:[5,6,7,8,9,10,11,12,13,14],ticks:Array(10).fill(4)},92:{group:4,palette:0,loop:false,poses:[20,20,21,21,21],ticks:[7,7,7,7,20]},93:{group:5,palette:11,loop:true,poses:[22,23,24,23],ticks:[6,6,6,2]}};
export function decodeStoryEmotions(rom){
 verifyEuropeanRedRom(rom);
 const {root}=findSweatArchive(rom),effectRow=findSweatEffectRow(rom);
 const ptr=at=>{const p=gbaPointerOffset(rom.readUInt32LE(at),rom.length);if(p===null)throw Error("Invalid effect pointer");return p;};
 const poses=ptr(root),animations=ptr(root+4),tiles=ptr(root+20),palette=ptr(root+24),tileCount=rom.readUInt32LE(root+28);
 if(tileCount!==206||rom.readUInt32LE(root+8)!==12)throw Error("Unexpected efob001 layout");
 const addresses=Array.from({length:40},(_,i)=>ptr(poses+i*4));
 const results=[];
 for(const [key,spec] of Object.entries(specs)){
  const id=Number(key);
  try{
   const row=effectRow+(id-92)*36;
   if(rom.readInt32LE(row)!==2||rom.readInt32LE(row+4)!==1||rom.readInt32LE(row+8)!==spec.palette||rom.readInt32LE(row+12)!==spec.group||Boolean(rom[row+33])!==spec.loop)throw Error("Effect binding mismatch");
   const seq=ptr(ptr(animations+spec.group*4)),frames=[];
   for(let i=0;i<spec.poses.length;i++){
    const at=seq+i*12,ticks=rom[at],pose=rom.readInt16LE(at+2);
    if(ticks!==spec.ticks[i]||pose!==spec.poses[i])throw Error("Unexpected native frame sequence");
    const x=rom.readInt16LE(at+4),y=rom.readInt16LE(at+6),parts=[];
    const start=addresses[pose],end=Math.min(...addresses.filter(p=>p>start));
    for(let j=0;j<32;j++){
     const p=start+j*10;if(p>=end)break;
     if(p+10>end)throw Error("Unaligned native pose");
     const sprite=rom.readInt16LE(p),marker=rom.readUInt16LE(p+2);
     if(sprite===-1&&marker===65535)break;
     const a=rom.readUInt16LE(p+4),v=rom.readUInt16LE(p+6),w=rom.readUInt16LE(p+8);
     const shape=shapes[a>>>14]?.[v>>>14],tile=w&1023;
     if(sprite!==-1||marker!==0||!shape||tile+shape[0]*shape[1]/64>tileCount)throw Error("Unsupported effect pose "+pose);
     parts.push({x:(v&511)-256+x,y:(a&1023)-512+y,width:shape[0],height:shape[1],tile,flipX:!!(v&4096),flipY:!!(v&8192)});
    }
    if(!parts.length)throw Error("Empty effect pose");
    frames.push({ticks,parts});
   }
   if(rom[seq+frames.length*12]!==0)throw Error("Missing sequence terminator");
   const all=frames.flatMap(f=>f.parts),minX=Math.min(0,...all.map(p=>p.x)),minY=Math.min(0,...all.map(p=>p.y)),maxX=Math.max(1,...all.map(p=>p.x+p.width)),maxY=Math.max(1,...all.map(p=>p.y+p.height));
   const width=maxX-minX,height=maxY-minY,sheetWidth=width*frames.length,rgba=Buffer.alloc(sheetWidth*height*4);
   frames.forEach((f,i)=>{for(const p of [...f.parts].reverse())for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++){
    const sx=p.flipX?p.width-1-x:x,sy=p.flipY?p.height-1-y:y;
    const at=tiles+(p.tile+Math.floor(sy/8)*(p.width/8)+Math.floor(sx/8))*32+(sy%8)*4+Math.floor(sx%8/2);
    const c=(rom[at]>>((sx%2)*4))&15;if(!c)continue;
    const dest=((p.y-minY+y)*sheetWidth+i*width+p.x-minX+x)*4;
    rgba[dest]=rom[palette+c*4];rgba[dest+1]=rom[palette+c*4+1];rgba[dest+2]=rom[palette+c*4+2];rgba[dest+3]=255;
   }});
   if(!rgba.some((v,i)=>i%4===3&&v))throw Error("Empty effect pixels");
   results.push({id,png:encodeGroundPng(sheetWidth,height,rgba),meta:{width,height,sheetWidth,sheetHeight:height,anchorX:-minX,anchorY:-minY,durations:spec.ticks,loop:spec.loop,paletteVerified:spec.palette===0}});
  }catch(error){results.push({id,error:String(error.message??error)});}
 }
 return results;
}
