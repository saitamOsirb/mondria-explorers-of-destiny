import { buildGroundEventDivideEvidence } from "./ground-story-event-divide.mjs";
import { buildGroundGetoutChains } from "./ground-story-chains.mjs";
import { solveGroundGetoutConstraints } from "./ground-story-simulation.mjs";
import { probeGetoutReferenceSpan } from "./ground-getout-reference.mjs";
import { simulateGroundGetoutPath, findGroundGetoutWitness, buildGroundGetoutSimulation } from "./ground-story-simulation.mjs";
import { traceGroundGetoutPaths, buildGroundGetoutEvidence } from "./ground-story-getout.mjs";
import { buildGroundScenarioIndex } from "./ground-story-chapters.mjs";
import { locateGroundStoryVariables, annotateGroundStoryVariables } from "./ground-story-variables.mjs";
import { inspectGroundStoryCommands, buildGroundStoryEvidence } from "./ground-story-reader.mjs";
import { inspectGroundInteractionCommands } from "./ground-menu-service-reader.mjs";
import { classifyGroundScript } from "./ground-actor-interaction-reader.mjs";
import { buildGroundConversationCatalog } from "./ground-conversation-catalog.mjs";
import { tokenizeGroundText, readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";
import { locateGroundFunctionTable, buildGroundFunctionEvidence, probeGroundFunctionDialogue } from "./ground-function-reader.mjs";
import { buildGroundActorInteractionEvidence, inspectActorMessagePointer } from "./ground-actor-interaction-reader.mjs";
import { buildGroundActorScriptEvidence, inspectActorScriptSpan } from "./ground-actor-script-reader.mjs";
import { locateGroundActorTable, describeGroundActor, annotateGroundActors, buildGroundActorScenarioEvidence } from "./ground-actor-reader.mjs";
import { buildNavigationTiled } from "./ground-navigation-tiled.mjs";
import { bindEuropeanArrivalGraphics, validateArrivalPosition, auditArrivalCollisions, locateEuropeanGroundConversion } from "./ground-arrival-collision.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readBoundedStationCommands, inspectArrivalDispatches, buildGroundArrivalEvidence, locateGroundGetoutVariable, calibrateArrivalVariable } from "./ground-arrival-reader.mjs";
import { decodeCompactGroundPosition, readGroundExitScript, decodeGroundScriptHeader, locateGroundScriptHeader, locateGroundMapScriptTable, inspectGroundMapTableCandidates, resolveEuropeanNavigationProfile, GROUND_NAVIGATION_ANCHORS, extractGroundNavigation } from "./ground-navigation-reader.mjs";
import { unpackEuropeanGroundBpc, decodeRawGroundBpc, renderGroundPixels, buildGroundGraphicAtlas, decodeGroundPaletteAnimations } from "./ground-background-renderer.mjs";
import {
  findRedGroundArchive, inspectGroundArchiveDiagnostics, findGroundDirectoryCandidates,
  readGroundDirectorySlot, recoverSegmentedGroundDirectory, getResource, inspectNativeGroundArchives, resolveRegionalDojo, resolveEuropeanMapProfile,
  decodeRedGroundBma, compactCollisionRectangles,
  buildGroundTiled, buildOriginalGroundTiled, buildGroundCollisionPreview, parseGroundArgs,
} from "./extract-red-ground-maps.mjs";

const CATALOG=JSON.parse(readFileSync(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8")).maps;

function bmaFixture(){
  return Buffer.from([
    6,3,3,3,2,1,1,0,0,0,1,0,  // 6x3 tiles; 2x1 chunks; one collision
    0xc0,0x01,0x20,0x00,       // first chunk ID 1; second ID 2
    0x85,                      // six blocked cells (row 0)
    0x05,                      // previous row unchanged (row 1)
    0x82,0x02,                 // XOR first three cells, then copy final three
  ]);
}

test("catalog represents distinct named maps and shared BPC/BMA resource associations",()=>{
  assert.equal(CATALOG.length,245);
  const find=id=>CATALOG.find(x=>x.id===id);
  assert.deepEqual([find("SQUARE").bpl,find("SQUARE").bpc,find("SQUARE").bma],
    ["T00P01","T00P01c","T00P01m"]);
  assert.equal(find("POKEMON_SQUARE").bpl,"T01P01");
  assert.equal(find("WHISCASH_POND").bpc,"T01P02c");
  assert.equal(find("WHISCASH_POND_OPEN").bpc,"T01P02c");
  assert.equal(find("TEAM_BASE_MEOWTH_BASIC").bma,
    find("TEAM_BASE_PIKACHU_BASIC").bma);
  assert.equal(find("TINY_WOODS_ENTRY").bma,"D01P01m");
  assert.equal(find("INTRO").bpl,"S03");
});

test("BMA decoder restores real 3x3 chunk grid and tile-resolution collision",()=>{
  const map=decodeRedGroundBma(bmaFixture());
  assert.deepEqual([map.widthTiles,map.heightTiles,map.chunkWidth,map.chunkHeight],
    [6,3,3,3]);
  assert.deepEqual(map.chunkLayers,[[[1,2]]]);
  assert.deepEqual(map.collisionLayers[0].map(r=>r.join("")),
    ["111111","111111","000111"]);
  assert.equal(map.bytesConsumed,20);
  assert.equal(map.remainingBytes,0);
  const rectangles=compactCollisionRectangles(map.collisionLayers[0]);
  assert.deepEqual(rectangles.sort((a,b)=>a.y-b.y),[
    {x:0,y:0,width:48,height:16},
    {x:24,y:16,width:24,height:8},
  ]);
});

test("Tiled map is editable and visibly labels chunk-ID preview as NOT original graphics",()=>{
  const bma=decodeRedGroundBma(bmaFixture());
  const result=buildGroundTiled(bma);
  assert.deepEqual(result.map.layers[0].data,[
    2,2,2,3,3,3,2,2,2,3,3,3,2,2,2,3,3,3
  ]);
  assert.equal(result.map.width,6);
  assert.equal(result.map.layers[1].type,"objectgroup");
  assert.equal(result.map.properties.find(x=>x.name==="artReconstructed").value,false);
  assert.match(result.map.tilesets[0].name,/NOT actual game art/);
  assert.equal(result.atlas.toString("hex",0,8),"89504e470d0a1a0a");
  assert.equal(buildGroundCollisionPreview(bma).readUInt32BE(16),6);
  assert.equal(buildGroundCollisionPreview(bma).readUInt32BE(20),3);
});

test("unsupported BMA versions are rejected without guessing collision or tile dimensions",()=>{
  const bad=bmaFixture();
  bad[2]=4;
  assert.throws(()=>decodeRedGroundBma(bad),/Unsupported BMA/);
  const noCollision=bmaFixture();
  noCollision.writeUInt16LE(0,10);
  assert.equal(decodeRedGroundBma(noCollision).collisionLayers.length,0);
  const truncated=bmaFixture().subarray(0,-2);
  assert.throws(()=>decodeRedGroundBma(truncated),/Truncated BMA/);
});

test("CLI checks selection and does not confuse actor extraction with map importing",()=>{
  assert.throws(()=>parseGroundArgs([]),/Pass --rom/);
  assert.throws(()=>parseGroundArgs(["--rom","test.gba","--map","SQUARE","--all"]),
    /either --map or --all/);
  const a=parseGroundArgs(["--rom","D:\\pmd.gba","--map",
    "POKEMON_SQUARE,PELIPPER_POST_OFFICE"]);
  assert.deepEqual(a.selection,["POKEMON_SQUARE","PELIPPER_POST_OFFICE"]);
  const b=parseGroundArgs(["--rom","D:\\pmd.gba","--map",
    "POKEMON_SQUARE PELIPPER_POST_OFFICE"]);
  assert.deepEqual(b.selection,["POKEMON_SQUARE","PELIPPER_POST_OFFICE"]);
  const c=parseGroundArgs(["--rom","D:\\pmd.gba","--map",
    "POKEMON_SQUARE;PELIPPER_POST_OFFICE","--diagnose"]);
  assert.deepEqual(c.selection,b.selection);
  assert.equal(c.diagnose,true);
});

test("ROM ground file directory is indexed without anchoring exclusively on T00P01",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  rom.write("b00fon",0x800);
  // The reference gGroundFiles has 677 sorted eight-byte records, unlike
  // dungeon resource files. Build all names/addresses in the same layout.
  const names=[...new Set(CATALOG.flatMap(x=>[x.bpl,x.bpc,x.bma,...x.bpa]))]
    .sort((a,b)=>a<b?-1:a>b?1:0);
  assert.equal(names.length,677);
  for(let i=0;i<names.length;i++){
    const nameAt=0x1000+i*16,record=0x6000+i*8,payload=0x10000+i*100;
    rom.write(names[i],nameAt,"ascii");
    rom.writeUInt32LE(0x08000000+nameAt,record);
    rom.writeUInt32LE(0x08000000+payload,record+4);
  }
  const archive=findRedGroundArchive(rom);
  assert.equal(archive.size,677);
  assert.equal(archive.get("T00P01").payloadOffset,
    0x10000+names.indexOf("T00P01")*100);
  assert.equal(archive.get("T01P01c").length,100);
  assert.equal(archive.get("B01P01A").source,"verified-ordinal-ground-directory");
  const diagnosis=inspectGroundArchiveDiagnostics(rom);
  assert.equal(diagnosis.largestSortedRun,677);
  assert.ok(diagnosis.hasGroundAnchors.includes("A01P01"));
  assert.ok(diagnosis.hasGroundAnchors.includes("T00P01"));
  assert.equal(diagnosis.expectedGroundFileCount,677);
});

test("ordinal FileArchive reconstruction spans an invalid record after S02",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  rom.write("b00fon",0x800);
  const names=[...new Set(CATALOG.flatMap(x=>[x.bpl,x.bpc,x.bma,...x.bpa]))].sort();
  const base=0x6000;
  assert.equal(names.length,677);
  assert.equal(names.indexOf("B01P01A"),46);
  assert.equal(names.indexOf("S02"),604);
  assert.equal(names.indexOf("S02c"),605);
  assert.equal(names.indexOf("T00P01"),619);
  for(let index=0;index<names.length;index++){
    const nameAt=0x1000+index*16;
    const dataAt=0x10000+index*100;
    rom.write(names[index],nameAt,"ascii");
    rom.writeUInt32LE(0x08000000+nameAt,base+index*8);
    rom.writeUInt32LE(0x08000000+dataAt,base+index*8+4);
  }
  // Model the real diagnostic: a contiguous block B01P01A through S02
  // ends at index 604. A single invalid record must not hide later T maps.
  rom.writeUInt32LE(0,base+45*8+4); // break between A and B groups
  rom.writeUInt32LE(0,base+605*8+4);
  const diag=inspectGroundArchiveDiagnostics(rom);
  assert.equal(diag.largestSortedRun,559);
  assert.equal(diag.ordinalCandidates[0].directoryBase,base);
  assert.equal(diag.ordinalCandidates[0].slotsVerified,675);
  assert.ok(diag.ordinalCandidates[0].verifiedAnchorNames.includes("T00P01"));
  assert.equal(readGroundDirectorySlot(rom,base,605),null);
  assert.equal(readGroundDirectorySlot(rom,base,619).name,"T00P01");
  const candidates=findGroundDirectoryCandidates(rom,
    [...Array(677).keys()].map(i=>readGroundDirectorySlot(rom,base,i)).filter(Boolean));
  assert.equal(candidates[0].base,base);
  const archive=findRedGroundArchive(rom);
  assert.equal(archive.size,675);
  assert.equal(archive.get("S02c"),undefined);
  assert.equal(archive.get("T00P01").payloadOffset,0x10000+619*100);
  assert.equal(archive.get("T01P03m").source,"verified-ordinal-ground-directory");
});

test("real-world regional segmented runs recover A, B-S, T and W resources",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  rom.write("b00fon",0x800);
  const names=[...new Set(CATALOG.flatMap(x=>[x.bpl,x.bpc,x.bma,...x.bpa]))].sort();
  assert.equal(names.length,677);
  // Broken ordinal assumption, like the user's real B24P diagnostic:
  // 44 A entries; B01P01A(index 46) -> S02(index 604): 559
  // S, T and W parts have DIFFERENT effective base offsets.
  function recordOffset(index){
    if(index<44)return 0x6000+index*8;
    if(index===44||index===45)return null;
    if(index<=604)return 0x6200+(index-46)*8;
    if(index<=618)return 0x7400+(index-605)*8;
    if(index<=651)return 0x7500+(index-619)*8;
    return 0x7700+(index-652)*8;
  }
  const verifiedSquare=new Map([
    ["T00P01",31103672],["T00P01c",31103976],["T00P01m",31115068]
  ]);
  for(let i=0;i<names.length;i++){
    const nameAt=0x10000+i*16,payload=verifiedSquare.get(names[i])??0x100000+i*256;
    rom.write(names[i],nameAt,"ascii");
    const offset=recordOffset(i);
    if(offset===null)continue;
    rom.writeUInt32LE(0x08000000+nameAt,offset);
    rom.writeUInt32LE(0x08000000+payload,offset+4);
  }
  const diag=inspectGroundArchiveDiagnostics(rom);
  assert.equal(diag.largestSortedRun,559);
  assert.equal(diag.segmentedRecovery.resourcesRecovered,675);
  assert.equal(diag.segmentedRecovery.squareOffsetsMatch,true);
  assert.deepEqual(diag.knownSquareReference,{
    bpl:31103672,bpc:31103976,bma:31115068
  });
  assert.deepEqual(diag.candidateSquareEntries.map(({name,payloadOffset})=>
    [name,payloadOffset]),[
    ["T00P01",31103672],["T00P01c",31103976],["T00P01m",31115068]
  ]);
  assert.equal(diag.segmentedRecovery.verified,true);
  assert.ok(diag.segmentedRecovery.segments.length>=4);
  // No single ordinal base can validate this entire directory.
  assert.equal(diag.ordinalCandidates[0].slotsVerified,559);
  const index=findRedGroundArchive(rom);
  assert.equal(index.size,675);
  assert.equal(index.get("T00P01c").payloadOffset,31103976);
  assert.equal(index.get("T01P03").source,
    "verified-segmented-ground-file-directory");
  assert.equal(index.get("W06m").source,
    "verified-segmented-ground-file-directory");
  assert.equal(index.get("A01P01").source,
    "verified-segmented-ground-file-directory");
  assert.ok(index.get("T00P01m").length>0);
});

test("the archive index ignores isolated false file-pointer candidates",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  rom.write("b00fon",0x800);
  rom.write("T00P01",0x1000,"ascii");
  rom.writeUInt32LE(0x08001000,0x4000);
  rom.writeUInt32LE(0x08002000,0x4004);
  const diagnostic=inspectGroundArchiveDiagnostics(rom);
  assert.equal(diagnostic.largestSortedRun,0);
  assert.throws(()=>findRedGroundArchive(rom),/not verified/);
});


const realRom=process.env.PMD_RED_ROM;
test("owner's European ROM contains recognizable Square BMA and ground resource table",
  {skip:!realRom},async()=>{
    const {readFile}=await import("node:fs/promises");
    const rom=await readFile(realRom);
    const index=findRedGroundArchive(rom);
    assert.ok(index.has("T00P01"));
    const item=index.get("T00P01m");
    const map=decodeRedGroundBma(rom.subarray(item.payloadOffset,
      item.payloadOffset+item.length));
    assert.deepEqual([map.widthTiles,map.heightTiles],[144,111]);
    assert.equal(map.collisionLayers[0].length,111);
});

function packedFixture(tileCount,chunkCount,stream){
  const header=Buffer.alloc(16);
  header.writeUInt16LE(2,0); header.writeUInt16LE(2,2);
  header.writeUInt16LE(tileCount,4); header.writeUInt16LE(chunkCount,14);
  return Buffer.concat([header,Buffer.from(stream)]);
}
test("EU BPC two history registers, padding and independent byte planes",()=>{
  // 8 literals + 8 repeated 0x12 + 8 repeated 0x34 + 4 old + 4 recent.
  const packed=packedFixture(2,2,[
    7,1,2,3,4,5,6,7,8,0x87,0x12,0x87,0x34,0xe3,0xc3,0xcd,
    0xc3,0,4,8,0,0x83,1
  ]);
  const {raw,bytesConsumed}=unpackEuropeanGroundBpc(packed);
  assert.equal(bytesConsumed,packed.length);
  assert.deepEqual([...raw.subarray(16,48)],[
    1,2,3,4,5,6,7,8,...Array(8).fill(0x12),...Array(8).fill(0x34),...Array(8).fill(0x12)
  ]);
  const decoded=decodeRawGroundBpc(raw);
  assert.deepEqual(decoded.chunks[1].map(e=>[e.tileId,e.flipX,e.flipY]),
    [[1,false,false],[1,true,false],[1,false,true],[1,false,false]]);
  assert.throws(()=>unpackEuropeanGroundBpc(packed.subarray(0,-1)),/Truncated EU BPC/);
  assert.throws(()=>unpackEuropeanGroundBpc(packedFixture(2,1,[0xbf,32,1])),/exceeds declared/);
});
test("EU BPC uses long literal and extended repeat commands",()=>{
  const literals=Array.from({length:128},(_,i)=>i);
  const fixture=packedFixture(6,1,[0x7f,127,0,...literals,0xbf,15,0x22,0xdf,15]);
  const {raw}=unpackEuropeanGroundBpc(Buffer.concat([fixture,Buffer.from([0xcd])]));
  assert.deepEqual([...raw.subarray(16)], [...literals,...Array(32).fill(0x22)]);
});
test("EU BPC with no static tiles still decodes metatile planes",()=>{
  const {raw}=unpackEuropeanGroundBpc(packedFixture(1,2,[3,0x83,1]));
  assert.deepEqual(decodeRawGroundBpc(raw).chunks[1].map(x=>x.tileId),[1,1,1,1]);
});
test("EU packed BPC produces original palette pixels from a synthetic fixture",()=>{
  const bpl=Buffer.alloc(64); bpl.writeUInt16LE(1); bpl[4]=255; bpl[5]=8; bpl[6]=16;
  const bpc=packedFixture(2,2,[0x9f,0x11,3,0x83,1]);
  const layout={widthTiles:2,heightTiles:2,widthChunks:1,heightChunks:1,
    chunkWidth:2,chunkHeight:2,chunkLayers:[[[1]]],collisionLayers:[]};
  const result=renderGroundPixels(bpl,bpc,null,layout,[],{packedEuropean:true});
  assert.equal(result.bpcEncoding,"eu-packed");
  assert.equal(result.width,16); assert.equal(result.height,16);
  assert.deepEqual([...result.rgba.subarray(0,4)],[255,8,16,255]);
});

