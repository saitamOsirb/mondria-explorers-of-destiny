import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {extractGroundNavigation} from "./ground-navigation-reader.mjs";
import {postRescueProbe} from "./probe-post-rescue-scenes.mjs";
import {locateEuropeanGroundConversion} from "./ground-arrival-collision.mjs";
import {inspectNativeGroundArchives,resolveEuropeanMapProfile,findRedGroundArchive,getResource,decodeRedGroundBma} from "./extract-red-ground-maps.mjs";
import {renderGroundPixels,encodeGroundPng} from "./ground-background-renderer.mjs";
import {imageArgs,assertTextureSize} from "../assets/media-profiles.mjs";

const MD5="9837da1fdfe900c52f2109d9718d4e85", MAP=183;
const expected=["D01P01","D01P01c","D01P01m",null,null,null,null];
const digest=(data,algo="sha256")=>createHash(algo).update(data).digest("hex");
// The verified town/base prefix locates the conversion table, not the
// reunion row itself. Read that row separately and corroborate all seven
// names against GS178's source D01P01 and the native file directory.
export function inspectReunionGraphicBinding(rom,conversion,profile,archive){
 const out={nativeMapId:MAP,status:"unverified",active:false,conversionOffset:conversion?.offset??null,mapTableOffset:null,row:null,resourceNames:[]};
 const fail=reason=>({...out,reason});
 if(conversion?.status!=="verified-conversion-pattern"||!Number.isSafeInteger(conversion.offset)||conversion.offset<0||!Number.isSafeInteger(profile?.tableOffset)||profile.tableOffset<0)return fail("unverified-table-prefix");
 const at=conversion.offset+MAP*12;
 if(at+12>rom.length)return fail("conversion-row-out-of-bounds");
 const row={offset:at,type:rom.readInt16LE(at),placeId:rom.readInt16LE(at+2),fileId:rom.readInt16LE(at+4),parameter:rom.readInt16LE(at+6),textPointer:rom.readUInt32LE(at+8)};
 out.row=row;
 if(row.fileId<0||row.fileId>=512)return fail("no-static-file-index");
 const mapAt=profile.tableOffset+row.fileId*28;
 out.mapTableOffset=mapAt;
 if(mapAt+28>rom.length)return fail("file-row-out-of-bounds");
 for(let i=0;i<7;i++){
  const pointer=rom.readUInt32LE(mapAt+i*4);
  if(!pointer){out.resourceNames.push(null);continue;}
  const ptr=pointer-0x08000000;
  if(ptr<0||ptr>=rom.length)return fail("invalid-resource-pointer");
  const end=rom.indexOf(0,ptr);
  if(end<=ptr||end-ptr>48)return fail("invalid-resource-name");
  const name=rom.toString("ascii",ptr,end);
  out.resourceNames.push(name);
  if(!archive.has(name))return fail("missing-native-resource");
 }
 if(!expected.every((n,i)=>out.resourceNames[i]===n))return fail("reference-resource-mismatch");
 return {...out,status:"corroborated-reunion-resource-row",graphicMap:"TINY_WOODS_ENTRY"};
}
export async function exportReunionMap(rom){
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||digest(rom,"md5")!==MD5)throw Error("Expected verified owner B24P ROM");
 const probe=postRescueProbe(rom,extractGroundNavigation(rom));
 const scene=probe.scenes.find(s=>s.label==="reunion"&&s.nativeMapId===MAP);
 if(!probe.reunionVerified||scene?.headerOffset!==5065696||scene.status!=="corroborated-reunion-header")throw Error("Unverified reunion script scope");
 const archive=findRedGroundArchive(rom);
 const binding=inspectReunionGraphicBinding(rom,locateEuropeanGroundConversion(rom),resolveEuropeanMapProfile(rom,inspectNativeGroundArchives(rom)[0]),archive);
 const out=join(fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/",import.meta.url)),"reunion-map");
 await mkdir(out,{recursive:true});
 const report={version:1,scene:"post-rescue-reunion",romMd5:MD5,active:false,binding};
 const writeReport=()=>writeFile(join(out,"reunion-map-audit.json"),JSON.stringify(report,null,2)+"\n");
 if(binding.status!=="corroborated-reunion-resource-row"){await writeReport();throw Error(binding.reason+"; inspect reunion-map-audit.json");}
 try{
  const resources=Object.fromEntries(["bpl","bpc","bma"].map((kind,i)=>[kind,getResource(rom,archive,expected[i],kind)]));
  const {bpl,bpc,bma}=resources;
  const layout=decodeRedGroundBma(bma.bytes);
  const art=renderGroundPixels(bpl.bytes,bpc.bytes,bma.bytes,layout,[],{packedEuropean:true});
  assertTextureSize(art.width,art.height);
  if(art.width!==layout.widthTiles*8||art.height!==layout.heightTiles*8||art.width<=416||art.height<=196)throw Error("Map does not cover corroborated placements and links");
  const png=encodeGroundPng(art.width,art.height,art.rgba);
  const args=imageArgs("pipe:0","pipe:1");
  const encoded=spawnSync(process.env.FFMPEG||"ffmpeg",["-hide_banner","-loglevel","error","-f","image2pipe","-c:v","png",...args.slice(0,-1),"-frames:v","1","-f","webp","pipe:1"],{input:png,maxBuffer:32*1024*1024});
  if(encoded.error||encoded.status!==0)throw Error(encoded.error?.message||encoded.stderr?.toString()||"WebP conversion failed");
  const webp=encoded.stdout;
  if(webp.length<12||webp.toString("ascii",0,4)!=="RIFF"||webp.toString("ascii",8,12)!=="WEBP")throw Error("Invalid WebP");
  const manifest={version:1,scene:"post-rescue-reunion",nativeMapId:MAP,group:3,sector:0,active:false,romMd5:MD5,
   binding,width:art.width,height:art.height,anchor:{x:216,y:188},cameraVerified:false,artMode:"static-composite",
   resources:Object.fromEntries(Object.entries(resources).map(([k,r])=>[k,{offset:r.meta.payloadOffset,sha256:digest(r.bytes)}])),
   image:{name:"reunion-map.webp",bytes:webp.length,sha256:digest(webp)}};
  await writeFile(join(out,manifest.image.name),webp);
  await writeFile(join(out,"reunion-map.json"),JSON.stringify(manifest,null,2)+"\n");
  Object.assign(report,{status:"exported",width:art.width,height:art.height,image:manifest.image});
  await writeReport();
  return {...report,output:out};
 }catch(error){Object.assign(report,{status:"export-failed",error:String(error.message??error)});await writeReport();throw error;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Usage: node export-reunion-map.mjs <B24P ROM>");
 console.log(JSON.stringify(await exportReunionMap(await readFile(process.argv[2])),null,2));
}
