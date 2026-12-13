import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";

// Owner B24P observations: exact instruction words, not a search for the
// first RET. The localized text following the final RET is not executable.
const cmd=(op,b=0,h=0,a=0,d=0,words=[0,0,0])=>[op,b,h,a,d,...words];
const msg=(p,w1,w2)=>cmd(0x39,0,30,0,0,[p,w1,w2]);
const layouts=[
  {map:10,group:49,header:4465688,start:4394668,ref:4395148,records:[
    cmd(0x47),cmd(0x08,0,0,10),cmd(0x23,1),cmd(0x26,1),
    msg(0x08431014,0x002e0016,0x005b0046),cmd(0x30),cmd(0xdb,0,1),
    cmd(0x25,1),cmd(0x0c,0,-1),cmd(0x44,0,0,1),cmd(0x22,1,30),
    cmd(0xe3,0,3),cmd(0x23,1,60),cmd(0xdb,0,60),cmd(0xef)
  ]},
  {map:221,group:1,header:5603360,start:5587848,ref:5588632,records:[
    cmd(0x47),cmd(0x23,1),cmd(0x26,1),cmd(0x08,0,0,221),
    msg(0x0855464c,0x001e000d,0x003a002b),msg(0x08554550,0x0058002b,0x00ba008b),
    cmd(0x30),cmd(0xdb,0,1),cmd(0x25,1),cmd(0x0c,0,-1),cmd(0x44,0,0,10),
    cmd(0x22,1,30),cmd(0xe3,0,3),cmd(0x28,1,2,60,16777215),cmd(0xdb,0,1),
    cmd(0x28,1),cmd(0x23,1),cmd(0x25,1),cmd(0xef)
  ]},
  {map:13,group:10,header:4580072,start:4494760,ref:4495688,records:[
    cmd(0x47),cmd(0x23,1),cmd(0x26,1),cmd(0x08,0,0,13),
    msg(0x08443560,0x002e0016,0x005b0046),msg(0x08449840,0x00580029,0x00b5008c),
    msg(0x08449710,0x00780044,0x00f200bb),cmd(0x30),cmd(0xdb,0,1),
    cmd(0x25,1),cmd(0x0c,255,-1),cmd(0x22,1,60),cmd(0xe3,0,3),cmd(0x23,1,30),cmd(0xef)
  ]}
];
export function recoverB24PSubstation(rom,ref,{map,group,sector,header,stride}){
  if(stride!==24||sector!==0||rom.toString("ascii",0xac,0xb0)!=="B24P"||ref?.type!==7)return null;
  const layout=layouts.find(l=>l.map===map&&l.group===group&&l.header===header&&
    l.start===ref.scriptOffset&&l.ref===ref.refOffset);
  if(!layout)return null;
  const end=layout.start+layout.records.length*stride;
  if(end>=layout.ref||layout.ref+12>rom.length)return null;
  const decoded=readBoundedStationCommands(rom,{scriptOffset:layout.start,refOffset:end},stride,{terminalOpcodes:[0xef]});
  if(decoded.status!=="bounded"||decoded.commands.length!==layout.records.length)return null;
  const commands=decoded.commands.map(c=>({...c,pointerWords:Array.from({length:3},(_,i)=>rom.readUInt32LE(c.offset+12+4*i))}));
  if(!commands.every((c,i)=>[c.op,c.argByte,c.argShort,c.arg1,c.arg2,...c.pointerWords]
    .every((v,j)=>v===layout.records[i][j])))return null;
  const messages=commands.filter(c=>c.op===0x39).map(c=>{
    const base=c.pointerWords[0]-0x08000000;
    const block=readEuropeanMessageBlock(rom,c.offset,base>=end?layout.ref:rom.length);
    return {offset:c.offset,baseOffset:base,endOffset:block.endOffset,status:block.status};
  });
  // At least one message points at the exact end of the command array.
  // Other messages may be pooled before it. Keep decoding status separate.
  if(!messages.some(m=>m.baseOffset===end)||messages.some(m=>m.baseOffset<0||
    m.baseOffset>=rom.length||m.baseOffset>=layout.start&&m.baseOffset<end||
    m.baseOffset>=layout.ref))return null;
  return {status:"bounded",commands,boundaryOffset:end,recovery:"native-substation-exact-fingerprint",
    localizedMessageStatus:messages,active:false};
}

// Observed contiguous tail of the verified B24P pointer table. Corroborate
// only slot 221 with its independently observed station and SELECT_MAP 221;
// this is NOT a declaration of the full table length or other map identities.
const extendedHeaders=[5513204,5523580,5533496,5538560,5554112,5554784,5559704,5566744,
  5574464,5582560,5587744,5603360,5606056,5609472,5611244,5640784,5642268,
  5644036,5645932,5649052,5649052,5649052,5649052,5649052,5650772,5652048,
  5652728,5652728,5652728,5652728,5652728];
export function verifyB24PMap221(rom,table,header,recovered){
  if(rom.toString("ascii",0xac,0xb0)!=="B24P"||table?.profile!=="B24P-split-town-and-base"||
    table.offset!==2603716||table.commandStride!==24||rom.length<5652740||
    header?.headerOffset!==5603360||header.groups?.length!==2||
    header.groups.some(g=>g.sectors?.length!==1||g.sectors[0].stations?.length!==1)||
    recovered?.recovery!=="native-substation-exact-fingerprint"||
    recovered.commands?.[0]?.offset!==5587848||
    !recovered.commands.some(c=>c.op===0x08&&c.arg1===221)||
    !recovered.localizedMessageStatus.every(m=>m.status==="validated-five-language-block"))return false;
  return extendedHeaders.every((offset,i)=>rom.readUInt32LE(table.offset+(210+i)*4)===0x08000000+offset);
}