test("segmented archive recovers a two-entry gap between verified runs",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  const names=[...new Set(CATALOG.flatMap(x=>[x.bpl,x.bpc,x.bma,...x.bpa]))].sort();
  const base=0x6000;
  const rows=names.map((name,i)=>{
    // Insert unrelated rows around the two short-run entries.
    const at=base+(i+(i>=44?1:0)+(i>=46?1:0))*8;
    const nameOffset=0x10000+i*16,payloadOffset=0x100000+i*256;
    rom.write(name,nameOffset,"ascii");
    rom.writeUInt32LE(0x08000000+nameOffset,at);
    rom.writeUInt32LE(0x08000000+payloadOffset,at+4);
    return {name,nameOffset,recordOffset:at,romOffset:payloadOffset,payloadOffset};
  });
  const recovery=recoverSegmentedGroundDirectory(rom,[rows.slice(46),rows.slice(0,44)]);
  assert.equal(recovery.verified,true);
  assert.equal(recovery.resources.size,677);
  assert.deepEqual(recovery.gapRecovered,["A05P03c","A05P03m"]);
  assert.equal(recovery.resources.get("A05P03c").source,"verified-segmented-ground-gap");
});
test("oversized terminal BMA is bounded by its decoded structure",()=>{
  const rom=Buffer.alloc(2203220);
  const fixture=bmaFixture();
  fixture.copy(rom);
  const index=new Map([["W06m",{payloadOffset:0,length:rom.length}]]);
  const resource=getResource(rom,index,"W06m","bma");
  assert.deepEqual(resource.bytes,fixture);
  assert.equal(resource.meta.archiveUpperBound,rom.length);
  assert.throws(()=>getResource(rom,index,"W06m","bpc"),/Oversized unresolved/);
});

test("native archive and adjacent map rows resolve regional dojo without guessed aliases",()=>{
  const rom=Buffer.alloc(33554432);
  rom.write("B24P",0xac);
  rom.write("b00fon",0x800); // Required by shared checkRom validation.
  const aliases=new Map([["T01P06","T01P06E"],["T01P06c","T01P06Ec"],["T01P06m","T01P06Em"]]);
  const rename=n=>aliases.get(n)??n;
  const names=[...new Set(CATALOG.flatMap(x=>[x.bpl,x.bpc,x.bma,...x.bpa]).map(rename))].sort();
  const square=new Map([["T00P01",31103672],["T00P01c",31103976],["T00P01m",31115068]]);
  const addresses=new Map();
  rom.write("pksdir0",0x4000,"ascii");
  rom.writeUInt32LE(names.length,0x4008);
  rom.writeUInt32LE(0x08006000,0x400c);
  names.forEach((name,i)=>{
    const at=0x10000+i*16;
    rom.write(name,at,"ascii"); addresses.set(name,0x08000000+at);
    rom.writeUInt32LE(0x08000000+at,0x6000+i*8);
    rom.writeUInt32LE(0x08000000+(square.get(name)??(0x100000+i*256)),0x6004+i*8);
  });
  CATALOG.slice(0,10).forEach((m,i)=>{
    [m.bpl,m.bpc,m.bma].map(rename).forEach((n,j)=>rom.writeUInt32LE(addresses.get(n),0x5000+i*28+j*4));
    for(const n of m.bpa)rom.writeUInt32LE(addresses.get(n),0x5000+i*28+(2+Number(n.at(-1)))*4);
  });
  const native=inspectNativeGroundArchives(rom)[0];
  assert.equal(native.count,677);
  assert.deepEqual(native.unknownNames,[...aliases.values()].sort());
  const dojo=resolveRegionalDojo(rom,native);
  assert.deepEqual([dojo.bpl,dojo.bpc,dojo.bma],[...aliases.values()]);
  assert.equal(dojo.mapTableOffset,0x5000);
  const index=findRedGroundArchive(rom);
  assert.ok(index.has(dojo.bpc));
  rom.writeUInt32LE(0,0x5000+8*28);
  assert.equal(resolveRegionalDojo(rom,native),null);
});

test("B24P catalog omits absent T01P06 and retains the verified T01P00 palette variant",()=>{
  const rom=Buffer.alloc(0x20000);
  rom.write("B24P",0xac);
  const base=0x1000, addresses=new Map();
  const names=[...new Set(CATALOG.flatMap(m=>[m.bpl,m.bpc,m.bma,...m.bpa]))]
    .filter(n=>!["T01P06","T01P06c","T01P06m"].includes(n));
  names.push("T01P00","B01P00A");
  while(names.length<724)names.push("REGIONAL_"+names.length);
  const rows=names.map((name,i)=>{
    const p=0x4000+i*32;
    rom.write(name,p,"ascii");
    addresses.set(name,0x08000000+p);
    return {name};
  });
  const entries=[CATALOG[0],{...CATALOG[1],bpl:"T01P00"},
    ...CATALOG.slice(1,7),...CATALOG.slice(8,10),
    {...CATALOG.find(m=>m.id==="TEAM_BASE_PIKACHU_BASIC"),bpl:"B01P00A"}];
  entries.forEach((m,i)=>{
    const slots=[m.bpl,m.bpc,m.bma,...Array.from({length:4},(_,j)=>
      m.bpa.find(n=>n.endsWith(String(j+1)))??null)];
    slots.forEach((n,j)=>rom.writeUInt32LE(n?addresses.get(n):0,base+i*28+j*4));
  });
  const native={count:724,rows};
  const profile=resolveEuropeanMapProfile(rom,native,base);
  assert.equal(profile.excluded[0].id,"MAKUHITA_DOJO_INSIDE");
  assert.deepEqual([profile.extraMaps[0].id,profile.extraMaps[0].bpl,profile.extraMaps[0].bpc,profile.extraMaps[0].bma],
    ["POKEMON_SQUARE_EU_T01P00","T01P00","T01P01c","T01P01m"]);
  assert.deepEqual(profile.extraMaps[1],{
    ...CATALOG.find(m=>m.id==="TEAM_BASE_PIKACHU_BASIC"),
    id:"TEAM_BASE_OUTSIDE_EU_B01P00A",bpl:"B01P00A",
    associationSource:"verified-native-map-table",mapTableOffset:base+280});
  rom.writeUInt32LE(addresses.get("T01P05"),base+280);
  assert.equal(resolveEuropeanMapProfile(rom,native,base).extraMaps.length,1);
  rom.writeUInt32LE(addresses.get("T01P05"),base+28);
  assert.equal(resolveEuropeanMapProfile(rom,native,base),null);
});
test("owner B24P ROM confirms native 724 resources and absent US dojo row",
  {skip:!realRom},()=>{
    const rom=readFileSync(realRom);
    const native=inspectNativeGroundArchives(rom)[0];
    assert.equal(native.count,724);
    assert.equal(native.resources.size,674);
    const profile=resolveEuropeanMapProfile(rom,native);
    assert.ok(profile,"Expected verified B24P map table at observed offset");
    assert.equal(profile.excluded[0].id,"MAKUHITA_DOJO_INSIDE");
    assert.ok(findRedGroundArchive(rom).has("T01P00"));
});

test("editable original atlas preserves BPC flips, transparent layers, collision and BPA frames",()=>{
  const bpl=Buffer.alloc(64);
  bpl.writeUInt16LE(1);
  bpl[4]=255; bpl[9]=255; bpl[14]=255;
  const bpc=Buffer.alloc(16+32+16);
  bpc.writeUInt16LE(2,0); bpc.writeUInt16LE(2,2);
  bpc.writeUInt16LE(2,4); bpc.writeUInt16LE(1,6); bpc.writeUInt16LE(3,14);
  bpc.fill(0x11,16,48);
  for(let i=0;i<4;i++){
    bpc.writeUInt16LE(1,48+i*2);
    bpc.writeUInt16LE(0x402,56+i*2);
  }
  const bpa=Buffer.alloc(4+8+64);
  bpa.writeUInt16LE(1,0); bpa.writeUInt16LE(2,2);
  bpa.writeUInt32LE(5,4); bpa.writeUInt32LE(11,8);
  bpa.fill(0x02,12,44); bpa.fill(0x33,44,76);
  const layout={widthTiles:2,heightTiles:2,widthChunks:1,heightChunks:1,
    chunkWidth:2,chunkHeight:2,chunkLayers:[[[2]],[[1]]],
    collisionLayers:[[[1,0],[0,0]],[[0,0],[0,1]]]};
  const real=renderGroundPixels(bpl,bpc,null,layout,[bpa]);
  assert.deepEqual([...real.rgba.subarray(0,8)],[255,0,0,255,0,255,0,255]);
  const graphics=buildGroundGraphicAtlas(real,layout);
  assert.equal(graphics.pixelEquivalent,true);
  assert.equal(graphics.tileset.tilecount,3);
  assert.deepEqual([...graphics.tileIndices],[...Array(32).fill(0x02),...Array(32).fill(0x33),...Array(32).fill(0x11)]);
  assert.equal(graphics.layers[0].data[0],0x80000001);
  assert.equal(graphics.layers[1].data[0],3);
  assert.deepEqual(graphics.tileset.tiles[0].animation,
    [{tileid:0,duration:100},{tileid:1,duration:200}]);
  assert.deepEqual(graphics.animations.slots[0].durations,[5,11]);
  assert.equal(graphics.layerImages.length,2);
  const map=buildOriginalGroundTiled(layout,graphics);
  assert.equal(map.tilesets[0].source,"tileset-original.tsj");
  assert.deepEqual(map.layers.slice(0,2).map(l=>l.data[0]),[3,0x80000001]);
  assert.deepEqual(map.layers.slice(2).flatMap(l=>l.objects.map(o=>o.id)),[1,2]);
  assert.equal(map.layers[2].visible,false);
  assert.equal(map.nextobjectid,3);
  const corrupted={...real,rgba:Buffer.alloc(real.rgba.length)};
  assert.throws(()=>buildGroundGraphicAtlas(corrupted,layout),/pixels differ/);
});
test("original editable atlas handles completely transparent maps",()=>{
  const bpl=Buffer.alloc(64); bpl.writeUInt16LE(1);
  const bpc=Buffer.alloc(16);
  bpc.writeUInt16LE(2,0); bpc.writeUInt16LE(2,2);
  bpc.writeUInt16LE(1,4); bpc.writeUInt16LE(1,14);
  const layout={widthTiles:1,heightTiles:1,widthChunks:1,heightChunks:1,
    chunkWidth:2,chunkHeight:2,chunkLayers:[[[0]]],collisionLayers:[]};
  const real=renderGroundPixels(bpl,bpc,null,layout);
  const graphics=buildGroundGraphicAtlas(real,layout);
  assert.equal(graphics.tileset.tilecount,1);
  assert.deepEqual(graphics.layers[0].data,[0]);
  assert.equal(graphics.pixelEquivalent,true);
});

test("BPL palette animation preserves RGBX frames and signed tick metadata",()=>{
  const bpl=Buffer.alloc(4+120+8+120);
  bpl.writeUInt16LE(2,0); bpl.writeUInt16LE(1,2);
  bpl.writeInt16LE(0,124); bpl.writeInt16LE(0,126);
  bpl.writeInt16LE(12,128); bpl.writeInt16LE(2,130);
  bpl.set([10,20,30,7],132);
  bpl.set([40,50,60,9],192);
  const decoded=decodeGroundPaletteAnimations(bpl);
  assert.equal(decoded.bytesConsumed,bpl.length);
  assert.equal(decoded.animations.length,1);
  const a=decoded.animations[0];
  assert.equal(a.palette,1); assert.equal(a.durationTicks,12); assert.equal(a.frameCount,2);
  assert.deepEqual(a.framesRgbx.map(f=>f[1]),[[10,20,30,7],[40,50,60,9]]);
  assert.throws(()=>decodeGroundPaletteAnimations(bpl.subarray(0,-1)),/Invalid BPL animation frame count/);
  assert.deepEqual(decodeGroundPaletteAnimations(Buffer.from([1,0,0,0,...Array(60).fill(0)])).animations,[]);
});

test("ground navigation preserves half-tile and current-coordinate flags",()=>{
  assert.deepEqual(decodeCompactGroundPosition(Buffer.from([9,40,2,4]),0),
    {xTiles:9,yTiles:40,xFlags:2,yFlags:4,x:76,y:null});
});
test("ground exit decoder never promotes a conditional prefix to a direct warp",()=>{
  const rom=Buffer.alloc(64);
  rom[0]=0xf6; rom[16]=1; rom.writeInt16LE(-1,18); rom.writeInt32LE(4,20);
  rom[32]=0xf0;
  const direct=readGroundExitScript(rom,0);
  assert.equal(direct.status,"direct-request");
  assert.equal(direct.targetMapId,4);
  assert.equal(direct.requestArgument,-1);
  rom[0]=0x20;
  assert.equal(readGroundExitScript(rom,0).status,"requires-script-interpreter");
  assert.equal(readGroundExitScript(rom.subarray(0,32),0).status,"requires-script-interpreter");
});
test("navigation locates authentic event-sector-group-header pointer chain",()=>{
  const rom=Buffer.alloc(0x1000);
  const pointer=(at,to)=>rom.writeUInt32LE(0x08000000+to,at);
  const array=(at,count,to)=>{rom.writeUInt32LE(count,at);pointer(at+4,to);};
  // Header -> group -> sector -> lives / events / station.
  array(0x100,1,0x140);
  array(0x140,1,0x180);
  array(0x180,1,0x200);
  array(0x198,1,0x240);
  array(0x1a0,1,0x280);
  rom.set([0,2,0,0,9,40,2,2],0x200);
  rom.set([3,12,0,0,0,35,0,0],0x240);
  pointer(0x248,0x2a0);
  rom.writeInt16LE(2,0x2a2); pointer(0x2a8,0x300);
  rom[0x300]=1; rom.writeInt16LE(-1,0x302); rom.writeInt32LE(4,0x304);
  rom[0x310]=0xf0;
  pointer(0x280,0x2c0);
  rom.writeInt16LE(1,0x2c2); pointer(0x2c8,0x340);
  rom[0x340]=0xef;
  const anchor={id:"TEST",mapId:1,groups:1,sectors:1,events:[[3,12,0,35]]};
  const result=locateGroundScriptHeader(rom,anchor);
  assert.deepEqual(result.candidateOffsets,[0x100]);
  const data=decodeGroundScriptHeader(rom,0x100);
  const sector=data.groups[0].sectors[0];
  assert.equal(sector.lives[0].position.x,76);
  assert.equal(sector.events[0].position.y,280);
  assert.equal(sector.events[0].width,24);
  assert.equal(sector.events[0].height,96);
  assert.equal(sector.events[0].transition.targetMapId,4);
  assert.equal(sector.stations[0].type,1);
  pointer(0x248,0x1000);
  assert.equal(locateGroundScriptHeader(rom,anchor).data,null);
});
test("ground script map IDs require independent town anchors and shared base table",()=>{
  const rom=Buffer.alloc(0x2000);
  const at=0x100;
  const known=[0,1,2,4,5,6,8,9,12].map(mapId=>({mapId,data:{headerOffset:0x800+mapId*16}}));
  for(const x of known)rom.writeUInt32LE(0x08000000+x.data.headerOffset,at+x.mapId*4);
  rom.writeUInt32LE(rom.readUInt32LE(at+8),at+12);
  for(let i=9;i<105;i++)rom.writeUInt32LE(0x08000000+0x800+((i-9)%6<3?9:12)*16,at+i*4);
  assert.deepEqual(locateGroundMapScriptTable(rom,known),{offset:at,verifiedAnchors:9});
  rom.writeUInt32LE(0,at+100*4);
  assert.equal(locateGroundMapScriptTable(rom,known),null);
});
test("navigation CLI is independent of map replacement",()=>{
  assert.equal(parseGroundArgs(["--rom","test.gba","--navigation"]).navigation,true);
  assert.throws(()=>parseGroundArgs(["--rom","test.gba","--navigation","--all"]),/independently/);
});

test("regional navigation table diagnostic reports shifted anchors without treating them as US IDs",()=>{
  const rom=Buffer.alloc(0x3000),at=0x100;
  const known=[0,2,4,5,6,8,12].map(mapId=>({id:"MAP_"+mapId,mapId,data:{headerOffset:0x1000+mapId*16}}));
  const write=(index,offset)=>rom.writeUInt32LE(0x08000000+offset,at+index*4);
  for(const x of known)write(x.mapId===0?0:x.mapId+1,x.data.headerOffset);
  write(4,known[1].data.headerOffset);
  for(let i=0;i<96;i++)write(10+i,i%6<3?0x1090:0x10c0);
  const candidates=inspectGroundMapTableCandidates(rom,known);
  assert.equal(candidates.length,1);
  assert.deepEqual(candidates[0].anchors.find(a=>a.referenceMapId===2).indices,[3,4]);
  assert.deepEqual(candidates[0].patterns.find(p=>p.first===10),{first:10,outside:0x1090,inside:0x10c0,matched:96});
  assert.equal(locateGroundMapScriptTable(rom,known),null);
});
test("debug and return only do not represent a conditional exit",()=>{
  const rom=Buffer.alloc(32);
  rom[0]=0xf6;rom[16]=0xef;
  assert.equal(readGroundExitScript(rom,0).status,"no-ground-request");
});

