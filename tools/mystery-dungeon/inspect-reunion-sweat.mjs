// Local extraction calibrated against pret/pmd-red 69fd3c11:
// effect_data.c [92], effect_anim_file.c, effect_files_table.c,
// data/effects/efob001.c and sprite.c. Never publish extracted bytes.
import {readFile,writeFile,mkdir,mkdtemp,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {verifyEuropeanRedRom,gbaPointerOffset} from "./red-rom-reader.mjs";
import {encodeGroundPng} from "./ground-background-renderer.mjs";
import {imageArgs,runConversion} from "../assets/media-profiles.mjs";
const ref={effect:92,animType:2,effectId:1,resource:"efob001",animation:4,loop:false,anchorSet:0};
function range(b,at,len){if(!Number.isInteger(at)||at<0||at+len>b.length)throw Error("Effect data outside ROM");}
function ptr(b,at){range(b,at,4);const p=gbaPointerOffset(b.readUInt32LE(at),b.length);if(p===null)throw Error("Invalid effect pointer");return p;}
export function findSweatArchive(b){
 const magic=Buffer.from("pksdir0\0","ascii"),matches=[];
 for(let at=b.indexOf(magic);at>=0;at=b.indexOf(magic,at+1)){
  if(at%4||at+16>b.length)continue;
  const count=b.readUInt32LE(at+8);
  if(count<100||count>300)continue;
  try{
   const table=ptr(b,at+12);range(b,table,count*8);
   const entries=new Map();
   for(let i=0;i<count;i++){
    const row=table+i*8,n=ptr(b,row),p=ptr(b,row+4);
    range(b,n,8);const name=b.toString("ascii",n,n+7);
    if(!/^ef(?:ob|bg)\d{3}$/.test(name)||b[n+7]!==0||entries.has(name))throw Error("Not effect archive");
    entries.set(name,p);
   }
   if(!["efbg000","efob000","efob001","efob002","efob003"].every(n=>entries.has(n)))continue;
   const archive=entries.get(ref.resource);range(b,archive,8);
   if(!["SIRO","SIR0"].includes(b.toString("ascii",archive,archive+4)))continue;
   matches.push({headerOffset:at,tableOffset:table,count,archive,root:ptr(b,archive+4)});
  }catch{}
 }
 if(matches.length!==1)throw Error("Expected one corroborated effect archive, found "+matches.length);
 return matches[0];
}
export function findSweatEffectRow(b){
 const rows=[[3,2,1],[3,3,0],[0,4,0],[11,5,1],[11,6,1]],pattern=Buffer.alloc(36*rows.length);
 rows.forEach(([palette,anim,loop],i)=>{
  const at=i*36;
  [2,1,palette,anim,-1,0,0,0].forEach((v,j)=>pattern.writeInt32LE(v,at+j*4));
  pattern[at+33]=loop;
 });
 const matches=[];
 for(let at=b.indexOf(pattern);at>=0;at=b.indexOf(pattern,at+1))if(at%4===0)matches.push(at+72);
 if(matches.length!==1)throw Error("Effect 92 table signature matches: "+matches.length);
 return matches[0];
}
// Keep the two layouts separate: the known AX record is ten bytes.
// The diagnostic reports adjacent directory bounds without inferring a
// new layout from an arbitrary byte pattern.
export function inspectSweatPoseRecords(b,root){
 range(b,root,32);
 const poses=ptr(b,root),tiles=ptr(b,root+20),tileCount=b.readUInt32LE(root+28);
 range(b,poses,40*4);
 const addresses=Array.from({length:40},(_,i)=>gbaPointerOffset(b.readUInt32LE(poses+i*4),b.length));
 return {root,poses,tiles,tileCount,records:[19,20,21,22].map(id=>{
  const offset=addresses[id];
  if(offset===null)return {id,offset:null};
  const next=addresses.filter(p=>p!==null&&p>offset).sort((a,z)=>a-z)[0]??null;
  const available=Math.min(20,b.length-offset,next===null?20:next-offset);
  const wordCount=Math.floor(available/2);
  return {id,offset,nextOffset:next,span:next===null?null:next-offset,
   words:Array.from({length:wordCount},(_,i)=>b.readUInt16LE(offset+i*2))};
 })};
}
export function decodeSweatSequence(b,root){
 range(b,root,32);
 const poses=ptr(b,root),animations=ptr(b,root+4),count=b.readUInt32LE(root+8);
 const tiles=ptr(b,root+20),palette=ptr(b,root+24),tileCount=b.readUInt32LE(root+28);
 if(count!==12||tileCount!==206||b.readUInt32LE(root+12)!==0||b.readUInt32LE(root+16)!==0)throw Error("Unexpected efob001 header");
 range(b,tiles,tileCount*32);range(b,palette,64);
 const group=ptr(b,animations+16),sequence=ptr(b,group);
 const frames=[];
 for(let i=0;i<6;i++){
  const at=sequence+i*12;range(b,at,12);
  if(b[at]===0){if(i!==5)throw Error("Unexpected effect sequence length");break;}
  if(i===5)throw Error("Missing AX terminator");
  const pose=b.readInt16LE(at+2),ticks=b[at],x=b.readInt16LE(at+4),y=b.readInt16LE(at+6);
  if(pose!==[20,20,21,21,21][i]||ticks!==[7,7,7,7,20][i]||x!==0||y!==i||b[at+1]!==0)throw Error("EU AX sequence differs from reference");
  frames.push({pose,ticks,x,y});
 }
 const evidence=inspectSweatPoseRecords(b,root);
 const parts=[20,21].map(id=>{
  const at=ptr(b,poses+id*4),record=evidence.records.find(r=>r.id===id);
  if(record.span!==null&&record.span<10)throw Error("Unsupported compact AX pose "+id+": "+JSON.stringify(evidence));
  range(b,at,10);
  const sprite=b.readInt16LE(at),marker=b.readUInt16LE(at+2);
  const a=b.readUInt16LE(at+4),v=b.readUInt16LE(at+6),w=b.readUInt16LE(at+8);
  // AddAxSprite uses the preloaded tile bank for sprite=-1, and
  // overrides the palette nibble when flags2 bit 10 is clear.
  // AddAxSprite transfers flags2 bits 9..11 into unk6 and removes them
  // from OAM attrib2. B24P diagnostics corroborate exactly bit 11
  // (unk6 bit 2); SpriteGetUnk6_1 reads bit 1, not bit 2.
  // Admit only the US value and the observed EU value, not all flags.
  const auxBits=(v&0xe00)>>>9,oamFlags2=v&~0xe00;
  if(sprite!==-1||marker!==0||a!==(id===20?493:33257)||
    ![0x0104,0x0904].includes(v)||oamFlags2!==0x0104||(w&0xc00)!==0xc00)
   throw Error("Unsupported EU AX pose "+id+": "+JSON.stringify(evidence));
  const width=8,height=id===20?8:16,tile=w&1023;
  if(tile+width*height/64>tileCount)throw Error("Effect tile outside bank: "+JSON.stringify(evidence));
  return {id,offset:at,x:(v&511)-256,y:(a&1023)-512,width,height,tile,
   raw:{sprite,marker,flags1:a,flags2:v,flags3:w},oamFlags2,auxBits,layout:"ax-pose-10",referenceTile:id===20?52:53};
 });
 return {poses,animations,group,sequence,tiles,palette,tileCount,frames,parts,totalTicks:frames.reduce((n,f)=>n+f.ticks,0)};
}
export function renderSweatSheet(b,d){
 const width=16,height=16,rgba=Buffer.alloc(width*height*4);
 d.parts.forEach((part,i)=>{
  for(let y=0;y<part.height;y++)for(let x=0;x<part.width;x++){
   const tile=part.tile+Math.floor(y/8)*Math.ceil(part.width/8)+Math.floor(x/8);
   const at=d.tiles+tile*32+(y%8)*4+Math.floor((x%8)/2);
   const color=(b[at]>>((x%2)*4))&15;if(!color)continue;
   const p=d.palette+color*4,o=(y*width+i*8+x)*4;
   rgba[o]=b[p];rgba[o+1]=b[p+1];rgba[o+2]=b[p+2];rgba[o+3]=255;
  }
 });
 if(!rgba.some((v,i)=>i%4===3&&v!==0))throw Error("Empty effect sheet");
 return {width,height,rgba};
}
export async function inspectReunionSweat(rom){
 const cartridge=verifyEuropeanRedRom(rom),effectRow=findSweatEffectRow(rom),archive=findSweatArchive(rom);
 const out=fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/reunion-sweat/",import.meta.url));
 await mkdir(out,{recursive:true});
 // Persist diagnostics before decoding. Never leave an old successful
 // sheet/manifest looking current after a failed extraction.
 await rm(join(out,"reunion-sweat.webp"),{force:true});
 await rm(join(out,"reunion-sweat-audit.json"),{force:true});
 const diagnostic={version:1,scene:"post-rescue-reunion",active:false,romMd5:cartridge.md5,
  binding:{...ref,effectRow,...archive},...inspectSweatPoseRecords(rom,archive.root)};
 await writeFile(join(out,"reunion-sweat-diagnostic.json"),JSON.stringify(diagnostic,null,2)+"\n");
 const decoded=decodeSweatSequence(rom,archive.root),image=renderSweatSheet(rom,decoded);
 const stage=await mkdtemp(join(tmpdir(),"mondria-sweat-"));
 try{
  const png=join(stage,"effect.png"),webp=join(stage,"effect.webp");
  await writeFile(png,encodeGroundPng(image.width,image.height,image.rgba));
  runConversion(imageArgs(png,webp),process.env.FFMPEG||"ffmpeg");
  const data=await readFile(webp);
  const report={version:1,scene:"post-rescue-reunion",active:false,romMd5:cartridge.md5,reference:"pret/pmd-red@69fd3c11",
   binding:{...ref,effectRow,...archive},sequence:decoded,
   image:{name:"reunion-sweat.webp",width:image.width,height:image.height,bytes:data.length,sha256:createHash("sha256").update(data).digest("hex")},
   note:"Source-derived static pose sheet; native anchor placement, palette brightness and scheduler integration still require verification."};
  await mkdir(out,{recursive:true});
  await writeFile(join(out,report.image.name),data);
  await writeFile(join(out,"reunion-sweat-audit.json"),JSON.stringify(report,null,2)+"\n");
  return report;
 }finally{await rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Usage: node inspect-reunion-sweat.mjs <B24P ROM>");
 console.log(JSON.stringify(await inspectReunionSweat(await readFile(process.argv[2])),null,2));
}
