import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";

// Opcode/operand fingerprints from pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/data/ground/ground_event_data.h. No reference ROM offsets are used.
// Symbolic IDs resolve from the independently verified native tables.
const FINGERPRINTS={"GETOUT_U00E01A":[[242,0,20,0,0,"GETOUT U00E01A\n"],[185,0,"v:SCENARIO_MAIN",18,4],[231,0,1,0,0],[244,0,0,0,0],[169,0,"v:SCENARIO_MAIN",19,1],[166,0,"v:PARTNER1_KIND",0,0],[166,0,"v:PARTNER2_KIND",0,0],[244,0,1,0,0],[192,0,"v:DUNGEON_ENTER",0,0],[204,0,2,80,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,2,0,0],[179,3,"v:START_MODE",9,0],[179,3,"v:START_MODE",10,0],[244,0,3,0,0],[233,0,"f:EVENT_DIVIDE",0,0]],"GETOUT_R00E01A":[[242,0,20,0,0,"GETOUT R00E01A\n"],[192,0,"v:DUNGEON_ENTER",0,0],[204,0,0,81,0],[231,0,1,0,0],[244,0,0,0,0],[179,2,"v:START_MODE",9,0],[179,2,"v:START_MODE",10,0],[233,0,"f:EVENT_S00E01A_L001",0,0],[244,0,2,0,0],[169,0,"v:SCENARIO_SELECT",56,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,1,0,0],[233,0,"f:EVENT_DIVIDE",0,0]],"GETOUT_T00E01A":[[242,0,19,0,0,"GETOUT T00E01A\n"],[185,0,"v:SCENARIO_MAIN",18,4],[231,0,1,0,0],[244,0,0,0,0],[169,0,"v:SCENARIO_MAIN",19,1],[166,0,"v:PARTNER1_KIND",0,0],[166,0,"v:PARTNER2_KIND",0,0],[244,0,1,0,0],[192,0,"v:DUNGEON_ENTER",0,0],[204,0,2,82,0],[231,0,3,0,0],[244,0,2,0,0],[242,0,20,0,0,"GETOUT T00E01A 7&8\n"],[192,0,"v:DUNGEON_ENTER_INDEX",0,0],[204,0,4,78,0],[204,0,5,79,0],[179,6,"v:START_MODE",10,0],[179,7,"v:START_MODE",9,0],[231,0,8,0,0],[244,0,7,0,0],[192,0,"v:DUNGEON_ENTER_INDEX",0,0],[204,0,9,55,0],[204,0,10,56,0],[204,0,11,57,0],[204,0,12,58,0],[204,0,13,59,0],[204,0,14,60,0],[204,0,15,61,0],[204,0,16,62,0],[204,0,17,63,0],[204,0,18,64,0],[204,0,19,65,0],[204,0,20,66,0],[204,0,21,67,0],[204,0,22,68,0],[204,0,23,69,0],[204,0,24,70,0],[204,0,25,71,0],[204,0,26,72,0],[204,0,27,73,0],[204,0,28,74,0],[204,0,29,75,0],[204,0,30,76,0],[204,0,31,77,0],[231,0,3,0,0],[244,0,9,0,0],[177,1,0,0,0],[231,0,32,0,0],[244,0,10,0,0],[177,1,1,0,0],[231,0,32,0,0],[244,0,11,0,0],[177,1,2,0,0],[231,0,32,0,0],[244,0,12,0,0],[177,1,3,0,0],[231,0,32,0,0],[244,0,13,0,0],[177,1,4,0,0],[231,0,32,0,0],[244,0,14,0,0],[177,1,5,0,0],[231,0,32,0,0],[244,0,15,0,0],[177,1,6,0,0],[231,0,32,0,0],[244,0,16,0,0],[177,1,7,0,0],[231,0,32,0,0],[244,0,17,0,0],[177,1,8,0,0],[231,0,32,0,0],[244,0,18,0,0],[177,1,9,0,0],[231,0,32,0,0],[244,0,19,0,0],[177,1,10,0,0],[231,0,32,0,0],[244,0,20,0,0],[177,1,11,0,0],[231,0,32,0,0],[244,0,21,0,0],[177,1,12,0,0],[231,0,32,0,0],[244,0,22,0,0],[177,1,13,0,0],[231,0,32,0,0],[244,0,23,0,0],[177,1,14,0,0],[231,0,32,0,0],[244,0,24,0,0],[177,1,15,0,0],[231,0,32,0,0],[244,0,25,0,0],[177,1,16,0,0],[231,0,32,0,0],[244,0,26,0,0],[177,1,17,0,0],[231,0,32,0,0],[244,0,27,0,0],[177,1,18,0,0],[231,0,32,0,0],[244,0,28,0,0],[177,1,19,0,0],[231,0,32,0,0],[244,0,29,0,0],[177,1,20,0,0],[231,0,32,0,0],[244,0,30,0,0],[177,1,21,0,0],[231,0,32,0,0],[244,0,31,0,0],[231,0,32,0,0],[244,0,3,0,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,8,0,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,6,0,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,32,0,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,4,0,0],[233,0,"f:GETOUT_M01E07T",0,0],[244,0,5,0,0],[233,0,"f:GETOUT_M01E08T",0,0]],"GETOUT_M01E07T":[[242,0,19,0,0,"GETOUT M01E07T\n"],[179,1,"v:SCENARIO_MAIN",11,0],[179,2,"v:SCENARIO_MAIN",12,0],[231,0,3,0,0],[244,0,1,0,0],[179,4,"v:START_MODE",9,0],[179,3,"v:START_MODE",10,0],[233,0,"f:EVENT_M01E07A_T001",0,0],[244,0,4,0,0],[233,0,"f:EVENT_M01E07A_T002",0,0],[244,0,2,0,0],[179,5,"v:START_MODE",9,0],[179,3,"v:START_MODE",10,0],[233,0,"f:EVENT_M01E07B_T001",0,0],[244,0,5,0,0],[233,0,"f:EVENT_M01E07B_T002",0,0],[244,0,3,0,0],[233,0,"f:EVENT_DIVIDE",0,0]],"GETOUT_M01E08T":[[242,0,19,0,0,"GETOUT M01E08T\n"],[179,1,"v:SCENARIO_MAIN",13,0],[179,2,"v:SCENARIO_MAIN",14,0],[231,0,3,0,0],[244,0,1,0,0],[179,4,"v:START_MODE",9,0],[179,3,"v:START_MODE",10,0],[233,0,"f:EVENT_M01E08A_T001",0,0],[244,0,4,0,0],[233,0,"f:EVENT_M01E08A_T002",0,0],[244,0,2,0,0],[179,5,"v:START_MODE",9,0],[179,3,"v:START_MODE",10,0],[233,0,"f:EVENT_M01E08B_T001",0,0],[244,0,5,0,0],[233,0,"f:EVENT_M01E08B_T002",0,0],[244,0,3,0,0],[233,0,"f:EVENT_DIVIDE",0,0]]};
FINGERPRINTS.EVENT_DIVIDE=[[196,0,"v:SCENARIO_SELECT",0,0],[205,2,0,0,0],[205,2,1,57,0],[205,2,2,56,0],[205,2,3,30,0],[205,2,4,31,0],[205,2,5,33,0],[205,2,6,34,0],[205,2,7,36,0],[205,2,8,38,0],[205,2,9,39,0],[205,2,10,40,0],[205,2,11,41,0],[205,2,12,42,0],[205,2,13,44,0],[205,2,14,46,0],[205,2,15,47,0],[205,2,16,49,0],[205,2,17,51,0],[205,2,18,52,0],[205,2,19,53,0],[205,2,20,54,0],[205,2,21,58,0],[169,0,"v:SCENARIO_SELECT",0,0],[244,0,0,0,0],[196,0,"v:SCENARIO_MAIN",0,0],[205,2,22,0,0],[205,2,22,1,0],[205,2,21,58,0],[196,0,"v:SCENARIO_MAIN",0,0],[205,6,24,10,0],[205,6,25,17,0],[205,6,26,27,0],[236,0,"v:GROUND_ENTER",0,0],[244,0,22,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[169,0,"v:SCENARIO_MAIN",1,0],[233,0,"f:EVENT_M00E01A_L001",0,0],[244,0,24,0,0],[233,0,"f:EVENT_DIVIDE_FIRST",0,0],[244,0,25,0,0],[233,0,"f:EVENT_DIVIDE_SECOND",0,0],[244,0,26,0,0],[233,0,"f:EVENT_DIVIDE_AFTER",0,0],[244,0,1,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[232,0,"f:EVENT_DIVIDE_NEXT_DAY_FUNC",0,0],[233,0,"f:EVENT_DIVIDE",0,0],[244,0,2,0,0],[233,0,"f:EVENT_R00E01A_L001",0,0],[244,0,3,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S01E01B_L001L",0,0],[244,0,4,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S01E02A_L002L",0,0],[244,0,5,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S02E01A_L004L",0,0],[244,0,6,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S02E02A_L003L",0,0],[244,0,7,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S03E01A_L002L",0,0],[244,0,8,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S04E01A_L002L",0,0],[244,0,9,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S04E01B_L001L",0,0],[244,0,10,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S04E01C_L001L",0,0],[244,0,11,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S04E01D_L001L",0,0],[244,0,12,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S04E01E_L001L",0,0],[244,0,13,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S05E01A_L002L",0,0],[244,0,14,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S06E01A_L002L",0,0],[244,0,15,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S06E01B_L002L",0,0],[244,0,16,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S07E01A_L003L",0,0],[244,0,17,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S08E01A_L006L",0,0],[244,0,18,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S08E01A_L008L",0,0],[244,0,19,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S09E01A_L005L",0,0],[244,0,20,0,0],[169,0,"v:SCENARIO_SELECT",0,0],[233,0,"f:EVENT_S09E01B_L002L",0,0],[244,0,21,0,0],[197,0,"v:SCENARIO_MAIN",0,0],[204,0,27,0,0],[231,0,28,0,0],[244,0,27,0,0],[169,0,"v:SCENARIO_SELECT",58,1],[169,0,"v:SCENARIO_MAIN",58,1],[232,0,"f:EVENT_DIVIDE_INIT_FUNC",0,0],[166,0,"v:GROUND_ENTER",0,0],[166,0,"v:GROUND_GETOUT",0,0],[244,0,28,0,0],[236,0,"v:GROUND_ENTER",0,0]];
export function probeGetoutReferenceSpan(rom,row,ceiling,stride,variables,functions){
  const fingerprint=FINGERPRINTS[row.name];
  if(!fingerprint)return null;
  const result={name:row.name,status:"reference-getout-span-mismatch",commands:[],matchedRecords:0,debugRecords:0};
  const start=row.scriptOffset;
  if(![16,24].includes(stride)||!Number.isInteger(start)||start<0||
    !Number.isInteger(ceiling)||ceiling>rom.length||ceiling<=start)return {...result,reason:"invalid-ceiling"};
  const variableIds=new Map((variables?.rows??[]).map(r=>[r.name,r.id]));
  const functionIds=new Map((functions?.rows??[]).map(r=>[r.name,r.id]));
  const resolve=x=>typeof x==="number"?x:x.startsWith("v:")?variableIds.get(x.slice(2)):functionIds.get(x.slice(2));
  const atRecord=at=>at+stride<=ceiling?[rom[at],rom[at+1],rom.readInt16LE(at+2),rom.readInt32LE(at+4),rom.readInt32LE(at+8)]:null;
  let at=start;
  const debugOffsets=new Set(),debugPointers=[],debugMarkers=[];
  // B24P diagnostics from the owner's ROM: all five first F2 records
  // carry reference argShort + 1. This exception is restricted to the
  // named fingerprints and the independently verified regional table.
  const regional=stride===24&&variables?.rows?.some(r=>r.id===2&&r.name==="LANG_MODE")&&
    variables.rows.some(r=>r.id===39&&r.name==="HERO_TALK_KIND");
  function mismatch(reason,fields={}){
    const pos=fields.commandOffset??at;
    const records=[];
    for(let k=0;k<8&&pos+k*stride+stride<=ceiling;k++){
      const offset=pos+k*stride;
      records.push({offset,operands:atRecord(offset),
        tailHex:rom.subarray(offset+12,offset+stride).toString("hex")});
    }
    return {...result,reason,...fields,debugMarkers,followingRecords:records};
  }
  if(atRecord(at)?.[0]===0xf6){debugOffsets.add(at);at+=stride;}
  for(const expected of fingerprint){
    const actual=atRecord(at);
    if(expected[0]===0xf2){
      // F2 is a diagnostic command, not a story-state operation.
      // Its text identity is kept separate from executable operands.
      if(actual?.[0]!==0xf2)continue;
      const ptr=rom.readUInt32LE(at+12)-0x08000000;
      const shortDelta=actual[2]-expected[2];
      const operandsMatch=expected.slice(0,5).every((x,j)=>j===2?
        shortDelta===0||regional&&shortDelta===1:x===actual[j]);
      const safePointer=ptr>=start&&ptr<ceiling;
      const end=safePointer?rom.indexOf(0,ptr):-1;
      const boundedText=safePointer&&end>ptr&&end<ceiling&&end-ptr<=128;
      const raw=boundedText?rom.subarray(ptr,end):Buffer.alloc(0);
      const preview=raw.toString("latin1");
      const expectedText=expected[5];
      const exact=preview===expectedText;
      const normalized=preview.replace(/(?:\\r?\\n|#n|\r?\n)$/,"")===expectedText.trimEnd();
      const marker={commandOffset:at,referenceOperands:expected.slice(0,5),actual,
        shortDelta,pointerOffset:ptr,tailHex:rom.subarray(at+12,at+stride).toString("hex"),
        rawHex:raw.toString("hex"),preview,textIdentity:exact?"exact-reference":
          normalized?"reference-name-with-newline-variant":"unverified-debug-text"};
      if(!operandsMatch||!boundedText||!exact&&!normalized)
        return mismatch("debug-marker-mismatch",{commandOffset:at,actual,pointerOffset:ptr,debugMarker:marker});
      debugMarkers.push(marker);
      debugOffsets.add(at);debugPointers.push(ptr);at+=stride;result.debugRecords++;continue;
    }
    const operands=expected.map(resolve);
    if(operands.some(x=>x===undefined))return {...result,reason:"unverified-symbolic-id",expected};
    if(!actual||!operands.every((x,j)=>x===actual[j])||
      !rom.subarray(at+12,at+stride).every(b=>b===0))
      return mismatch("command-fingerprint-mismatch",{commandOffset:at,expected:operands,actual});
    result.matchedRecords++;at+=stride;
  }
  if(debugPointers.some(ptr=>ptr<at))return mismatch("debug-text-overlaps-commands",{commandOffset:start});
  const decoded=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:at},stride,
    row.name==="EVENT_DIVIDE"?{terminalOpcodes:[0xec]}:undefined);
  if(decoded.status!=="bounded")return {...result,reason:decoded.status};
  return {...result,status:"structural-span-candidate",recovery:row.name==="EVENT_DIVIDE"?"reference-event-divide-fingerprint":"reference-getout-fingerprint",debugMarkers,
    boundary:{offset:at,kinds:["complete-reference-command-fingerprint"]},
    enclosingBoundary:{offset:ceiling,kinds:["native-function-record-or-target"]},
    commands:decoded.commands.map(c=>({...c,referenceDebugMarker:debugOffsets.has(c.offset),
      pointerWords:Array.from({length:(stride-12)/4},(_,j)=>rom.readUInt32LE(c.offset+12+j*4))}))};
}