test("European ground commands have a corroborated 24-byte stride",()=>{
  const rom=Buffer.alloc(48);
  rom[0]=1;rom.writeInt16LE(-1,2);rom.writeInt32LE(2,4);
  rom[24]=0xf0;
  const direct=readGroundExitScript(rom,0,24);
  assert.equal(direct.status,"direct-request");
  assert.equal(direct.targetMapId,2);
  assert.equal(direct.prefix.length,2);
  assert.equal(readGroundExitScript(rom,0,16).status,"requires-script-interpreter");
  assert.equal(readGroundExitScript(rom.subarray(0,47),0,24).status,"requires-script-interpreter");
  rom[20]=1;
  assert.equal(readGroundExitScript(rom,0,24).status,"requires-script-interpreter");
  rom[20]=0;rom[25]=1;
  assert.equal(readGroundExitScript(rom,0,24).status,"requires-script-interpreter");
});
test("B24P verifies split town and base headers against native table and full event fingerprints",()=>{
  const rom=Buffer.alloc(0x40000);
  rom.write("B24P",0xac);
  const at=0x1000;let cursor=0x2000;
  const allocate=n=>{const p=cursor;cursor+=(n+3)&~3;return p;};
  const pointer=(p,to)=>rom.writeUInt32LE(0x08000000+to,p);
  const array=(p,count,to)=>{rom.writeUInt32LE(count,p);pointer(p+4,to);};
  const build=(a,groups,targets=[])=>{
    const header=allocate(12),g=allocate(groups*8),sectors=allocate(a.sectors*40);
    const events=allocate(a.events.length*12);
    array(header,groups,g);array(g,a.sectors,sectors);
    array(sectors+24,a.events.length,events);
    const station=allocate(4),stationRef=allocate(12),stationScript=allocate(24);
    array(sectors+32,1,station);pointer(station,stationRef);pointer(stationRef+8,stationScript);
    rom.writeInt16LE(1,stationRef+2);rom[stationScript]=0xef;
    for(const [i,[w,h,x,y]] of a.events.entries()){
      const e=events+i*12,ref=allocate(12),script=allocate(48);
      rom.set([w,h,0,0,x,y,0,0],e);pointer(e+8,ref);pointer(ref+8,script);
      rom.writeInt16LE(2,ref+2);
      if(targets[i]===undefined)rom[script]=0xef;
      else{rom[script]=1;rom.writeInt16LE(-1,script+2);rom.writeInt32LE(targets[i],script+4);rom[script+24]=0xf0;}
    }
    return header;
  };
  const anchors=GROUND_NAVIGATION_ANCHORS;
  const rules=[
    ["SQUARE",0,[]],["WHISCASH_POND",3,[2]],["PELIPPER_POST_OFFICE",5,[2,6]],
    ["PELIPPER_POST_OFFICE_INSIDE",6,[5]],["MAKUHITA_DOJO",7,[2]],
    ["LUMINOUS_CAVE",8,[3]],["TEAM_BASE_INSIDE",13,[10]]
  ];
  const initial=rules.map(([id,native,targets])=>{
    const a=anchors.find(x=>x.id===id),p=build(a,a.groups,targets);
    pointer(at+native*4,p);
    return {...a,data:decodeGroundScriptHeader(rom,p),candidateOffsets:[p]};
  });
  rom.writeUInt32LE(rom.readUInt32LE(at+3*4),at+4*4);
  for(const [id,index,groups] of [["POKEMON_SQUARE",1,25],["POKEMON_SQUARE",2,30],
      ["TEAM_BASE_OUTSIDE",9,48],["TEAM_BASE_OUTSIDE",10,60]]){
    const a=anchors.find(x=>x.id===id);pointer(at+index*4,build(a,groups));
  }
  for(let i=10;i<106;i++)rom.writeUInt32LE(rom.readUInt32LE(at+((i-10)%6<3?10:13)*4),at+i*4);
  const candidates=inspectGroundMapTableCandidates(rom,initial);
  const p=resolveEuropeanNavigationProfile(rom,initial,candidates);
  assert.equal(p.located.length,11);
  assert.equal(p.table.commandStride,24);
  assert.deepEqual(p.table.commandCalibration,{matched:7,expected:7});
  assert.equal(p.table.bindings.length,106);
  assert.equal(p.table.bindings[2].id,"POKEMON_SQUARE");
  assert.equal(p.table.bindings[10].id,"TEAM_BASE_OUTSIDE");
  assert.equal(p.located.find(x=>x.id==="POKEMON_SQUARE_EU_VARIANT").data.groups.length,25);
  const e=initial.find(x=>x.id==="WHISCASH_POND").data.groups[0].sectors[0].events[0];
  rom[e.ref.scriptOffset+24]=0;
  const unknown=resolveEuropeanNavigationProfile(rom,initial,candidates);
  assert.equal(unknown.table.commandStride,null);
  assert.equal(unknown.located.find(x=>x.id==="WHISCASH_POND").data.groups[0].sectors[0].events[0].transition.status,"unverified-regional-command-format");
  const variant=p.located.find(x=>x.id==="POKEMON_SQUARE_EU_VARIANT");
  rom[variant.data.groups[0].sectors[0].events[0].offset+4]=1;
  assert.equal(resolveEuropeanNavigationProfile(rom,initial,candidates),null);
});
test("owner B24P navigation table and regional command format are verified",
  {skip:!realRom},()=>{
    const result=extractGroundNavigation(readFileSync(realRom));
    assert.equal(result.summary.verifiedHeaders,11);
    assert.equal(result.scriptMapTable.profile,"B24P-split-town-and-base");
    assert.equal(result.scriptMapTable.offset,2603716);
    assert.equal(result.scriptMapTable.commandStride,24);
    assert.ok(result.summary.resolvedTownTargets>=7);
    const pond=result.maps.find(x=>x.id==="WHISCASH_POND");
    const exit=pond.groups[0].sectors[0].events[0].transition;
    assert.equal(exit.targetMap,"POKEMON_SQUARE");
    assert.equal(exit.enabled,false);
});

function arrivalFixture(stride=24){
  const start=0x100;
  // Explicit cases for IDs 3 and 5. A default branch is not inferred.
  const instructions=[
    [0xc0,0,15,0],[0xcc,0,1,3],[0xcc,0,2,5],[0xe7,0,3,0],
    [0xf4,0,1,0],[0x0d,2,0,0],[0xe7,0,3,0],
    [0xf4,0,2,0],[0x0c,1,4,0],[0xf4,0,3,0],[0xef,0,0,0]
  ];
  const refOffset=start+instructions.length*stride,rom=Buffer.alloc(refOffset+12);
  instructions.forEach(([op,b,short,a],i)=>{
    const p=start+i*stride;rom[p]=op;rom[p+1]=b;
    rom.writeInt16LE(short,p+2);rom.writeInt32LE(a,p+4);
  });
  return {rom,stride,ref:{scriptOffset:start,refOffset,type:1}};
}
test("arrival dispatch preserves native previous-map branches and explicit sector selection",()=>{
  const {rom,stride,ref}=arrivalFixture();
  const d=readBoundedStationCommands(rom,ref,stride);
  assert.equal(d.status,"bounded");
  const [dispatch]=inspectArrivalDispatches(d.commands);
  assert.equal(dispatch.variableId,15);
  assert.deepEqual(dispatch.cases.map(c=>[c.sourceNativeMapId,c.selection.group,c.selection.sector]),[[3,0,2],[5,4,1]]);
  assert.equal(dispatch.defaultSelection,null);
  assert.equal(dispatch.reachability,"not-evaluated");
  assert.equal(readBoundedStationCommands(rom,{...ref,refOffset:ref.refOffset-1},stride).status,"unknown-script-bound");
  assert.equal(readBoundedStationCommands(rom,{...ref,refOffset:ref.refOffset-24},stride).status,"unverified-script-end");
});
test("arrival evidence refuses unsupported branch, duplicate label and relative selection",()=>{
  const {rom,stride,ref}=arrivalFixture();
  const cmd=readBoundedStationCommands(rom,ref,stride).commands;
  const unsupported=cmd.map((c,i)=>i===5?{...c,op:0xea}:c);
  assert.equal(inspectArrivalDispatches(unsupported)[0].cases[0].selection,null);
  const duplicate=cmd.map((c,i)=>i===7?{...c,argShort:1}:c);
  assert.equal(inspectArrivalDispatches(duplicate)[0].cases[0].selection,null);
  const relative=cmd.map((c,i)=>i===5?{...c,argShort:-1}:c);
  assert.equal(inspectArrivalDispatches(relative)[0].cases[0].selection,null);
});
test("arrival evidence joins logical source aliases with actual target header without enabling warps",()=>{
  const {rom,stride,ref}=arrivalFixture(16);
  const source={id:"POND",headerOffset:8,spawnCandidates:[],groups:[{group:0,sectors:[{
    sector:0,stations:[],events:[{offset:42,position:{x:1,y:2},width:8,height:8,
      transition:{status:"direct-request",targetMapId:2}}]}]}]};
  const placement={group:0,sector:2,position:{x:76,y:320},active:false};
  const target={id:"TOWN",headerOffset:16,spawnCandidates:[placement],
    groups:[{group:0,sectors:[{sector:0,stations:[ref],events:[]}]}]};
  const table={commandStride:stride,bindings:[
    {id:"TOWN",nativeMapId:2,headerOffset:16},
    {id:"POND",nativeMapId:3,headerOffset:8},
    {id:"POND_OPEN",nativeMapId:4,headerOffset:8}]};
  const data=buildGroundArrivalEvidence(rom,[source,target],table);
  assert.equal(data.summary.directEdges,1);
  assert.equal(data.summary.edgesWithArrivalEvidence,1);
  const edge=data.edges[0];
  assert.deepEqual(edge.sourceNativeMapIds,[3,4]);
  assert.equal(edge.arrivalEvidence[0].sourceNativeMapId,3);
  assert.deepEqual(edge.arrivalEvidence[0].placements,[placement]);
  assert.equal(edge.enabled,false);
  assert.equal(buildGroundArrivalEvidence(rom,[source,target],null).status,"unverified-navigation-profile");
});

test("native named variable table recovers shifted GROUND_GETOUT index",()=>{
  const rom=Buffer.alloc(0x4000),table=0x100,variableId=18;
  const records=[[0,"VERSION"],[1,"CONDITION"],[2,"SCENARIO_SELECT"],[3,"SCENARIO_MAIN"],
    [16,"GROUND_ENTER"],[17,"GROUND_ENTER_LINK"],[18,"GROUND_GETOUT"],
    [19,"GROUND_MAP"],[20,"GROUND_PLACE"]];
  let stringOffset=0x1000;
  for(const [index,name] of records){
    const row=table+index*16;
    rom.write(name+"\0",stringOffset,"ascii");
    rom.writeUInt32LE(0x08000000+stringOffset,row+12);
    if(index===variableId){rom.writeInt16LE(5,row);rom.writeInt16LE(1,row+8);}
    stringOffset+=name.length+1;
  }
  assert.deepEqual(locateGroundGetoutVariable(rom),{variableId,tableOffset:table,
    recordOffset:table+variableId*16,source:"native-named-script-variable-table"});
  assert.equal(calibrateArrivalVariable(rom,[],{commandStride:24}).variableId,18);
  rom.writeUInt32LE(0,table+19*16+12);
  assert.equal(locateGroundGetoutVariable(rom),null);
});
test("regional arrival variable requires both independent native station fingerprints",()=>{
  const {rom,ref,stride}=arrivalFixture();
  const cmds=readBoundedStationCommands(rom,ref,stride).commands.map(c=>({...c}));
  cmds[0].argShort=23;
  cmds[1].arg1=2;
  cmds[8].argShort=0;cmds[8].argByte=2;
  cmds[5].argByte=1;
  const pond=cmds.map(c=>({...c}));pond[2].arg1=8;
  const office=cmds.map(c=>({...c}));office[2].arg1=6;
  office[2].op=0xcd;office[2].argByte=2;
  const roots=[{map:"WHISCASH_POND",commands:pond},{map:"PELIPPER_POST_OFFICE",commands:office}];
  assert.equal(calibrateArrivalVariable(rom,roots,{commandStride:24}).variableId,23);
  assert.equal(calibrateArrivalVariable(rom,roots.slice(0,1),{commandStride:24}),null);
  office[0].argShort=24;
  assert.equal(calibrateArrivalVariable(rom,roots,{commandStride:24}),null);
});

test("arrival dispatch follows a proven comparison fallthrough but rejects mixed predicates",()=>{
  const {rom,stride,ref}=arrivalFixture();
  const commands=readBoundedStationCommands(rom,ref,stride).commands;
  const fallthrough=commands.map((c,i)=>i===3?{...c,op:0x0d,argShort:0,argByte:3}:c);
  const d=inspectArrivalDispatches(fallthrough)[0];
  assert.equal(d.defaultSelection.sector,3);
  assert.deepEqual(d.defaultExcludedSourceIds,[3,5]);
  const mixed=fallthrough.map((c,i)=>i===2?{...c,op:0xcd,argByte:6}:c);
  assert.equal(inspectArrivalDispatches(mixed)[0].defaultSelection,null);
  const malformed=fallthrough.map((c,i)=>i===2?{...c,trailingZero:false}:c);
  assert.equal(inspectArrivalDispatches(malformed)[0].defaultSelection,null);
});
test("arrival fallthrough excludes explicit source cases even if their placement is absent",()=>{
  const {rom,stride,ref}=arrivalFixture(16);
  const p=ref.scriptOffset+3*stride;
  rom[p]=0x0d;rom[p+1]=3;rom.writeInt16LE(0,p+2);
  const source={id:"SOURCE",headerOffset:8,spawnCandidates:[],groups:[{group:0,sectors:[{
    sector:0,stations:[],events:[{offset:42,position:{x:1,y:2},width:8,height:8,
      transition:{status:"direct-request",targetMapId:2}}]}]}]};
  const placement={group:0,sector:3,position:{x:76,y:320},active:false};
  const target={id:"TOWN",headerOffset:16,spawnCandidates:[placement],
    groups:[{group:0,sectors:[{sector:0,stations:[ref],events:[]}]}]};
  const table={commandStride:stride,bindings:[
    {id:"TOWN",nativeMapId:2,headerOffset:16},
    {id:"SOURCE",nativeMapId:3,headerOffset:8},
    {id:"SOURCE_ALIAS",nativeMapId:4,headerOffset:8}]};
  const result=buildGroundArrivalEvidence(rom,[source,target],table);
  assert.equal(result.edges[0].arrivalStatus,"fallthrough-case-candidate");
  assert.deepEqual(result.edges[0].arrivalEvidence.map(a=>a.sourceNativeMapId),[4]);
  assert.equal(result.edges[0].enabled,false);
  assert.equal(result.summary.edgesWithFallthroughOnly,1);
});
test("root-only placement evidence is not counted as source-specific arrival evidence",()=>{
  const rom=Buffer.alloc(32);
  rom[0]=0x0d;rom[1]=1;rom[16]=0xef;
  const ref={scriptOffset:0,refOffset:32,type:1};
  const source={id:"OUTSIDE",headerOffset:8,spawnCandidates:[],groups:[{group:0,sectors:[{
    sector:0,stations:[],events:[{offset:42,position:{x:1,y:2},width:8,height:8,
      transition:{status:"direct-request",targetMapId:2}}]}]}]};
  const target={id:"INSIDE",headerOffset:16,spawnCandidates:[{group:0,sector:1,position:{x:8,y:16}}],
    groups:[{group:0,sectors:[{sector:0,stations:[ref],events:[]}]}]};
  const table={commandStride:16,bindings:[{id:"INSIDE",nativeMapId:2,headerOffset:16},
    {id:"OUTSIDE",nativeMapId:3,headerOffset:8}]};
  const result=buildGroundArrivalEvidence(rom,[source,target],table);
  assert.equal(result.edges[0].arrivalStatus,"root-selection-candidate");
  assert.equal(result.edges[0].arrivalEvidence.length,0);
  assert.equal(result.edges[0].rootSelectionEvidence.length,1);
  assert.equal(result.summary.edgesWithArrivalEvidence,0);
  assert.equal(result.summary.edgesWithRootOnly,1);
  assert.equal(result.edges[0].enabled,false);
});


test("arrival collision audit preserves half-tile coordinates and separates all native layers",()=>{
  const layout={widthTiles:2,heightTiles:1,declaredCollisionLayers:2,
    collisionLayers:[[[0,1]],[[0,0]]]};
  const pos=(x,y=4)=>({x,y,xFlags:2,yFlags:2});
  assert.equal(validateArrivalPosition(pos(4),layout).status,"clear-on-all-layers");
  assert.equal(validateArrivalPosition(pos(12),layout).status,"layer-dependent");
  assert.equal(validateArrivalPosition(pos(20),layout).status,"out-of-bounds");
  assert.equal(validateArrivalPosition({...pos(4),xFlags:4},layout).status,"unsupported-position");
  assert.equal(validateArrivalPosition(pos(4),{...layout,collisionLayers:[]}).status,"collision-unavailable");
  assert.equal(validateArrivalPosition(pos(4),{...layout,collisionLayers:[[[1,1]],[[1,1]]]}).status,"blocked-on-all-layers");
});

test("arrival graphics bind only exact native resource rows, not script aliases",()=>{
  const rom=Buffer.alloc(8192),offset=256;
  const square=CATALOG.find(m=>m.id==="POKEMON_SQUARE");
  const extra={...square,id:"POKEMON_SQUARE_EU_T01P00",bpl:"T01P00"};
  const profile={tableOffset:offset,extraMaps:[extra]};
  const archive=new Map();
  let next=4096;
  const write=(id,r)=>{
    const names=[r.bpl,r.bpc,r.bma,...Array.from({length:4},(_,i)=>
      r.bpa.find(n=>n.endsWith(String(i+1)))??null)];
    for(const [i,n] of names.entries()){
      if(!n)continue;
      archive.set(n,{});
      rom.write(n,next,"ascii");
      rom.writeUInt32LE(0x08000000+next,offset+id*28+i*4);
      next+=n.length+1;
    }
  };
  write(1,extra);write(2,square);write(9,CATALOG[9]);write(10,CATALOG[10]);write(13,CATALOG[13]);
  const table={profile:"B24P-split-town-and-base",commandStride:24,bindings:[
    {nativeMapId:1,id:"POKEMON_SQUARE_EU_VARIANT"},
    {nativeMapId:2,id:"POKEMON_SQUARE"},
    {nativeMapId:9,id:"TEAM_BASE_OUTSIDE_EU_VARIANT"},
    {nativeMapId:10,id:"TEAM_BASE_OUTSIDE"},
    {nativeMapId:13,id:"TEAM_BASE_INSIDE"}]};
  const bound=bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive);
  assert.equal(bound.get(1).graphicMap,extra.id);
  assert.equal(bound.get(2).bma,square.bma);
  assert.equal(bound.has(9),false);
  assert.equal(bound.has(10),false);
  assert.equal(bound.has(13),false);
  const conversion={status:"verified-conversion-pattern",offset:512,rows:[
    {nativeMapId:10,fileId:10,type:1},{nativeMapId:13,fileId:13,type:2}]};
  const converted=bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion);
  assert.equal(converted.get(10).graphicMap,CATALOG[10].id);
  assert.equal(converted.get(13).graphicMap,CATALOG[13].id);
  rom.writeUInt32LE(0,offset+13*28+8);
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion).has(13),false);
  assert.equal(bindEuropeanArrivalGraphics(rom,null,table,CATALOG,archive).size,0);
});

test("arrival collision report preserves candidate provenance and never activates edges",()=>{
  const placement={position:{x:4,y:4,xFlags:2,yFlags:2},sourceOffset:77};
  const candidate={placements:[placement]};
  const edges=[{targetNativeMapId:1,enabled:false,arrivalEvidence:[candidate],rootSelectionEvidence:[candidate]},
    {targetNativeMapId:1,enabled:false,arrivalEvidence:[],rootSelectionEvidence:[candidate]},
    {targetNativeMapId:9,enabled:false,arrivalEvidence:[candidate],rootSelectionEvidence:[]}];
  const bindings=new Map([[1,{bma:"test"}]]);
  let reads=0;
  const audit=auditArrivalCollisions(edges,bindings,()=>{
    reads++;return {widthTiles:1,heightTiles:1,declaredCollisionLayers:1,collisionLayers:[[[0]]]};
  });
  assert.equal(reads,1);
  assert.equal(audit.summary.edgesWithClearCollisionCandidate,2);
  assert.equal(audit.summary.edgesWithClearSourceSpecificCandidate,1);
  assert.equal(audit.summary.collisionCheckedPlacements,4);
  assert.equal(audit.edges[0].collisionAudit.checks[0].sourceOffset,77);
  assert.equal(audit.edges[2].collisionAudit.checks[0].status,"unverified-graphic-binding");
  assert.ok(audit.edges.every(e=>e.enabled===false));
  assert.equal(edges[0].collisionAudit,undefined);
  const missing=auditArrivalCollisions(edges,bindings,()=>{throw Error("truncated");});
  assert.equal(missing.edges[0].collisionAudit.checks[0].status,"collision-unavailable");
});

test("BMA data NRL decodes byte deltas before original collision without guessing offsets",()=>{
  const fixture=bmaFixture();
  fixture.writeUInt16LE(1,8);
  // 6 tiles per row: literal 1,2; repeat 3 twice; two zero deltas.
  // Second row copies the previous; third XORs its first three cells.
  const data=Buffer.from([0xc1,1,2,0x81,3,1,0x05,0x82,1,0x02]);
  const bytes=Buffer.concat([fixture.subarray(0,16),data,fixture.subarray(16)]);
  const result=decodeRedGroundBma(bytes);
  assert.deepEqual(result.dataLayer,[[1,2,3,3,0,0],[1,2,3,3,0,0],[0,3,2,3,0,0]]);
  assert.equal(result.dataLayerOffset,16);
  assert.equal(result.dataLayerBytes,10);
  assert.equal(result.collisionOffset,26);
  assert.deepEqual(result.collisionLayers[0].map(r=>r.join("")),["111111","111111","000111"]);
  assert.equal(result.bytesConsumed,bytes.length);
  assert.equal(result.remainingBytes,0);
});
test("BMA data NRL refuses row overflow and truncation before collision",()=>{
  const fixture=bmaFixture();
  fixture.writeUInt16LE(1,8);
  assert.throws(()=>decodeRedGroundBma(Buffer.concat([fixture.subarray(0,16),Buffer.from([6])])),/data NRL row overflow/);
  assert.throws(()=>decodeRedGroundBma(Buffer.concat([fixture.subarray(0,16),Buffer.from([0xc1,1])])),/Truncated BMA NRL stream/);
});
test("owner B24P town and Pelipper interior decode data and declared collision",
  {skip:!realRom},()=>{
    const rom=readFileSync(realRom);
    const archive=findRedGroundArchive(rom);
    for(const [name,w,h] of [["T01P01m",120,90],["T01P04m",66,66]]){
      const result=decodeRedGroundBma(getResource(rom,archive,name,"bma").bytes);
      assert.equal(result.widthTiles,w);
      assert.equal(result.heightTiles,h);
      assert.equal(result.hasDataLayer,1);
      assert.equal(result.dataLayer.length,h);
      assert.ok(result.dataLayer.every(row=>row.length===w));
      assert.equal(result.collisionLayers.length,result.declaredCollisionLayers);
      assert.equal(result.collisionLayers.length,1);
      assert.equal(result.collisionLayers[0].length,h);
      assert.ok(result.collisionLayers[0].every(row=>row.length===w));
      assert.ok(result.dataLayerBytes>0);
      assert.ok(result.bytesConsumed>result.collisionOffset);
    }
});

test("ground conversion requires a unique town and 96-entry native base fingerprint",()=>{
  const rom=Buffer.alloc(8192),offset=128;
  const write=at=>{
    const town=[1,1,1,1,1,5,2,1,2];
    for(let id=0;id<106;id++){
      const p=at+id*12,inside=id>=10&&(id-10)%6>=3;
      rom.writeInt16LE(id<9?town[id]:inside?2:1,p);
      rom.writeInt16LE(id<9?id:inside?21:20,p+2);
      rom.writeInt16LE(id<10?id:id+1,p+4);
    }
  };
  write(offset);
  const result=locateEuropeanGroundConversion(rom);
  assert.equal(result.status,"verified-conversion-pattern");
  assert.equal(result.offset,offset);
  assert.equal(result.rows[10].fileId,11);
  assert.equal(result.rows[13].fileId,14);
  write(4096);
  assert.equal(locateEuropeanGroundConversion(rom).status,"ambiguous-conversion-table");
  rom.writeInt16LE(0,4096+13*12);
  assert.equal(locateEuropeanGroundConversion(rom).offset,offset);
  rom.writeInt16LE(0,offset+13*12);
  assert.equal(locateEuropeanGroundConversion(rom).status,"unverified-conversion-table");
});

test("base graphic association follows a nonidentity native file index and exact resources",()=>{
  const rom=Buffer.alloc(4096),offset=128;
  const extra={...CATALOG[1],id:"POKEMON_SQUARE_EU_T01P00",bpl:"T01P00"};
  const profile={tableOffset:offset,extraMaps:[extra]};
  const archive=new Map();
  const row=CATALOG[13],fileId=22;
  let pos=2048;
  for(const [i,name] of [row.bpl,row.bpc,row.bma].entries()){
    archive.set(name,{});
    rom.write(name,pos,"ascii");
    rom.writeUInt32LE(0x08000000+pos,offset+fileId*28+i*4);
    pos+=name.length+1;
  }
  const table={profile:"B24P-split-town-and-base",commandStride:24,
    bindings:[{nativeMapId:13,id:"TEAM_BASE_INSIDE"}]};
  const conversion={status:"verified-conversion-pattern",offset:64,
    rows:[{nativeMapId:13,type:2,fileId}]};
  const result=bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion);
  assert.equal(result.get(13).graphicMap,row.id);
  assert.equal(result.get(13).mapFileTableId,fileId);
  assert.equal(result.get(13).conversionTableOffset,64);
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive).size,0);
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,
    {...conversion,rows:[{nativeMapId:13,type:1,fileId}]}).size,0);
});

test("nested arrival dispatch retains dungeon-result predicates and reset provenance",()=>{
  const commands=[
    [0xc0,0,15,0],[0xcc,0,1,13],[0xef,0,0,0],
    [0xf4,0,1,0],[0xc0,0,31,0],[0xcc,0,2,4],
    [0xcd,2,3,5],[0xab,0,0,-1],[0x0d,4,0,0],
    [0xf4,0,2,0],[0x0d,2,0,0],[0xf4,0,3,0],[0x0d,3,0,0],[0xef,0,0,0]
  ].map(([op,argByte,argShort,arg1],i)=>({offset:i*16,op,argByte,argShort,arg1,arg2:0,trailingZero:true}));
  const c=inspectArrivalDispatches(commands)[0].cases[0];
  assert.equal(c.selection,null);
  assert.deepEqual(c.conditionalSelections.map(q=>q.selection.sector),[2,3,4]);
  assert.deepEqual(c.conditionalSelections.map(q=>q.conditions[0].operator),["eq","eq","not-in"]);
  assert.deepEqual(c.conditionalSelections[2].conditions[0].values,[4,5]);
  assert.equal(c.conditionalSelections[2].effects[0].opcode,0xab);
  assert.equal(c.conditionalSelections[2].reachability,"not-evaluated");
  const mixed=commands.map((q,i)=>i===6?{...q,argByte:6}:q);
  assert.equal(inspectArrivalDispatches(mixed)[0].cases[0].conditionalSelections.length,0);
  const unknown=commands.map((q,i)=>i===7?{...q,op:0xea}:q);
  assert.deepEqual(inspectArrivalDispatches(unknown)[0].cases[0].conditionalSelections.map(q=>q.selection.sector),[2,3]);
});
test("nested previous-map evidence fills only unresolved edges and never enables them",()=>{
  const instructions=[[0xc0,0,15,0],[0xcc,0,1,13],[0xef,0,0,0],
    [0xf4,0,1,0],[0xc0,0,31,0],[0xcc,0,2,4],[0xab,0,0,-1],
    [0x0d,4,0,0],[0xf4,0,2,0],[0x0d,2,0,0],[0xef,0,0,0]];
  const stride=16,rom=Buffer.alloc(instructions.length*stride);
  instructions.forEach(([op,b,s,a],i)=>{
    const p=i*stride;rom[p]=op;rom[p+1]=b;rom.writeInt16LE(s,p+2);rom.writeInt32LE(a,p+4);
  });
  const ref={scriptOffset:0,refOffset:rom.length,type:1};
  const source={id:"INSIDE",headerOffset:8,spawnCandidates:[],groups:[{group:0,sectors:[{
    sector:0,stations:[],events:[{offset:42,position:{x:1,y:2},width:8,height:8,
      transition:{status:"direct-request",targetMapId:10}}]}]}]};
  const target={id:"OUTSIDE",headerOffset:16,spawnCandidates:[
    {group:0,sector:2,position:{x:8,y:16}},
    {group:0,sector:4,position:{x:16,y:16}}],
    groups:[{group:0,sectors:[{sector:0,stations:[ref],events:[]}]}]};
  const table={commandStride:16,bindings:[
    {id:"OUTSIDE",nativeMapId:10,headerOffset:16},{id:"INSIDE",nativeMapId:13,headerOffset:8}]};
  const result=buildGroundArrivalEvidence(rom,[source,target],table);
  const edge=result.edges[0];
  assert.equal(edge.arrivalStatus,"conditional-case-candidate");
  assert.equal(edge.arrivalEvidence.length,2);
  assert.equal(edge.arrivalEvidence[1].conditions[0].operator,"not-in");
  assert.equal(edge.enabled,false);
  assert.equal(result.summary.edgesWithConditionalOnly,1);
  assert.equal(result.summary.unresolvedEdges,0);
  assert.equal(result.summary.edgesWithExplicitEvidence,0);
});

test("navigation Tiled separates inactive groups and sectors with native editable points and event rectangles",()=>{
  const position={x:12,y:8,xFlags:2,yFlags:0};
  const player={offset:100,kind:0,directionRaw:3,widthRaw:1,heightRaw:1,position,scriptOffsets:[null]};
  const event={offset:200,position,width:16,height:8,ref:{id:1,type:2},
    transition:{status:"direct-request",targetMapId:2,enabled:false}};
  const m={id:"TOWN",headerOffset:80,groups:[{group:0,sectors:[
    {sector:1,lives:[player],objects:[],effects:[],events:[event]},
    {sector:2,lives:[{...player,offset:110}],objects:[],effects:[],events:[]}]}]};
  const result=buildNavigationTiled(m,{nativeMapId:1,graphicMap:"TOWN"},{widthTiles:8,heightTiles:8},
    {image:"../../town/map-original.png",edges:[{sourceMap:"TOWN",sourceGroup:0,sourceSector:1,eventOffset:200,
      arrivalStatus:"conditional-case-candidate",arrivalEvidence:[],rootSelectionEvidence:[]}]});
  assert.equal(result.map.layers[0].type,"imagelayer");
  const group=result.map.layers[1],sectors=group.layers;
  assert.equal(group.visible,false);
  assert.ok(sectors.every(s=>s.visible===false));
  const points=sectors[0].layers[0].objects,events=sectors[0].layers[1].objects;
  assert.equal(points[0].point,true);
  assert.equal(points[0].x,12);
  assert.equal(events[0].width,16);
  assert.equal(events[0].properties.find(p=>p.name==="enabled").value,false);
  assert.equal(events[0].properties.find(p=>p.name==="arrivalStatus").value,"conditional-case-candidate");
  assert.equal(result.counts.spawnCandidates,2);
  assert.equal(result.counts.events,1);
  assert.equal(result.map.nextobjectid,4);
});
test("navigation Tiled retains unsupported positions in sidecar and flags out-of-bounds without relocation",()=>{
  const entity={offset:1,kind:4,directionRaw:0,widthRaw:1,heightRaw:1,scriptOffsets:[],
    position:{x:null,y:0,xFlags:4,yFlags:0}};
  const m={id:"X",headerOffset:0,groups:[{group:0,sectors:[{sector:0,lives:[],
    objects:[entity,{...entity,offset:2,position:{x:80,y:0,xFlags:0,yFlags:0}}],effects:[],events:[]}]}]};
  const result=buildNavigationTiled(m,{nativeMapId:0,graphicMap:"X"},{widthTiles:4,heightTiles:4});
  assert.equal(result.unplaced.length,1);
  assert.deepEqual(result.unplaced[0].record,entity);
  assert.equal(result.counts.objects,1);
  const object=result.map.layers[0].layers[0].layers[0].objects[0];
  assert.equal(object.x,80);
  assert.equal(object.properties.find(p=>p.name==="anchorWithinMap").value,false);
  assert.equal(result.map.tilesets.length,0);
});

test("native graphic binding diagnostic explains omitted conversion without relaxing semantic checks",()=>{
  const rom=Buffer.alloc(4096),offset=128;
  const extra={...CATALOG[1],id:"POKEMON_SQUARE_EU_T01P00",bpl:"T01P00"};
  const profile={tableOffset:offset,extraMaps:[extra]};
  const archive=new Map(),record=CATALOG.find(r=>r.id==="UNK_9");
  assert.ok(record);
  const names=[record.bpl,record.bpc,record.bma,...Array.from({length:4},(_,i)=>
    record.bpa.find(n=>n.endsWith(String(i+1)))??null)];
  let pos=2048;
  for(const [i,name] of names.entries()){
    if(!name)continue;
    archive.set(name,{});
    rom.write(name,pos,"ascii");rom.writeUInt32LE(0x08000000+pos,offset+9*28+i*4);
    pos+=name.length+1;
  }
  const table={profile:"B24P-split-town-and-base",commandStride:24,
    bindings:[{nativeMapId:9,id:"TEAM_BASE_OUTSIDE_EU_VARIANT",headerOffset:32}]};
  const conversion={status:"verified-conversion-pattern",offset:64,
    rows:[{nativeMapId:9,type:1,fileId:9}]};
  const diagnostics=new Map();
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion,diagnostics).size,0);
  assert.equal(diagnostics.get(9).status,"script-resource-semantic-mismatch");
  assert.deepEqual(diagnostics.get(9).catalogMatches,["UNK_9"]);
  conversion.rows[0].fileId=-1;
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion,diagnostics).size,0);
  assert.equal(diagnostics.get(9).status,"no-static-file-index");
});
test("navigation Tiled filters shared base arrival evidence by native source without activating events",()=>{
  const m={id:"BASE",headerOffset:1,groups:[{group:0,sectors:[{sector:0,
    events:[{offset:30,position:{x:8,y:8,xFlags:0,yFlags:0},width:8,height:8,
      transition:{status:"direct-request",targetMapId:13,enabled:false}}]}]}]};
  const edges=[{sourceMap:"BASE",sourceGroup:0,sourceSector:0,eventOffset:30,
    targetNativeMapId:13,arrivalStatus:"explicit-case-candidate",arrivalEvidence:[
      {sourceNativeMapId:10,kind:"explicit-equality"},{sourceNativeMapId:11,kind:"comparison-fallthrough"}],
    rootSelectionEvidence:[{sourceNativeMapId:12}]}];
  const read=id=>{
    const result=buildNavigationTiled(m,{nativeMapId:id,graphicMap:"BASE"},{widthTiles:4,heightTiles:4},{edges});
    return Object.fromEntries(result.map.layers[0].layers[0].layers[0].objects[0].properties.map(p=>[p.name,p.value]));
  };
  assert.equal(read(10).nativeArrivalStatus,"explicit-case-candidate");
  assert.equal(JSON.parse(read(10).arrivalEvidence).length,1);
  assert.equal(JSON.parse(read(10).arrivalEvidence)[0].sourceNativeMapId,10);
  assert.equal(read(11).nativeArrivalStatus,"fallthrough-case-candidate");
  assert.equal(read(12).nativeArrivalStatus,"root-selection-candidate");
  assert.equal(read(16).nativeArrivalStatus,"no-candidate-for-native-source");
  assert.equal(read(16).enabled,false);
});

test("regional base variant binds only its native conversion and exact independent palette",()=>{
  const rom=Buffer.alloc(4096),offset=128;
  const extra={...CATALOG[1],id:"POKEMON_SQUARE_EU_T01P00",bpl:"T01P00"};
  const baseExtra={...CATALOG.find(m=>m.id==="TEAM_BASE_PIKACHU_BASIC"),
    id:"TEAM_BASE_OUTSIDE_EU_B01P00A",bpl:"B01P00A"};
  const profile={tableOffset:offset,extraMaps:[extra,baseExtra]};
  const archive=new Map();
  let pos=2048;
  for(const [i,name] of [baseExtra.bpl,baseExtra.bpc,baseExtra.bma,...baseExtra.bpa].entries()){
    archive.set(name,{});
    rom.write(name,pos,"ascii");
    rom.writeUInt32LE(0x08000000+pos,offset+10*28+i*4);
    pos+=name.length+1;
  }
  const table={profile:"B24P-split-town-and-base",commandStride:24,
    bindings:[{nativeMapId:9,id:"TEAM_BASE_OUTSIDE_EU_VARIANT"},
      {nativeMapId:10,id:"TEAM_BASE_OUTSIDE"}]};
  const conversion={status:"verified-conversion-pattern",offset:64,
    rows:[{nativeMapId:9,type:1,fileId:10},{nativeMapId:10,type:1,fileId:10}]};
  const diagnostics=new Map();
  const result=bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion,diagnostics);
  assert.equal(result.get(9).graphicMap,baseExtra.id);
  assert.equal(result.has(10),false);
  assert.equal(diagnostics.get(10).status,"script-resource-semantic-mismatch");
  archive.delete("B01P00A");
  assert.equal(bindEuropeanArrivalGraphics(rom,profile,table,CATALOG,archive,conversion).size,0);
});
test("owner B24P has a verified independent palette for native base ID 9",{skip:!realRom},()=>{
  const rom=readFileSync(realRom);
  const native=inspectNativeGroundArchives(rom)[0];
  const profile=resolveEuropeanMapProfile(rom,native);
  const archive=findRedGroundArchive(rom);
  const regional=profile.extraMaps.find(m=>m.id==="TEAM_BASE_OUTSIDE_EU_B01P00A");
  assert.ok(regional);
  assert.deepEqual([regional.bpl,regional.bpc,regional.bma,...regional.bpa],
    ["B01P00A","B01P01Ac","B01P01Am","B01P01A1"]);
  const conversion=locateEuropeanGroundConversion(rom);
  const data=extractGroundNavigation(rom);
  const bindings=bindEuropeanArrivalGraphics(rom,profile,data.scriptMapTable,CATALOG,archive,conversion);
  assert.equal(bindings.size,106);
  assert.equal(bindings.get(9).graphicMap,regional.id);
  assert.equal(bindings.get(9).mapFileTableId,10);
  assert.ok(getResource(rom,archive,regional.bpl,"bpl").bytes.length>0);
});

function nativeActorFixture(rom,at){
  const fixed=[8,9,52,108,413,97,164,11,413,40,304,304,304,304,184,0,12,10];
  const count=37+fixed.length,end=at+count*12;
  for(let id=0;id<count;id++){
    const p=at+id*12;
    rom.writeUInt16LE(id<4?1:id<10?2:id<30?3:5,p);
    rom.writeUInt16LE(id<37?(id===9?94:0):fixed[id-37],p+2);
    rom.writeUInt32LE(0x08000000+end,p+4);rom.writeUInt32LE(0x102,p+8);
  }
  rom.writeUInt32LE(0x2d,end);
  return count;
}
test("native actor table requires role prefix, fixed species fingerprints and unique bounded marker",()=>{
  const rom=Buffer.alloc(4096),offset=128,count=nativeActorFixture(rom,offset);
  const table=locateGroundActorTable(rom);
  assert.equal(table.status,"verified-native-actor-table");
  assert.equal(table.rows.length,count);
  assert.equal(table.offset,offset);
  assert.equal(describeGroundActor(37,table).speciesName,"WARTORTLE");
  assert.equal(describeGroundActor(0,table).role,"controlled-player");
  assert.equal(describeGroundActor(9,table).speciesId,null);
  assert.equal(describeGroundActor(36,table).status,"dynamic-actor");
  assert.equal(describeGroundActor(52,table).status,"unresolved-species");
  assert.equal(describeGroundActor(200,table).status,"unverified-actor");
  nativeActorFixture(rom,2048);
  assert.equal(locateGroundActorTable(rom).status,"ambiguous-actor-table");
  rom.writeUInt32LE(0,2048+count*12);
  assert.equal(locateGroundActorTable(rom).offset,offset);
  rom.writeUInt16LE(25,offset+37*12+2);
  assert.equal(locateGroundActorTable(rom).status,"unverified-actor-table");
});
test("actor annotation counts script placements, preserves unknown and dynamic actors in Tiled",()=>{
  const rom=Buffer.alloc(4096);
  nativeActorFixture(rom,128);
  const mk=kind=>({kind,offset:kind+100,directionRaw:0,widthRaw:1,heightRaw:1,
    position:{x:8,y:8,xFlags:0,yFlags:0},scriptOffsets:[]});
  const m={id:"TOWN",headerOffset:80,groups:[{group:0,sectors:[{sector:0,lives:[mk(0),mk(37),mk(200)]}]}]};
  const result=annotateGroundActors([m],locateGroundActorTable(rom));
  assert.equal(result.summary.actorPlacementRecords,3);
  assert.equal(result.summary.fixedSpeciesPlacements,1);
  assert.equal(result.summary.dynamicActorPlacements,1);
  assert.equal(result.summary.unresolvedActorPlacements,1);
  const overlay=buildNavigationTiled(m,{nativeMapId:2,graphicMap:"TOWN"},{widthTiles:8,heightTiles:8});
  const objects=overlay.map.layers[0].layers[0].layers[0].objects;
  assert.match(objects[1].name,/WARTORTLE/);
  assert.equal(JSON.parse(objects[1].properties.find(p=>p.name==="actorIdentity").value).speciesId,8);
  assert.equal(objects[1].properties.find(p=>p.name==="active").value,false);
  assert.equal(m.groups[0].sectors[0].lives[2].actor.status,"unverified-actor");
});

test("actor scenarios preserve alternatives, duplicate occurrences, slots and inactive Tiled metadata",()=>{
  const mk=(kind,offset)=>({kind,offset,directionRaw:2,widthRaw:1,heightRaw:1,
    position:{x:8,y:12,xFlags:0,yFlags:2},scriptOffsets:[100,null,200,null]});
  const a=mk(70,1000),b=mk(70,1024),c=mk(71,1048),d=mk(70,1072);
  const m={id:"TOWN",headerOffset:80,groups:[{group:0,sectors:[
    {sector:0,lives:[a,b,c]},{sector:1,lives:[d]}]}]};
  const result=buildGroundActorScenarioEvidence([m],[{headerOffset:80,group:0,sector:0,
    status:"bounded",scriptOffset:300,commands:[{op:0x0d,argShort:0,argByte:1,arg1:0,arg2:0,
      trailingZero:true,offset:324}]}]);
  assert.equal(result.summary.actorScenarioPlacements,4);
  assert.equal(result.summary.actorPlacementsWithSelectionSite,1);
  assert.equal(result.summary.actorSameSectorDuplicateKinds,1);
  assert.equal(a.actorScenario.coverage,"all-declared-group-sectors");
  assert.equal(a.actorScenario.sameSectorOccurrences,2);
  assert.equal(c.actorScenario.coverage,"subset-of-group-sectors");
  assert.equal(d.actorScenario.selectionSiteCount,1);
  assert.equal(d.actorScenario.activation,"not-evaluated");
  const record=result.headers[0].groups[0].sectors[1].placements[0];
  assert.deepEqual(record.scriptOffsets,[100,null,200,null]);
  assert.equal(record.position.y,12);
  assert.equal(record.active,false);
  const overlay=buildNavigationTiled(m,{nativeMapId:2,graphicMap:"TOWN"},{widthTiles:8,heightTiles:8});
  const props=overlay.map.layers[0].layers[0].layers[0].objects[0].properties;
  assert.equal(JSON.parse(props.find(p=>p.name==="actorScenario").value).activation,"not-evaluated");
  assert.equal(props.find(p=>p.name==="active").value,false);
});
test("actor scenarios accept station-relative operands and reject malformed selections without cross-header leakage",()=>{
  const mk=headerOffset=>({id:"MAP"+headerOffset,headerOffset,groups:[{group:0,sectors:[
    {sector:0,lives:[{kind:70,offset:headerOffset+24}]}]}]});
  const a=mk(80),b=mk(160);
  const c={op:0x0d,argShort:0,argByte:0,arg1:0,arg2:0,trailingZero:true,offset:324};
  const station={headerOffset:80,group:0,sector:0,status:"bounded",scriptOffset:300};
  const result=buildGroundActorScenarioEvidence([a,b],[
    {...station,commands:[c,{...c,op:0x0c},{...c,argShort:-1},{...c,argByte:7},
      {...c,trailingZero:false},{...c,arg1:1}]},
    {...station,headerOffset:160,status:"unknown-script-bound",commands:[c]},
    {...station,headerOffset:160,sector:3,commands:[c]}
  ]);
  assert.equal(result.summary.actorSelectionSites,3);
  assert.deepEqual(result.summary.actorSelectionOpcodes,{entities:1,lives:5});
  assert.equal(result.summary.actorRejectedSelectionSites,3);
  assert.equal(result.summary.actorRelativeSelectionSites,1);
  assert.equal(a.groups[0].sectors[0].lives[0].actorScenario.selectionSiteCount,3);
  assert.equal(b.groups[0].sectors[0].lives[0].actorScenario.selectionSiteCount,0);
  assert.equal(b.groups[0].sectors[0].lives[0].actorScenario.coverage,"single-declared-sector");
});

test("arrival pipeline retains both native selection opcodes for actor scenarios",()=>{
  const {rom,stride,ref}=arrivalFixture();
  const map={id:"TOWN",headerOffset:80,spawnCandidates:[],groups:[
    {group:0,sectors:[{sector:0,lives:[],events:[],stations:[ref]},
      {sector:2,lives:[{kind:70,offset:1000}],events:[],stations:[]}]},
    {group:4,sectors:[{sector:1,lives:[{kind:71,offset:1024}],events:[],stations:[]}]}]};
  const arrival=buildGroundArrivalEvidence(rom,[map],{commandStride:stride,bindings:[
    {id:"TOWN",nativeMapId:2,headerOffset:80}]});
  const station=arrival.stations[0];
  assert.equal(station.commands,undefined);
  assert.deepEqual(station.selectionCommands.map(c=>c.op),[0x0d,0x0c]);
  const result=buildGroundActorScenarioEvidence([map],arrival.stations);
  assert.equal(result.summary.actorSelectionSites,2);
  assert.equal(result.summary.actorPlacementsWithSelectionSite,2);
  assert.deepEqual(result.summary.actorSelectionOpcodes,{entities:1,lives:1});
  assert.equal(result.headers[0].groups[1].sectors[0].selectionSites[0].selectionKind,"entities");
});
test("actor scenario branch provenance is exact and never activates occurrences",()=>{
  const {rom,stride,ref}=arrivalFixture();
  const {commands}=readBoundedStationCommands(rom,ref,stride);
  const dispatches=inspectArrivalDispatches(commands);
  const map={id:"TOWN",headerOffset:80,groups:[
    {group:0,sectors:[{sector:0,lives:[]},{sector:2,lives:[{kind:70,offset:1000}]}]},
    {group:4,sectors:[{sector:1,lives:[{kind:71,offset:1024}]}]}]};
  const station={headerOffset:80,group:0,sector:0,status:"bounded",scriptOffset:ref.scriptOffset,
    selectionCommands:commands.filter(c=>[0x0c,0x0d].includes(c.op)),dispatches};
  const result=buildGroundActorScenarioEvidence([map],[station]);
  const site=result.headers[0].groups[1].sectors[0].selectionSites[0];
  assert.equal(site.branchEvidence[0].sourceNativeMapId,5);
  assert.equal(site.branchEvidence[0].kind,"previous-map-equality");
  assert.equal(site.active,false);
  assert.equal(result.summary.actorSelectionSitesWithBranchEvidence,2);
  dispatches[0].cases[1].selection.selectionOffset++;
  assert.equal(buildGroundActorScenarioEvidence([map],[station]).summary.actorSelectionSitesWithBranchEvidence,1);
});

test("relative actor selection follows signed native operands and preserves raw context evidence",()=>{
  const map={id:"TOWN",headerOffset:80,groups:[
    {group:0,sectors:[{sector:0,lives:[]},{sector:1,lives:[{kind:70,offset:900}]}]},
    {group:2,sectors:[{sector:0,lives:[{kind:71,offset:1000}]},{sector:1,lives:[{kind:72,offset:1024}]}]}]};
  const cmd=(argShort,argByte,offset)=>({op:0x0c,argShort,argByte,arg1:0,arg2:0,trailingZero:true,offset});
  const station={headerOffset:80,group:2,sector:1,status:"bounded",scriptOffset:300,
    selectionCommands:[cmd(-1,255,300),cmd(-2,0,324),cmd(0,128,348),cmd(2,7,372),cmd(-1,256,396)]};
  const result=buildGroundActorScenarioEvidence([map],[station]);
  assert.equal(result.summary.actorRelativeSelectionSites,3);
  assert.equal(result.summary.actorAbsoluteSelectionSites,0);
  assert.equal(result.summary.actorRejectedSelectionSites,2);
  const site=result.headers[0].groups[1].sectors[1].selectionSites[0];
  assert.equal(site.targetGroup,-1);
  assert.equal(site.targetSector,255);
  assert.equal(site.resolvedGroup,2);
  assert.equal(site.resolvedSector,1);
  assert.equal(site.operandResolution.signedSector,-1);
  assert.equal(site.active,false);
  assert.equal(result.headers[0].groups[0].sectors[1].selectionSites[0].operandResolution.signedSector,-128);
  assert.deepEqual(result.rejectedSelections.map(r=>r.reason),["target-sector-not-declared","invalid-selection-operands"]);
});
test("owner B24P actor scenarios recover relative station operands without runtime activation",
  {skip:!realRom},()=>{
    const data=extractGroundNavigation(readFileSync(realRom));
    const evidence=buildGroundActorScenarioEvidence(data.maps,data.arrivals.stations);
    assert.equal(evidence.summary.actorScenarioPlacements,1145);
    assert.equal(evidence.summary.actorAbsoluteSelectionSites,92);
    assert.ok(evidence.summary.actorRelativeSelectionSites>0);
    assert.ok(evidence.summary.actorPlacementsWithSelectionSite>197);
    assert.equal(evidence.summary.actorSelectionSites+evidence.summary.actorRejectedSelectionSites,365);
    assert.ok(evidence.headers.every(h=>h.groups.every(g=>g.sectors.every(s=>s.placements.every(p=>p.active===false)))));
});

test("actor script slots retain reference roles, defaults, shared pointers and exact bounds",()=>{
  const rom=Buffer.alloc(256);rom[48]=0xef;rom[96]=0xef;
  const a={kind:70,offset:180,position:{x:8,y:8,xFlags:0,yFlags:0},directionRaw:0,widthRaw:1,heightRaw:1,
    scriptOffsets:[null,48,96,null],actorScenario:{selectionSiteCount:0}};
  const b={...a,kind:71,offset:204,scriptOffsets:[null,null,96,null],actorScenario:{selectionSiteCount:1}};
  const map={id:"TOWN",headerOffset:220,groups:[{group:0,sectors:[{sector:0,lives:[a,b],
    stations:[{scriptOffset:48,refOffset:72}],events:[]}]}]};
  const evidence=buildGroundActorScriptEvidence(rom,[map],24);
  assert.equal(evidence.summary.actorScriptSlots,8);
  assert.equal(evidence.summary.actorUniqueScriptPointers,2);
  assert.equal(evidence.summary.actorBoundedScriptPointers,1);
  assert.equal(evidence.summary.actorUnlinkedPlacements,1);
  assert.equal(evidence.summary.actorUnlinkedPlacementsWithDirectScript,1);
  assert.equal(a.actorScripts[0].status,"no-explicit-initialization");
  assert.equal(b.actorScripts[1].defaultRoutine,"LIVES_MOVE_NORMAL");
  assert.equal(a.actorScripts[3].defaultRoutine,"LIVES_REPLY_NORMAL");
  assert.equal(evidence.scripts[1].uses.length,2);
  assert.equal(evidence.scripts[1].status,"unverified-script-bound");
  assert.equal(evidence.scripts[1].commands.length,0);
  assert.equal(evidence.scripts[1].firstCommand.opcode,0xef);
  const overlay=buildNavigationTiled(map,{nativeMapId:2,graphicMap:"TOWN"},{widthTiles:8,heightTiles:8});
  const props=overlay.map.layers[0].layers[0].layers[0].objects[0].properties;
  assert.equal(JSON.parse(props.find(p=>p.name==="actorScripts").value)[2].role,"conversation");
});
test("actor script reader refuses conflicting bounds and invalid pointers",()=>{
  const rom=Buffer.alloc(256);rom[48]=0xef;
  const live={kind:70,offset:180,scriptOffsets:[48,250,null,null]};
  const map={id:"TOWN",headerOffset:220,groups:[{group:0,sectors:[{sector:0,lives:[live],
    stations:[{scriptOffset:48,refOffset:72},{scriptOffset:48,refOffset:96}]}]}]};
  const result=buildGroundActorScriptEvidence(rom,[map],24);
  assert.equal(result.scripts[0].status,"ambiguous-script-bound");
  assert.equal(result.scripts[1].status,"invalid-script-pointer");
  assert.equal(live.actorScripts[2].defaultRoutine,"INCOMPLETE_TALK");
  assert.equal(result.summary.actorUnlinkedPlacements,0);
  assert.equal(buildGroundActorScriptEvidence(rom,[map],null).scripts[0].firstCommand,null);
});
test("owner B24P actor script inventory accounts for all placements and unlinked sectors",
  {skip:!realRom},()=>{
    const rom=readFileSync(realRom),data=extractGroundNavigation(rom);
    buildGroundActorScenarioEvidence(data.maps,data.arrivals.stations);
    const evidence=buildGroundActorScriptEvidence(rom,data.maps,data.scriptMapTable.commandStride);
    assert.equal(evidence.summary.actorScriptPlacements,1145);
    assert.equal(evidence.summary.actorScriptSlots,4580);
    assert.equal(evidence.summary.actorUnlinkedPlacements,152);
    assert.ok(evidence.summary.actorUniqueScriptPointers>0);
    assert.ok(evidence.summary.actorPlacementsWithConversationScript>0);
    assert.ok(evidence.unlinkedSectors.every(s=>s.placements.every(p=>p.active===false)));
});

test("actor structural spans use the next known record and preserve branches after an early return",()=>{
  const rom=Buffer.alloc(256);
  rom[24]=0xef;rom[48]=0xf4;rom[72]=0xf1;
  const a={kind:70,offset:96,scriptOffsets:[24,null,null,null]};
  const b={kind:71,offset:120,scriptOffsets:[null,null,null,null]};
  const map={id:"TOWN",headerOffset:200,groups:[{group:0,sectors:[{sector:0,lives:[a,b]}]}]};
  const evidence=buildGroundActorScriptEvidence(rom,[map],24);
  const entry=evidence.scripts[0];
  assert.equal(entry.status,"unverified-script-bound");
  assert.equal(entry.commands.length,0);
  assert.equal(entry.spanCandidate.status,"structural-span-candidate");
  assert.equal(entry.spanCandidate.boundary.offset,96);
  assert.deepEqual(entry.spanCandidate.commands.map(c=>c.op),[0xef,0xf4,0xf1]);
  assert.equal(evidence.summary.actorStructuralSpanCandidates,1);
  assert.equal(evidence.summary.actorBoundedScriptPointers,0);
});
test("actor structural spans reject malformed ends, partial records and invalid pointer words",()=>{
  const rom=Buffer.alloc(256),boundary={offset:72,kinds:["lives-record"]};
  rom[24]=0xef;rom[48]=0xed;
  assert.equal(inspectActorScriptSpan(rom,24,boundary,24).status,"unverified-script-end");
  rom[48]=0xf0;
  assert.equal(inspectActorScriptSpan(rom,24,{offset:71},24).status,"unknown-script-bound");
  rom.writeUInt32LE(123,36);
  assert.equal(inspectActorScriptSpan(rom,24,boundary,24).status,"invalid-pointer-word-in-span");
  rom.writeUInt32LE(0x08000090,36);
  assert.equal(inspectActorScriptSpan(rom,24,boundary,24).status,"structural-span-candidate");
  assert.equal(inspectActorScriptSpan(rom,24,null,24).status,"no-next-known-record");
});

test("actor interactions preserve message pointer words, native function IDs and scenario operands",()=>{
  const rom=Buffer.alloc(512);
  rom.write("Hola amigo",240,"ascii");rom.writeUInt32LE(0x080000f0,36);
  rom.writeUInt32LE(0x08000110,40);rom[272]=1;rom[273]=2;
  const command=(op,offset,argShort=0,argByte=0,arg1=0,arg2=0)=>({op,offset,argShort,argByte,arg1,arg2});
  const scripts={stride:24,scripts:[{scriptOffset:24,status:"unverified-script-bound",uses:[],
    spanCandidate:{status:"structural-span-candidate",commands:[
      command(0x34,24,70),command(0xe8,48,3),command(0xb9,72,12,4,7,2)]}},
    {scriptOffset:120,status:"unverified-script-bound",uses:[],spanCandidate:{status:"unknown-script-bound",commands:[command(0x34,120)]}}]};
  const report=buildGroundActorInteractionEvidence(rom,scripts);
  assert.equal(report.summary.actorInteractionAnalyzedScripts,1);
  assert.equal(report.summary.actorMessageCommands,1);
  assert.equal(report.summary.actorMessageTextPointerCandidates,1);
  assert.equal(report.messages[0].pointerWords[0].asciiPreview,"Hola amigo");
  assert.equal(report.messages[0].pointerWords[0].language,null);
  assert.equal(report.messages[0].pointerWords[1].status,"nontext-or-encoded-target");
  assert.equal(report.messages[0].pointerWords[2].status,"null-pointer");
  assert.equal(report.functions[0].functionIdRaw,3);
  assert.equal(report.scenarios[0].arg2,2);
  assert.equal(report.messages[0].active,false);
  assert.equal(report.messages[0].source,"structural-span-candidate");
});
test("actor message pointers reject invalid and unterminated targets without guessing language",()=>{
  const rom=Buffer.alloc(2200,65);
  assert.equal(inspectActorMessagePointer(rom,0).status,"null-pointer");
  assert.equal(inspectActorMessagePointer(rom,42).status,"invalid-pointer");
  assert.equal(inspectActorMessagePointer(rom,0x08000000).status,"no-bounded-null-terminator");
  rom[2199]=0;
  assert.equal(inspectActorMessagePointer(rom,0x08000000+2199).status,"empty-target");
  assert.equal(inspectActorMessagePointer(rom,0x08000000+2200).status,"invalid-pointer");
});

test("native function prefix requires exact names, IDs, types and unique pointer table",()=>{
  const rom=Buffer.alloc(1024);
  const reference=[["END_TALK",4,true],["WAIT_END_TALK_FUNC",4,true],["WAIT_END_EVENT_FUNC",4,true],["WAIT_START_FUNC",4,true]];
  const put=(start)=>reference.forEach(([name,type],id)=>{
    const nameAt=400+id*40,script=64+id*24,at=start+id*12;
    rom.write(name,nameAt,"ascii");rom[script]=0xef;
    rom.writeInt16LE(id,at);rom.writeInt16LE(type,at+2);
    rom.writeUInt32LE(0x08000000+nameAt,at+4);rom.writeUInt32LE(0x08000000+script,at+8);
  });
  put(224);
  const table=locateGroundFunctionTable(rom,24,reference);
  assert.equal(table.status,"verified-native-function-prefix");
  assert.equal(table.offset,224);
  const evidence=buildGroundFunctionEvidence(rom,24,{functions:[{functionIdRaw:0},{functionIdRaw:8}]},table);
  assert.equal(evidence.summary.actorResolvedFunctionCallSites,1);
  assert.equal(evidence.callSites[0].target.name,"END_TALK");
  assert.equal(evidence.callSites[1].target,null);
  assert.equal(evidence.summary.actorSharedFunctionSpanCandidates,3);
  put(300);
  assert.equal(locateGroundFunctionTable(rom,24,reference).status,"ambiguous-native-function-table");
  rom.writeInt16LE(9,302);rom.writeInt16LE(9,226);
  assert.equal(locateGroundFunctionTable(rom,24,reference).status,"unverified-native-function-table");
});
test("native function table failure leaves all call sites unresolved",()=>{
  const rom=Buffer.alloc(256);
  const result=buildGroundFunctionEvidence(rom,24,{functions:[{functionIdRaw:3}]});
  assert.equal(result.summary.actorNativeFunctionRows,0);
  assert.equal(result.summary.actorResolvedFunctionCallSites,0);
  assert.equal(result.callSites[0].active,false);
  assert.equal(result.callSites[0].resolution,"unresolved-function");
});

test("reference dialogue probe isolates exact message commands despite intervening text bytes",()=>{
  const rom=Buffer.alloc(512);
  rom[24]=0x32;rom.writeInt16LE(-1,26);rom.writeUInt32LE(0x08000080,36);
  rom[48]=0xe9;rom.write("Hola mundo",128,"ascii");
  const table={rows:[{id:4,name:"INCOMPLETE_TALK",scriptOffset:24,nameOffset:200,refOffset:240}]};
  const [probe]=probeGroundFunctionDialogue(rom,24,table);
  assert.equal(probe.status,"reference-dialogue-command-sequence-matched");
  assert.equal(probe.messages.length,1);
  assert.equal(probe.messages[0].words[0].asciiPreview,"Hola mundo");
  assert.equal(probe.messages[0].words[0].language,null);
  assert.equal(probe.messages[0].active,false);
  rom.writeInt16LE(1,50);
  assert.equal(probeGroundFunctionDialogue(rom,24,table)[0].status,"reference-dialogue-command-sequence-mismatch");
  assert.equal(probeGroundFunctionDialogue(rom,24,table)[0].messages.length,0);
});
test("reference dialogue probes respect known ceilings and preserve raw regional halfwords",()=>{
  const rom=Buffer.alloc(256);
  rom[24]=0x32;rom.writeInt16LE(-1,26);rom.writeUInt16LE(123,36);rom[48]=0xe9;
  const table={rows:[{id:4,name:"INCOMPLETE_TALK",scriptOffset:24,nameOffset:72,refOffset:120}]};
  const [probe]=probeGroundFunctionDialogue(rom,24,table);
  assert.equal(probe.messages[0].halfwords[0],123);
  assert.equal(probe.messages[0].words[0].status,"invalid-pointer");
  table.rows[0].nameOffset=48;
  assert.equal(probeGroundFunctionDialogue(rom,24,table)[0].messages.length,0);
});

function localizedMessageFixture(){
  const rom=Buffer.alloc(512);
  rom[24]=0x34;rom.writeInt16LE(1,26);rom[48]=0xe9;
  const strings=["Go now.","Geh jetzt.","Allons-y.","Andiamo.","Vamos."];
  let pos=72;rom.writeUInt32LE(0x08000000+pos,36);
  strings.forEach((value,i)=>{
    if(i)rom.writeUInt16LE(pos-72,40+(i-1)*2);
    pos+=rom.write(value,pos,"latin1")+1;
  });
  return rom;
}
test("B24P localized message uses one base pointer and four byte offsets",()=>{
  const rom=localizedMessageFixture(),b=readEuropeanMessageBlock(rom,24);
  assert.equal(b.status,"validated-five-language-block");
  assert.deepEqual(b.translations.map(t=>t.language),["en","de","fr","it","es"]);
  assert.equal(b.translations[4].preview,"Vamos.");
  rom.writeUInt16LE(1,40);
  assert.equal(readEuropeanMessageBlock(rom,24).status,"invalid-localized-block");
});
test("B24P localized text bounds recover a command span without interpreting strings as commands",()=>{
  const rom=localizedMessageFixture();
  const result=inspectActorScriptSpan(rom,24,{offset:200,kinds:["lives-record"]},24);
  assert.equal(result.status,"structural-span-candidate");
  assert.equal(result.recovery,"localized-text-boundary");
  assert.equal(result.boundary.offset,72);
  assert.deepEqual(result.commands.map(c=>c.op),[0x34,0xe9]);
  const evidence=buildGroundActorInteractionEvidence(rom,{stride:24,scripts:[{scriptOffset:24,
    status:"unverified-script-bound",spanCandidate:result,uses:[]}]});
  assert.equal(evidence.summary.actorSpanishMessageCandidates,1);
  assert.equal(evidence.messages[0].localized.translations[4].preview,"Vamos.");
  rom[48]=0xed;
  assert.notEqual(inspectActorScriptSpan(rom,24,{offset:200},24).status,"structural-span-candidate");
});

test("native text tokenization preserves placeholders and formatting, decodes documented escapes and Latin-1",()=>{
  const text=Buffer.from("¡Pokémon~2c $n0!#C5Hola#R#W#n~27#Z","latin1");
  const decoded=tokenizeGroundText(text);
  assert.equal(decoded.plainText,"¡Pokémon, $n0!Hola\n'#Z");
  assert.deepEqual(decoded.tokens.filter(t=>t.kind==="placeholder"),[{kind:"placeholder",raw:"$n0",argument:"name",index:0}]);
  assert.equal(decoded.tokens.find(t=>t.kind==="color").code,"5");
  assert.equal(decoded.tokens.filter(t=>t.kind==="wait-press").length,1);
  assert.equal(decoded.unknownTokenCount,1);
});
test("native CHOICE text participates in structural recovery without inventing branch reachability",()=>{
  const rom=localizedMessageFixture();
  rom[24]=0xd9;rom.writeInt16LE(7,26);
  const span=inspectActorScriptSpan(rom,24,{offset:200},24);
  assert.equal(span.status,"structural-span-candidate");
  assert.equal(span.boundary.offset,72);
  const report=buildGroundActorInteractionEvidence(rom,{stride:24,scripts:[{
    scriptOffset:24,status:"unverified-script-bound",spanCandidate:span,uses:[]}]});
  assert.equal(report.summary.actorMessageCommands,0);
  assert.equal(report.summary.actorLocalizedChoiceBlocks,1);
  assert.equal(report.choices[0].labelRaw,7);
  assert.equal(report.choices[0].localized.translations[4].plainText,"Vamos.");
  assert.equal(report.choices[0].active,false);
});

test("native function extension preserves unique verified prefix at a regional mismatch",()=>{
  const rom=Buffer.alloc(1024);
  const reference=["END_TALK","WAIT_END_TALK_FUNC","WAIT_END_EVENT_FUNC","WAIT_START_FUNC","REGIONAL_EXTRA"].map(name=>[name,4,true]);
  reference.forEach(([name,type],id)=>{
    const at=224+id*12,nameAt=400+id*40,script=64+id*24;
    rom.write(name,nameAt,"ascii");rom[script]=0xef;
    rom.writeInt16LE(id,at);rom.writeInt16LE(type,at+2);
    rom.writeUInt32LE(0x08000000+nameAt,at+4);rom.writeUInt32LE(0x08000000+script,at+8);
  });
  assert.equal(locateGroundFunctionTable(rom,24,reference,4).rows.length,5);
  rom.writeInt16LE(9,224+4*12+2);
  const table=locateGroundFunctionTable(rom,24,reference,4);
  assert.equal(table.rows.length,4);
  assert.equal(table.firstUnmatchedReference.id,4);
  assert.equal(locateGroundFunctionTable(rom,24,reference).rows.length,0);
});
test("event test debug classification requires exact reference command sequence",()=>{
  const rom=Buffer.alloc(512);
  const expected=[[0x54,0,2,0,0],[0x2d,7,0,0,0],[0xdb,0,1,0,0],[0x23,1,4,0,0],
    [0xf4,0,0,0,0],[0xd5,0,0,-1,0],[0xd9,0,1,0,0],[0xd9,0,2,0,0],[0xd9,0,3,0,0]];
  const commands=expected.map(([op,argByte,argShort,arg1,arg2],i)=>({offset:24*i,op,argByte,argShort,arg1,arg2}));
  const script={scriptOffset:0,status:"bounded",commands,uses:[]};
  const result=buildGroundActorInteractionEvidence(rom,{stride:24,scripts:[script]});
  assert.equal(result.summary.actorDebugScripts,1);
  assert.equal(result.summary.actorDebugChoiceCommands,4);
  assert.equal(result.choices[0].classification,"reference-debug-event-test");
  commands[3].argShort=5;
  assert.equal(buildGroundActorInteractionEvidence(rom,{stride:24,scripts:[script]}).summary.actorDebugScripts,0);
});
test("known native range glyph is decoded without losing raw source bytes",()=>{
  const result=tokenizeGroundText(Buffer.from([0x41,0x81,0x60,0x42]));
  assert.equal(result.plainText,"A〜B");
  assert.equal(result.unknownTokenCount,0);
});

function conversationFixture(){
  const slot=(offset)=>({role:"conversation",status:"direct-script-reference",scriptOffset:offset});
  const maps=[{id:"SQUARE",headerOffset:90,groups:[{group:1,sectors:[{sector:0,lives:[
    {kind:70,offset:100,actorScripts:[slot(24)]},
    {kind:70,offset:104,actorScripts:[{role:"conversation",status:"reference-default-routine",defaultRoutine:"INCOMPLETE_TALK"}]},
    {kind:70,offset:108,actorScripts:[slot(48)]},
    {kind:70,offset:112,actorScripts:[slot(72)]}
  ]}]}]}];
  const entry=(scriptOffset,classification="unclassified")=>({scriptOffset,classification,source:"structural-span-candidate"});
  const msg=scriptOffset=>({scriptOffset,commandOffset:scriptOffset+4,localized:{status:"validated-five-language-block",translations:[{language:"es",offset:500}]}});
  const call=(scriptOffset,target)=>({scriptOffset,commandOffset:scriptOffset+8,functionIdRaw:1,
    resolution:"verified-native-function-reference",target:{scriptOffset:target}});
  const actorScripts={scripts:[{scriptOffset:24},{scriptOffset:48},{scriptOffset:72,status:"unverified-script-bound"}]};
  const actorInteractions={entries:[entry(24),entry(48,"reference-debug-event-test")],messages:[msg(24),msg(48)]};
  const functions={table:{rows:[{id:4,name:"INCOMPLETE_TALK",scriptOffset:120}]},
    scripts:[{scriptOffset:120},{scriptOffset:144},{scriptOffset:168}],
    interactions:{entries:[entry(120),entry(144)],messages:[msg(120),msg(144)]},
    callSites:[call(24,144),call(24,144),call(24,168)],
    sharedCallSites:[call(144,144)]};
  return {maps,actorScripts,actorInteractions,functions};
}
test("conversation ownership preserves distinct placements, defaults, debug exclusions and cyclic shared references",()=>{
  const {maps,actorScripts,actorInteractions,functions}=conversationFixture();
  const result=buildGroundConversationCatalog(maps,actorScripts,actorInteractions,functions);
  assert.equal(result.summary.conversationPlacements,4);
  assert.equal(result.summary.conversationDirectRoots,3);
  assert.equal(result.summary.conversationDefaultRoots,1);
  assert.equal(result.summary.conversationDebugPlacements,1);
  assert.equal(result.summary.conversationDirectWithReferencedMessages,1);
  assert.equal(result.placements[0].references.localizedMessageSites,2);
  assert.deepEqual(result.placements[0].references.unavailableNodes,["function:168"]);
  assert.equal(result.placements[1].defaultFunctionId,4);
  assert.equal(result.placements[1].references.localizedMessageSites,1);
  assert.equal(result.placements[2].references.localizedMessageSites,0);
  assert.equal(result.placements[3].rootStatus,"unverified-script-bound");
  assert.equal(new Set(result.placements.map(p=>p.placementKey)).size,4);
  assert.ok(result.placements.every(p=>!p.active));
});
test("conversation ownership refuses missing default targets and retains unresolved call edges",()=>{
  const {maps,actorScripts,actorInteractions,functions}=conversationFixture();
  functions.table.rows=[];
  functions.callSites.push({scriptOffset:24,functionIdRaw:999,resolution:"unresolved-function"});
  const result=buildGroundConversationCatalog(maps,actorScripts,actorInteractions,functions);
  assert.equal(result.placements[1].root,null);
  assert.equal(result.placements[1].references,null);
  assert.equal(result.placements[0].references.unresolvedCalls,1);
  assert.equal(result.summary.conversationUnavailableRoots,2);
});

test("native menu candidates preserve contiguous choices, ordinal actions and ambiguous labels",()=>{
  const commands=[[0xd5,0,0,-1,0],[0xd9,0,7,0,0],[0xd9,0,8,0,0],
    [0xef,0,0,0,0],[0xf4,0,7,0,0],[0xf4,0,8,0,0],[0xf4,0,8,0,0],[0xd9,0,9,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:24*i,op,argByte,argShort,arg1,arg2}));
  const result=inspectGroundInteractionCommands(commands,24);
  assert.equal(result.menus.length,1);
  assert.deepEqual(result.menus[0].options.map(o=>o.menuAction),[1,2]);
  assert.equal(result.menus[0].options[0].labelCandidate.offset,96);
  assert.equal(result.menus[0].options[1].labelCandidate.status,"ambiguous-local-label");
  assert.equal(result.menus[0].continuationOffset,72);
  assert.deepEqual(result.orphanChoiceOffsets,[168]);
  assert.equal(result.menus[0].active,false);
});
test("special text service kinds retain native operands and propagate through conversation references",()=>{
  const commands=[{offset:24,op:0x3c,argByte:23,argShort:0,arg1:1,arg2:2}];
  const result=inspectGroundInteractionCommands(commands,24);
  assert.equal(result.services[0].name,"SPECIAL_TEXT_GREEN_KECLEON_SHOP");
  assert.equal(result.services[0].arg1,1);
  const {maps,actorScripts,actorInteractions,functions}=conversationFixture();
  functions.interactions.services=[{scriptOffset:144,...result.services[0]}];
  const c=buildGroundConversationCatalog(maps,actorScripts,actorInteractions,functions);
  assert.equal(c.summary.conversationDirectWithReferencedServices,1);
  assert.deepEqual(c.placements[0].references.serviceKinds,[23]);
});
test("sub-event debug conversation fingerprint is excluded without classifying ordinary menus",()=>{
  const commands=[[0x54,0,2,0,0],[0x2d,7,0,0,0],[0xdb,0,1,0,0],[0x23,1,4,0,0],
    [0xf4,0,0,0,0],[0xd5,0,0,-1,0],[0xd9,0,1,0,0],[0xd9,0,2,0,0],
    [0x34,0,-1,0,0],[0x22,1,4,0,0],[0xe9,0,0,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:24*i,op,argByte,argShort,arg1,arg2}));
  assert.equal(classifyGroundScript(commands),"reference-debug-event-test");
  commands[9].argShort=5;
  assert.equal(classifyGroundScript(commands),"unclassified");
});

test("story evidence preserves ordered scenario comparisons and distinct dungeon request operands",()=>{
  const commands=[[0xb8,7,5,2,1],[0xc5,0,5,0,0],[0xcc,0,7,2,0],[0xce,2,8,9,0],
    [0xa9,0,5,3,1],[0x02,0,4,-1,0],[0xcc,0,7,1,0],[0x0a,1,2,12,3],
    [0xf4,0,7,0,0],[0xf4,0,8,0,0],[0xf4,0,8,0,0],[0xef,0,0,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const result=inspectGroundStoryCommands(commands,24);
  assert.equal(result.predicates[0].target.offset,192);
  assert.equal(result.dispatches[0].component,1);
  assert.equal(result.dispatches[0].cases[1].operandKind,"variable");
  assert.equal(result.dispatches[0].cases[1].target.status,"ambiguous-label");
  assert.equal(result.dispatches[0].fallthroughOffset,96);
  assert.equal(result.effects[0].kind,"scenario-calc");
  assert.equal(result.dungeons[0].dungeonSource,"DUNGEON_ENTER-variable");
  assert.equal(result.dungeons[1].dungeonIdRaw,12);
  assert.equal(result.dungeons[1].mapIdRaw,3);
  assert.ok(result.dungeons.every(e=>!e.active));
});
test("story inventory includes bounded stations and excludes known debug scripts only from narrative counts",()=>{
  const rom=Buffer.alloc(256);
  rom[24]=0xa9;rom[48]=0xef;
  const maps=[{id:"SQUARE",headerOffset:200,groups:[{group:0,sectors:[{sector:0,
    stations:[{scriptOffset:24,refOffset:72},{scriptOffset:96,refOffset:97}],events:[]}]}]}];
  const scripts={scripts:[{scriptOffset:120,status:"bounded",commands:[{offset:120,op:2,argByte:0,argShort:0,arg1:8,arg2:0}]}]};
  const interactions={entries:[{scriptOffset:120,classification:"reference-debug-event-test"}]};
  const report=buildGroundStoryEvidence(rom,maps,scripts,interactions,{scripts:[],interactions:{}},24);
  assert.equal(report.summary.storyAnalyzedEntries,2);
  assert.equal(report.summary.storyUnavailableEntries,1);
  assert.equal(report.summary.storyExcludedDebugEntries,1);
  assert.equal(report.summary.storyDungeonSites,0);
  assert.equal(report.byScope.station.effects,1);
  assert.equal(report.entries[1].dungeons[0].dungeonIdRaw,8);
});

test("native story variables require the independent ground anchor and exact reference prefix",()=>{
  const rom=Buffer.alloc(8192),base=0x08000000,table=256;
  const reference=[["VERSION",6,1],["CONDITION",6,1],["SCENARIO_SELECT",2,2],["SCENARIO_MAIN",2,2],["SCENARIO_SUB1",2,2],["SCENARIO_SUB2",2,2],["SCENARIO_SUB3",2,2],["SCENARIO_SUB4",2,2],["SCENARIO_SUB5",2,2],["SCENARIO_SUB6",2,2],["SCENARIO_SUB7",2,2],["SCENARIO_SUB8",2,2],["SCENARIO_SUB9",2,2],["GROUND_ENTER",5,1],["GROUND_ENTER_LINK",2,1],["GROUND_GETOUT",5,1],["GROUND_MAP",5,1],["GROUND_PLACE",5,1]];
  reference.forEach(([name,type,length],id)=>{
    const at=table+id*16,nameAt=2048+id*64;
    rom.writeInt16LE(type,at);rom.writeInt16LE(length,at+8);
    rom.writeUInt32LE(base+nameAt,at+12);rom.write(name,nameAt,"ascii");
  });
  const result=locateGroundStoryVariables(rom);
  assert.equal(result.status,"verified-native-variable-prefix");
  assert.equal(result.rows.length,18);
  assert.equal(result.rows[3].name,"SCENARIO_MAIN");
  assert.equal(result.firstUnmatchedReference.id,18);
  rom.writeInt16LE(8,table+3*16);
  assert.equal(locateGroundStoryVariables(rom).rows.length,0);
});
test("story variable annotation separates label, literal, source variable and implicit result writes",()=>{
  const rows=[{id:3,name:"SCENARIO_MAIN"},{id:19,name:"DUNGEON_ENTER"},{id:22,name:"DUNGEON_RESULT"}];
  const commands=[[0xb4,2,7,3,5],[0xa7,2,3,22,0],[0xab,0,1,19,0],[0xad,1,3,0,0],[0x02,0,4,-1,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:24*i,op,argByte,argShort,arg1,arg2}));
  const entry={scope:"station",scriptOffset:0,...inspectGroundStoryCommands(commands,24)};
  const result=annotateGroundStoryVariables([entry],{rows});
  assert.equal(entry.predicates[0].variable.name,"SCENARIO_MAIN");
  assert.equal(entry.effects[0].sourceVariable.name,"DUNGEON_RESULT");
  assert.equal(entry.effects[0].operation,"add");
  assert.equal(entry.effects[1].variables[0].name,"DUNGEON_ENTER");
  assert.equal(entry.effects[2].variable,undefined);
  assert.equal(entry.dungeons[0].variable.name,"DUNGEON_ENTER");
  assert.equal(result.summary.storyVariableReferencesResolved,6);
  assert.equal(result.summary.storyVariableReferencesUnresolved,0);
});
test("unknown native variable IDs remain unresolved and debug usage is excluded",()=>{
  const commands=[{offset:0,op:0xa9,argByte:0,argShort:3,arg1:5,arg2:1}];
  const entries=[{scope:"actor",scriptOffset:0,...inspectGroundStoryCommands(commands,24)},
    {scope:"actor",scriptOffset:24,classification:"reference-debug-event-test",...inspectGroundStoryCommands(commands,24)}];
  const result=annotateGroundStoryVariables(entries,{rows:[]});
  assert.deepEqual(result.unresolvedVariables,["raw:3"]);
  assert.equal(result.summary.storyVariableReferencesUnresolved,1);
  assert.equal(entries[0].effects[0].variable.name,null);
});

test("regional variable table preserves native IDs after an independently named extra row",()=>{
  const rom=Buffer.alloc(8192),table=256;
  const reference=[["VERSION",6,1],["REGIONAL_EXTRA",2,1],["CONDITION",6,1],
    ["SCENARIO_SELECT",2,2],["SCENARIO_MAIN",2,2],
    ...Array.from({length:9},(_,i)=>["SCENARIO_SUB"+(i+1),2,2]),
    ["GROUND_ENTER",5,1],["GROUND_ENTER_LINK",2,1],["GROUND_GETOUT",5,1],
    ["GROUND_MAP",5,1],["GROUND_PLACE",5,1]];
  reference.forEach(([name,type,length],id)=>{
    const at=table+id*16,nameAt=2048+id*64;
    rom.writeInt16LE(type,at);rom.writeInt16LE(length,at+8);
    rom.writeUInt32LE(0x08000000+nameAt,at+12);rom.write(name,nameAt,"ascii");
  });
  const result=locateGroundStoryVariables(rom);
  assert.equal(result.status,"verified-native-variable-prefix");
  assert.equal(result.anchor.variableId,16);
  assert.equal(result.rows[4].name,"SCENARIO_MAIN");
  assert.equal(result.rows[4].referenceId,3);
  assert.equal(result.regionalRows[0].id,1);
  assert.equal(result.matchedReferenceRows,18);
  assert.equal(result.rows.length,19);
  rom.writeInt16LE(8,table+4*16);
  assert.equal(locateGroundStoryVariables(rom).rows.length,0);
});
test("structural variable table diagnostics never assign names without a verified native named anchor",()=>{
  const rom=Buffer.alloc(2048),table=64;
  const shapes=[[6,1],[6,1],...Array.from({length:11},()=>[2,2]),
    [5,1],[2,1],[5,1],[5,1],[5,1]];
  shapes.forEach(([type,length],id)=>{
    const at=table+id*16;rom.writeInt16LE(type,at);rom.writeInt16LE(2,at+2);rom.writeInt16LE(length,at+8);
  });
  const result=locateGroundStoryVariables(rom);
  assert.equal(result.rows.length,0);
  assert.equal(result.status,"unverified-native-variable-table");
  assert.equal(result.diagnostics.structuralCandidates[0].tableOffset,table);
  assert.equal(result.diagnostics.structuralCandidates[0].matchedReferenceShapeRows,18);
});

test("scenario index separates literal states, chapter-only predicates and unknown track IDs",()=>{
  const rows=[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},{id:5,name:"SCENARIO_SUB1",type:2,arrayLength:2}];
  const commands=[[0xa9,0,4,5,2],[0xb8,1,4,5,-1],[0xaa,0,4,0,0],[0xa9,0,5,29,1],[0xa9,0,99,2,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const entry={scope:"function",scriptOffset:0,...inspectGroundStoryCommands(commands,24)};
  annotateGroundStoryVariables([entry],{rows});
  const result=buildGroundScenarioIndex([entry],{rows},{rows:[{id:7,name:"EVENT_TEST",scriptOffset:0}]});
  const main=result.scenarioTracks[0];
  assert.equal(main.states[0].phase,-1);
  assert.equal(main.states[0].conditions[0].phaseComparison,"chapter-only");
  assert.equal(main.states[0].conditions[0].debugChapter58Excluded,true);
  assert.equal(main.states[1].assignments[0].functions[0].name,"EVENT_TEST");
  assert.equal(main.advances.length,1);
  assert.equal(result.summary.storyScenarioAssignmentSites,2);
  assert.equal(result.summary.storyScenarioUnassignedSites,1);
});
test("scenario index keeps ScriptDungeonId separate from dungeon combat IDs and excludes debug",()=>{
  const rows=[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2}];
  const commands=[[0xa9,0,4,12,1],[0x02,0,0,6,0],[0x02,0,0,-1,0],[0xab,0,1,39,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const entry={scope:"function",scriptOffset:0,...inspectGroundStoryCommands(commands,24)};
  annotateGroundStoryVariables([entry],{rows});
  const result=buildGroundScenarioIndex([entry,{...entry,classification:"reference-debug-event-test"}],{rows},{rows:[]});
  assert.equal(result.dungeonRequests.length,2);
  assert.equal(result.dungeonRequests[0].dungeon.referenceName,"SCRIPT_DUNGEON_SILENT_CHASM");
  assert.equal(result.dungeonRequests[0].association,"same-script-only-not-causal");
  assert.equal(result.dungeonRequests[1].dungeon,null);
  assert.equal(result.dungeonResults[0].dungeon.referenceName,"SCRIPT_DUNGEON_MURKY_CAVE");
  assert.equal(result.summary.storyMainScenarioStates,1);
  assert.equal(result.dungeonRequests[0].active,false);
});
test("owner B24P regional variables retain both insertions and native arrival anchor",{skip:!realRom},()=>{
  const rom=readFileSync(realRom),table=locateGroundStoryVariables(rom);
  assert.equal(table.status,"verified-native-regional-variable-table");
  assert.equal(table.tableOffset,775660);
  assert.equal(table.rows.length,84);
  assert.equal(table.matchedReferenceRows,82);
  assert.deepEqual(table.regionalRows.map(r=>[r.id,r.name]),[[2,"LANG_MODE"],[39,"HERO_TALK_KIND"]]);
  assert.equal(table.rows[4].name,"SCENARIO_MAIN");
  assert.equal(table.rows[59].name,"EVENT_LOCAL");
  assert.equal(locateGroundGetoutVariable(rom).variableId,16);
});

test("getout path candidates preserve ordered dispatch, branch polarity and writes before terminal",()=>{
  const commands=[[0xc0,0,20,0,0],[0xcc,0,1,2,0],[0xcc,0,2,3,0],
    [0xe9,0,7,0,0],[0xf4,0,1,0,0],[0xb3,3,25,9,0],
    [0xe9,0,7,0,0],[0xf4,0,3,0,0],[0xa9,0,4,4,7],
    [0x02,0,-1,3,0],[0xf4,0,2,0,0],[0xe9,0,8,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const vars={rows:[{id:20,name:"DUNGEON_ENTER"},{id:25,name:"START_MODE"},{id:4,name:"SCENARIO_MAIN"}]};
  const table={rows:[{id:7,name:"EVENT_DIVIDE",scriptOffset:500},{id:8,name:"EVENT_NEXT",scriptOffset:600}]};
  const result=traceGroundGetoutPaths(commands,24,vars,table);
  assert.equal(result.paths.length,4);
  const request=result.paths.find(p=>p.terminal.kind==="dungeon-request-boundary");
  assert.deepEqual(request.timeline.filter(e=>e.kind==="condition").map(e=>[e.variable.name,e.taken]),[["START_MODE",true]]);
  assert.equal(request.timeline.find(e=>e.kind==="scenario-write").phase,7);
  assert.equal(request.terminal.scriptDungeonIdRaw,3);
  const other=result.paths.find(p=>p.terminal.name==="EVENT_NEXT");
  assert.deepEqual(other.timeline.filter(e=>e.kind==="dispatch-equality").map(e=>e.taken),[false,true]);
  assert.equal(result.truncated,false);
  assert.ok(result.paths.every(p=>p.active===false));
});
test("getout tracer stops at unknown variables, ambiguous labels, unsupported commands and cycles",()=>{
  const vars={rows:[{id:20,name:"DUNGEON_ENTER"}]},table={rows:[]};
  const cmd=(op,argShort=0,arg1=0,argByte=0,i=0)=>({offset:24*i,op,argByte,argShort,arg1,arg2:0});
  assert.equal(traceGroundGetoutPaths([cmd(0xc0,99)],24,vars,table).paths[0].terminal.kind,"unverified-variable");
  assert.equal(traceGroundGetoutPaths([cmd(0xe7,1),cmd(0xf4,1,0,0,1),cmd(0xf4,1,0,0,2)],24,vars,table).paths[0].terminal.kind,"unresolved-local-label");
  assert.equal(traceGroundGetoutPaths([cmd(0xe8,3)],24,vars,table).paths[0].terminal.kind,"unsupported-opcode");
  assert.equal(traceGroundGetoutPaths([cmd(0xf4,1),cmd(0xe7,1,0,0,1)],24,vars,table).paths[0].terminal.kind,"local-cycle");
});
test("getout inventory accounts for unavailable handlers and does not trace unrelated functions",()=>{
  const table={rows:[{id:1,name:"GETOUT_TEST",scriptOffset:24},{id:2,name:"GETOUT_MISSING",scriptOffset:48},{id:3,name:"EVENT_OTHER",scriptOffset:72}]};
  const functions={table,scripts:[{scriptOffset:24,status:"bounded",commands:[{offset:24,op:0xef}]}]};
  const result=buildGroundGetoutEvidence(functions,{rows:[]},24);
  assert.equal(result.summary.storyGetoutHandlers,2);
  assert.equal(result.summary.storyGetoutAnalyzedHandlers,1);
  assert.equal(result.terminalCounts["native-terminal"],1);
});

test("getout offline simulation uses scenario element zero, writes before later checks and never mutates input",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},{id:25,name:"START_MODE",type:2,arrayLength:1},{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
  const variable={idRaw:4,name:"SCENARIO_MAIN"};
  const path={timeline:[
    {kind:"condition",variable,comparison:"variable-equality",arg1:2,taken:true},
    {kind:"condition",variable,comparison:"scenario-after",arg1:2,arg2:1,taken:false},
    {kind:"scenario-write",variable,chapter:2,phase:2},
    {kind:"condition",variable,comparison:"scenario-equal",arg1:2,arg2:2,taken:true},
    {kind:"condition",variable:{idRaw:25,name:"START_MODE"},comparison:"variable-equality",arg1:9,taken:true}
  ],terminal:{kind:"function-jump",resolution:"verified-native-function-reference",name:"EVENT_M01E01A_L003"}};
  const input={SCENARIO_MAIN:[2,1],START_MODE:9,CLEAR_COUNT:5};
  const r=simulateGroundGetoutPath(path,input,vars);
  assert.equal(r.status,"matched-local-path");
  assert.deepEqual(r.projectedState.SCENARIO_MAIN,[2,2]);
  assert.equal(r.projectedState.CLEAR_COUNT,undefined);
  assert.deepEqual(input.SCENARIO_MAIN,[2,1]);
  assert.equal(input.CLEAR_COUNT,5);
  assert.equal(simulateGroundGetoutPath(path,{...input,START_MODE:12},vars).status,"mismatch");
  assert.equal(simulateGroundGetoutPath(path,{SCENARIO_MAIN:[2,1]},vars).status,"indeterminate");
  assert.equal(findGroundGetoutWitness(path,vars).status,"sample-witness-found");
});
test("getout reference comparison handles negative phase and debug chapter without assuming impossible paths",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2}]};
  const variable={idRaw:4,name:"SCENARIO_MAIN"};
  const terminal={kind:"native-terminal"};
  const path={timeline:[{kind:"condition",variable,comparison:"scenario-after",arg1:17,arg2:-1,taken:true}],terminal};
  assert.equal(simulateGroundGetoutPath(path,{SCENARIO_MAIN:[18,0]},vars).status,"matched-local-path");
  assert.equal(simulateGroundGetoutPath(path,{SCENARIO_MAIN:[17,255]},vars).status,"mismatch");
  assert.equal(simulateGroundGetoutPath(path,{SCENARIO_MAIN:[58,1]},vars).status,"mismatch");
  const contradiction={timeline:[{...path.timeline[0]},{...path.timeline[0],taken:false}],terminal};
  const witness=findGroundGetoutWitness(contradiction,vars);
  assert.equal(witness.status,"no-sample-witness");
  assert.equal(witness.witness,null);
});
test("getout simulation retains unsupported opcode diagnostics and refuses unknown effects",()=>{
  const vars={rows:[]};
  const path={timeline:[],terminal:{kind:"unsupported-opcode",opcode:0x1b,commandOffset:24}};
  const handlers=[{functionId:1,name:"GETOUT_TEST",status:"local-path-candidates",trace:{paths:[path,path]}},
    {functionId:2,name:"GETOUT_MISSING",status:"unavailable-script-span",trace:null}];
  const r=buildGroundGetoutSimulation({handlers},vars);
  assert.equal(r.summary.storyGetoutSampleIndeterminate,2);
  assert.equal(r.unsupportedOpcodes[0].pathCount,2);
  assert.equal(r.unsupportedOpcodes[0].sites.length,1);
  const effect={timeline:[{kind:"rescue-conquered-write"}],terminal:{kind:"native-terminal"}};
  assert.equal(simulateGroundGetoutPath(effect,{},vars).reason,"unmodeled-rescue-side-effect");
});

test("getout tracer preserves ground request and external result branches without invoking services",()=>{
  const commands=[[0x3b,11,0,0,0],[0xcc,0,1,1,0],[0x01,0,-1,189,0],
    [0xf4,0,1,0,0],[0xef,0,0,0,0]].map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const vars={rows:[]},r=traceGroundGetoutPaths(commands,24,vars,{rows:[]});
  assert.equal(r.paths.length,2);
  const ground=r.paths.find(p=>p.terminal.kind==="ground-request-boundary");
  assert.equal(ground.terminal.groundMapIdRaw,189);
  assert.equal(ground.timeline[0].valueRaw,0);
  assert.equal(simulateGroundGetoutPath(ground,{},vars).reason,"missing-external-result");
  assert.equal(simulateGroundGetoutPath(ground,{},vars,{"dungeon-job-count-positive:0":0}).status,"matched-local-path");
  assert.equal(simulateGroundGetoutPath(ground,{},vars,{"dungeon-job-count-positive:0":1}).status,"mismatch");
  assert.equal(simulateGroundGetoutPath(ground,{},vars,{"dungeon-job-count-positive:0":2}).reason,"invalid-external-result");
  commands[0]={...commands[0],op:3,argByte:0,arg1:1};
  commands[1]={...commands[1],arg1:-1};
  const habitat=traceGroundGetoutPaths(commands,24,vars,{rows:[]});
  assert.deepEqual(habitat.paths.map(p=>p.timeline[0].valueRaw).sort(),[-1,0]);
});
test("nonstory rescue result projects sparse reference array writes and refuses story IDs",()=>{
  const vars={rows:[{id:46,name:"RESCUE_SCENARIO_JOB_LIST",type:1,arrayLength:64},
    {id:47,name:"RESCUE_SCENARIO_CONQUEST_LIST",type:1,arrayLength:64}]};
  const event={kind:"rescue-conquered-write",rescueDungeonIdRaw:41,value:true,commandOffset:24};
  const path={timeline:[event],terminal:{kind:"native-terminal"}};
  const result=simulateGroundGetoutPath(path,{},vars);
  assert.equal(result.status,"matched-local-path");
  assert.deepEqual(result.writes.map(w=>[w.variable,w.arrayIndex,w.value]),[
    ["RESCUE_SCENARIO_JOB_LIST",41,0],["RESCUE_SCENARIO_CONQUEST_LIST",41,1]]);
  assert.equal(simulateGroundGetoutPath({...path,timeline:[{...event,rescueDungeonIdRaw:2}]},{},vars).status,"indeterminate");
});

test("reference getout span matches native symbolic operands and refuses a mutation",()=>{
  const rom=Buffer.alloc(2048),stride=24,start=96;
  const rows=[[0xc0,0,20,0,0],[0xcc,0,0,81,0],[0xe7,0,1,0,0],
    [0xf4,0,0,0,0],[0xb3,2,25,9,0],[0xb3,2,25,10,0],[0xe9,0,110,0,0],
    [0xf4,0,2,0,0],[0xa9,0,3,56,0],[0xe9,0,102,0,0],[0xf4,0,1,0,0],[0xe9,0,102,0,0]];
  rows.forEach(([op,b,h,a,c],i)=>{const at=start+i*stride;rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);rom.writeInt32LE(a,at+4);rom.writeInt32LE(c,at+8);});
  const vars={rows:[{id:20,name:"DUNGEON_ENTER"},{id:25,name:"START_MODE"},{id:3,name:"SCENARIO_SELECT"}]};
  const functions={rows:[{id:110,name:"EVENT_S00E01A_L001"},{id:102,name:"EVENT_DIVIDE"}]};
  const row={name:"GETOUT_R00E01A",scriptOffset:start};
  const result=probeGetoutReferenceSpan(rom,row,600,stride,vars,functions);
  assert.equal(result.status,"structural-span-candidate");
  assert.equal(result.boundary.offset,start+rows.length*stride);
  assert.equal(result.recovery,"reference-getout-fingerprint");
  rom.writeInt32LE(82,start+stride+4);
  assert.equal(probeGetoutReferenceSpan(rom,row,600,stride,vars,functions).status,"reference-getout-span-mismatch");
});
test("getout null routine is distinguished from unavailable spans and training writes stay sparse",()=>{
  const evidence=buildGroundGetoutEvidence({table:{rows:[{id:1,name:"GETOUT_NORMAL",scriptOffset:null}]},scripts:[]},{rows:[]},24);
  assert.equal(evidence.handlers[0].status,"native-null-handler");
  assert.equal(evidence.summary.storyGetoutNullHandlers,1);
  const vars={rows:[{id:48,name:"TRAINING_CONQUEST_LIST",type:1,arrayLength:32}]};
  const path={timeline:[{kind:"training-conquered-write",mazeIndexRaw:21,value:true,commandOffset:0}],terminal:{kind:"native-terminal"}};
  const result=simulateGroundGetoutPath(path,{},vars);
  assert.equal(result.status,"matched-local-path");
  assert.deepEqual(result.writes[0],{commandOffset:0,variable:"TRAINING_CONQUEST_LIST",arrayIndex:21,value:1,verification:"reference-training-conquest"});
  assert.equal(simulateGroundGetoutPath({...path,timeline:[{...path.timeline[0],mazeIndexRaw:32}]},{},vars).status,"indeterminate");
});

test("B24P reference GETOUT accepts only calibrated F2 shift and preserves exact executable operands",()=>{
  const rom=Buffer.alloc(2048),stride=24,start=96;
  const rows=[[0xf2,0,21,0,0],[0xc0,0,20,0,0],[0xcc,0,0,81,0],[0xe7,0,1,0,0],
    [0xf4,0,0,0,0],[0xb3,2,25,9,0],[0xb3,2,25,10,0],[0xe9,0,110,0,0],
    [0xf4,0,2,0,0],[0xa9,0,3,56,0],[0xe9,0,102,0,0],[0xf4,0,1,0,0],[0xe9,0,102,0,0]];
  rows.forEach(([op,b,h,a,c],i)=>{const at=start+i*stride;rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);rom.writeInt32LE(a,at+4);rom.writeInt32LE(c,at+8);});
  const textOffset=start+rows.length*stride;
  rom.writeUInt32LE(0x08000000+textOffset,start+12);
  rom.write("GETOUT R00E01A\n\0",textOffset,"ascii");
  const vars={rows:[{id:2,name:"LANG_MODE"},{id:39,name:"HERO_TALK_KIND"},{id:20,name:"DUNGEON_ENTER"},
    {id:25,name:"START_MODE"},{id:3,name:"SCENARIO_SELECT"}]};
  const functions={rows:[{id:110,name:"EVENT_S00E01A_L001"},{id:102,name:"EVENT_DIVIDE"}]};
  const row={name:"GETOUT_R00E01A",scriptOffset:start};
  const probe=()=>probeGetoutReferenceSpan(rom,row,600,stride,vars,functions);
  assert.equal(probe().status,"structural-span-candidate");
  assert.equal(probe().debugMarkers[0].shortDelta,1);
  assert.equal(probe().commands[0].referenceDebugMarker,true);
  assert.equal(probeGetoutReferenceSpan(rom,row,600,stride,{rows:vars.rows.slice(2)},functions).reason,"debug-marker-mismatch");
  rom.writeInt16LE(22,start+2);
  assert.equal(probe().reason,"debug-marker-mismatch");
  rom.writeInt16LE(21,start+2);
  rom.writeInt32LE(82,start+2*stride+4);
  const mismatch=probe();
  assert.equal(mismatch.reason,"command-fingerprint-mismatch");
  assert.equal(mismatch.followingRecords[0].operands[3],82);
});

test("getout constraint partitions avoid Cartesian sample limits and preserve local contradictions",()=>{
  const rows=[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},
    {id:20,name:"DUNGEON_ENTER",type:5,arrayLength:1},
    {id:21,name:"DUNGEON_ENTER_INDEX",type:5,arrayLength:1},
    {id:25,name:"START_MODE",type:2,arrayLength:1}];
  const vars={rows};
  const guard=(row,arg1,taken,commandOffset)=>({kind:"condition",variable:{idRaw:row.id,name:row.name},
    comparison:"variable-equality",arg1,taken,commandOffset});
  const timeline=[...rows.flatMap((r,i)=>[...Array.from({length:24},(_,j)=>guard(r,j,false,i*100+j)),
    guard(r,25,true,i*100+25)])];
  const path={timeline,terminal:{kind:"native-terminal"}};
  const audit=solveGroundGetoutConstraints(path,vars);
  assert.equal(audit.status,"local-constraint-witness");
  assert.equal(audit.witness.initialState.DUNGEON_ENTER_INDEX,25);
  assert.equal(audit.witness.initialState.SCENARIO_MAIN[0],25);
  assert.ok(audit.evaluations<200);
  const impossible=solveGroundGetoutConstraints({...path,timeline:[...timeline,guard(rows[2],25,false,999)]},vars);
  assert.equal(impossible.status,"contradictory-local-constraints");
  assert.equal(impossible.variable,"DUNGEON_ENTER_INDEX");
});
test("getout constraint audit respects sequential writes and external result assumptions",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2}]};
  const variable={idRaw:4,name:"SCENARIO_MAIN"};
  const path={timeline:[
    {kind:"condition",variable,comparison:"scenario-equal",arg1:2,arg2:1,taken:true},
    {kind:"scenario-write",variable,chapter:2,phase:2},
    {kind:"condition",variable,comparison:"scenario-after",arg1:2,arg2:1,taken:true},
    {kind:"external-result",resultKind:"dungeon-job-count-positive",inputKey:"jobs:24",valueRaw:1,commandOffset:24}
  ],terminal:{kind:"native-terminal"}};
  const audit=solveGroundGetoutConstraints(path,vars);
  assert.equal(audit.status,"conditional-external-witness");
  assert.deepEqual(audit.witness.initialState.SCENARIO_MAIN,[2,1]);
  assert.deepEqual(audit.witness.projection.projectedState.SCENARIO_MAIN,[2,2]);
  assert.deepEqual(audit.witness.externalResults,{"jobs:24":1});
  assert.equal(simulateGroundGetoutPath(path,audit.witness.initialState,vars).status,"indeterminate");
  assert.equal(solveGroundGetoutConstraints({...path,timeline:[...path.timeline,
    {kind:"condition",variable,comparison:"scenario-equal",arg1:2,arg2:1,taken:true}]},vars).status,"contradictory-local-constraints");
});
test("getout constraint audit refuses cross-variable assumptions and unsupported sparse effects",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
  const terminal={kind:"native-terminal"};
  const result=solveGroundGetoutConstraints({timeline:[
    {kind:"scenario-write",variable:{idRaw:4,name:"SCENARIO_MAIN"},chapter:2,phase:2},
    {kind:"condition",variable:{idRaw:26,name:"CLEAR_COUNT"},comparison:"variable-equality",arg1:0,taken:true}
  ],terminal},vars);
  assert.equal(result.reason,"cross-variable-clear-count-effect");
  assert.equal(solveGroundGetoutConstraints({timeline:[{kind:"rescue-conquered-write",rescueDungeonIdRaw:2,value:true}],terminal},vars).status,"indeterminate");
});

test("getout chains re-solve concatenated guards and carry ordered writes across tail jumps",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2}]};
  const variable={idRaw:4,name:"SCENARIO_MAIN"};
  const guard=(chapter,phase)=>({kind:"condition",variable,comparison:"scenario-equal",arg1:chapter,arg2:phase,taken:true});
  const jump=(id,name,offset)=>({kind:"function-jump",functionIdRaw:id,name,targetScriptOffset:offset,resolution:"verified-native-function-reference"});
  const handlers=[
    {functionId:1,name:"GETOUT_A",scriptOffset:100,trace:{paths:[{timeline:[guard(2,1),{kind:"scenario-write",variable,chapter:2,phase:2}],terminal:jump(2,"GETOUT_B",200)}]}},
    {functionId:2,name:"GETOUT_B",scriptOffset:200,trace:{paths:[{timeline:[guard(2,2)],terminal:jump(3,"EVENT_NEXT",300)},
      {timeline:[guard(2,1)],terminal:jump(4,"EVENT_WRONG",400)}]}}
  ];
  const evidence={handlers},functions={table:{rows:[...handlers.map(h=>({id:h.functionId,name:h.name,scriptOffset:h.scriptOffset})),{id:3,name:"EVENT_NEXT",scriptOffset:300},{id:4,name:"EVENT_WRONG",scriptOffset:400}]},scripts:[{scriptOffset:300,status:"bounded"}]};
  const r=buildGroundGetoutChains(evidence,buildGroundGetoutSimulation(evidence,vars),functions,vars);
  const routes=r.roots[0].routes;
  assert.equal(routes.length,2);
  const yes=routes.find(p=>p.status==="local-constraint-witness");
  assert.equal(yes.boundary.name,"EVENT_NEXT");
  assert.deepEqual(yes.witness.initialState.SCENARIO_MAIN,[2,1]);
  assert.deepEqual(yes.witness.projection.projectedState.SCENARIO_MAIN,[2,2]);
  assert.equal(routes.find(p=>p.status==="contradictory-local-constraints").terminal.name,"EVENT_WRONG");
  assert.equal(r.summary.storyGetoutChainMultiHandlerWitnesses,1);
  assert.equal(yes.active,false);
});
test("getout chains stop at repeated handlers, null roots and unresolved offsets",()=>{
  const vars={rows:[]};
  const handlers=[{functionId:1,name:"GETOUT_LOOP",scriptOffset:100,trace:{paths:[{timeline:[],
    terminal:{kind:"function-jump",functionIdRaw:1,targetScriptOffset:100,resolution:"verified-native-function-reference"}},
    {timeline:[],terminal:{kind:"function-jump",functionIdRaw:1,targetScriptOffset:101,resolution:"verified-native-function-reference"}}]}},
    {functionId:2,name:"GETOUT_NORMAL",scriptOffset:null,status:"native-null-handler",trace:null}];
  const evidence={handlers},functions={table:{rows:[{id:1,name:"GETOUT_LOOP",scriptOffset:100},{id:2,name:"GETOUT_NORMAL",scriptOffset:null}]}};
  const r=buildGroundGetoutChains(evidence,buildGroundGetoutSimulation(evidence,vars),functions,vars);
  assert.equal(r.summary.storyGetoutChainCycles,1);
  assert.equal(r.summary.storyGetoutChainNullRoots,1);
  assert.equal(r.summary.storyGetoutChainIndeterminate,2);
  assert.equal(r.roots[0].routes.find(p=>p.reason==="unverified-tail-jump").witness,null);
});
test("getout chains keep conditional service witnesses distinct from native execution",()=>{
  const vars={rows:[]};
  const h={functionId:1,name:"GETOUT_A",scriptOffset:100,trace:{paths:[{timeline:[
    {kind:"external-result",resultKind:"dungeon-job-count-positive",valueRaw:1,inputKey:"jobs:24",commandOffset:24}
  ],terminal:{kind:"function-jump",functionIdRaw:2,targetScriptOffset:200,resolution:"verified-native-function-reference"}}]}};
  const evidence={handlers:[h]},functions={table:{rows:[{id:1,name:h.name,scriptOffset:100},{id:2,name:"EVENT_NEXT",scriptOffset:200}]}};
  const r=buildGroundGetoutChains(evidence,buildGroundGetoutSimulation(evidence,vars),functions,vars);
  assert.equal(r.summary.storyGetoutChainConditionalWitnesses,1);
  assert.equal(r.roots[0].routes[0].boundary.execution,"not-evaluated");
  assert.deepEqual(r.roots[0].routes[0].witness.externalResults,{"jobs:24":1});
  assert.equal(r.destinations[0].spanStatus,"unavailable-script");
});

test("event dispatcher traces ordered CD equality and less-or-equal branches, stops at CALL and EC",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},{id:14,name:"GROUND_ENTER",type:5,arrayLength:1}]};
  const table={rows:[{id:1,name:"EVENT_NEXT",scriptOffset:900}]};
  const commands=[[0xc4,0,4,0,0],[0xcd,2,1,0,0],[0xcd,6,2,10,0],[0xec,0,14,0,0],
    [0xf4,0,1,0,0],[0xe8,0,1,0,0],[0xf4,0,2,0,0],[0xe9,0,1,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:i*24,op,argByte,argShort,arg1,arg2}));
  const trace=traceGroundGetoutPaths(commands,24,vars,table,{eventDispatch:true});
  assert.equal(trace.paths.length,3);
  const audits=trace.paths.map(p=>({p,a:solveGroundGetoutConstraints(p,vars)}));
  assert.equal(audits.find(x=>x.p.terminal.kind==="map-execution-boundary").a.witness.initialState.SCENARIO_MAIN[0],11);
  assert.equal(audits.find(x=>x.p.terminal.kind==="function-call-boundary").a.witness.initialState.SCENARIO_MAIN[0],0);
  assert.equal(audits.find(x=>x.p.terminal.kind==="function-jump").a.witness.initialState.SCENARIO_MAIN[0],1);
  assert.equal(traceGroundGetoutPaths(commands,24,vars,table).paths[0].terminal.kind,"unsupported-dispatch-comparison");
});
test("event dispatcher joins the original return constraints instead of a single sampled state",()=>{
  const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2}]};
  const variable={idRaw:4,name:"SCENARIO_MAIN"};
  const table={rows:[{id:102,name:"EVENT_DIVIDE",scriptOffset:100},{id:103,name:"EVENT_NEXT",scriptOffset:900}]};
  const commands=[[0xc4,0,4,0,0],[0xcd,6,1,10,0],[0xe9,0,103,0,0],[0xf4,0,1,0,0],[0xe9,0,103,0,0]]
    .map(([op,argByte,argShort,arg1,arg2],i)=>({offset:100+i*24,op,argByte,argShort,arg1,arg2}));
  const functions={table,scripts:[{scriptOffset:100,spanCandidate:{status:"structural-span-candidate",recovery:"reference-event-divide-fingerprint",commands}}]};
  const evidence={handlers:[{functionId:1,trace:{paths:[{timeline:[{kind:"scenario-write",variable,chapter:12,phase:0}]}]}}]};
  const chains={roots:[{functionId:1,routes:[{status:"local-constraint-witness",boundary:{kind:"external-function-boundary",functionId:102,scriptOffset:100},segments:[{functionId:1,pathIndex:0}]}]}]};
  const result=buildGroundEventDivideEvidence(functions,vars,24,evidence,chains);
  assert.equal(result.summary.storyEventDivideJoinedCandidates,2);
  assert.equal(result.summary.storyEventDivideJoinedWitnesses,1);
  assert.equal(result.summary.storyEventDivideJoinedContradictions,1);
  assert.deepEqual(result.joins[0].witness.projection.projectedState.SCENARIO_MAIN,[12,0]);
  assert.equal(buildGroundEventDivideEvidence({table,scripts:[]},vars,24,evidence,chains).status,"unavailable-event-divide");
});
