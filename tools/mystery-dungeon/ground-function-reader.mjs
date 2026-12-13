import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { probeGetoutReferenceSpan } from "./ground-getout-reference.mjs";
import { locateGroundStoryVariables } from "./ground-story-variables.mjs";
import { readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";
import { inspectActorScriptSpan } from "./ground-actor-script-reader.mjs";
import { inspectActorMessagePointer, buildGroundActorInteractionEvidence } from "./ground-actor-interaction-reader.mjs";

// 407 reference rows, from pret/pmd-red ground_event_data.h at 69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
// Native names, types and nullability must agree; no US ROM offsets are used.
const REFERENCE=[["END_TALK",4,true],["WAIT_END_TALK_FUNC",4,true],["WAIT_END_EVENT_FUNC",4,true],["WAIT_START_FUNC",4,true],["INCOMPLETE_TALK",4,true],["NORMAL_WAIT_END_TALK",4,true],["LIVES_REPLY_NORMAL",4,true],["LIVES_REPLY",4,true],["OBJECT_REPLY_NORMAL",4,true],["EXAMINE_MISS",4,true],["ENTER_WAIT_FUNC",4,true],["UNIT_TALK",4,true],["HABITAT_TALK",4,true],["HABITAT_TALK_S01E02A",4,true],["HABITAT_MOVE1",5,true],["HABITAT_MOVE2",5,true],["HABITAT_MOVE_PAUSE",5,true],["HABITAT_MOVE_STAY_FIX",5,true],["HABITAT_MOVE_STAY_TURN",5,true],["LIVES_MOVE_NORMAL",5,true],["LIVES_MOVE_CHANGE",5,true],["OBJECT_MOVE_NORMAL",5,true],["OBJECT_MOVE_CHANGE",5,true],["EFFECT_MOVE_NORMAL",5,true],["EFFECT_MOVE_CHANGE",5,true],["MOVE_INIT",5,true],["MOVE_PAUSE",5,true],["MOVE_STAY",5,true],["MOVE_SLEEP",5,true],["MOVE_RANDOM",5,true],["MOVE_BOY",5,true],["MOVE_GIRL",5,true],["WAKEUP_FUNC",9,true],["LOOK_AROUND_FUNC",9,true],["LOOK_AROUND_DOWN_FUNC",9,true],["LOOK_AROUND_RIGHT_FUNC",9,true],["LOOK_AROUND_LEFT_FUNC",9,true],["JUMP_HAPPY_FUNC",9,true],["JUMP_SURPRISE_FUNC",9,true],["JUMP_ANGRY_FUNC",9,true],["NOTICE_FUNC",9,true],["QUESTION_FUNC",9,true],["SWEAT_FUNC",9,true],["SHOCK_FUNC",9,true],["SPREE_START_FUNC",9,true],["SPREE_END_FUNC",9,true],["SMILE_START_FUNC",9,true],["SMILE_END_FUNC",9,true],["ANGRY_START_FUNC",9,true],["ANGRY_END_FUNC",9,true],["MOVE_PLAZA_SLEEP",5,true],["INIT_PLAZA_SLEEP_STAY_FUNC",9,true],["INIT_PLAZA_SLEEP_TALK_FUNC",9,true],["INIT_SLEEP_FUNC",8,true],["INIT_BASE_FUNC",8,true],["INIT_DEBUG_HABITAT",8,true],["NORMAL_MESSAGE",7,false],["NORMAL_EVENT",7,false],["NORMAL_CAMERA",7,true],["DISMISSAL_SALLY_MEMBER_FUNC",7,true],["DISMISSAL_SALLY_MEMBER2_FUNC",7,true],["DISMISSAL_SALLY_MEMBER3_FUNC",7,true],["DISMISSAL_SALLY_MEMBER4_FUNC",7,true],["NEXT_SAVE_FUNC",7,true],["NEXT_SAVE2_FUNC",7,true],["SAVE_POINT",7,true],["WAREHOUSE_POINT",7,true],["SAVE_AND_WAREHOUSE_POINT",7,true],["WORLD_MAP_POINT",7,true],["FORMATION_HERO",7,true],["EVOLUTION_HERO",7,true],["WARP_LIVES_START",7,true],["WARP_LIVES_START2",7,true],["WARP_LIVES_START3",7,true],["WARP_LIVES_ARRIVE",7,true],["WARP_LIVES_ARRIVE2",7,true],["WARP_LIVES_ARRIVE3",7,true],["LIVES_WARP_START_FUNC",7,true],["LIVES_WARP_START2_FUNC",7,true],["LIVES_WARP_START3_FUNC",7,true],["LIVES_WARP_START_SUB",7,true],["LIVES_WARP_ARRIVE_FUNC",7,true],["LIVES_WARP_ARRIVE2_FUNC",7,true],["LIVES_WARP_ARRIVE3_FUNC",7,true],["LIVES_WARP_ARRIVE_SUB",7,true],["GET_ITEM_FUNC",7,true],["GET_ITEM_WAIT_FUNC",7,true],["GET_ITEM2_FUNC",7,true],["GET_ITEM2_WAIT_FUNC",7,true],["JOIN_FUNC",7,true],["LODGE_START_FUNC",7,true],["LODGE_WAIT_FUNC",7,true],["LODGE_END_FUNC",7,true],["LODGE_SOUND_FUNC",7,true],["SAVE_START_FUNC",7,true],["SAVE_WAIT_FUNC",7,true],["SAVE_END_FUNC",7,true],["SAVE_SOUND_FUNC",7,true],["EFFECT_TEST1",9,true],["EFFECT_TEST2",9,true],["EFFECT_MOVE_DIVE",9,true],["EFFECT_MOVE_WAVE",9,true],["EVENT_DIVIDE",7,true],["EVENT_DIVIDE_NEXT",7,true],["EVENT_DIVIDE_INIT_FUNC",7,true],["EVENT_DIVIDE_NEXT_DAY_FUNC",7,true],["EVENT_DIVIDE_NEXT_DAY2_FUNC",7,true],["EVENT_DIVIDE_FIRST",7,true],["EVENT_DIVIDE_SECOND",7,true],["EVENT_DIVIDE_AFTER",7,true],["EVENT_DIVIDE_WARP_LOCK_FUNC",7,true],["EVENT_RESCUE_ENTER_CHECK",7,true],["EVENT_RESCUE",7,true],["DEBUG_SCRIPT",7,true],["DEMO_CANCEL",7,true],["DEMO_01",10,true],["DEMO_02",10,true],["DEMO_03",10,true],["DEMO_04",10,true],["EVENT_M00E01A_L001",10,true],["EVENT_M01E01A_L001",10,true],["EVENT_M01E01A_L002",10,true],["EVENT_M01E01A_L003",10,true],["EVENT_M01E02A_L001",10,true],["EVENT_M01E02A_L001B",12,true],["EVENT_M01E02A_L001C",10,true],["EVENT_M01E02A_L002",10,true],["EVENT_M01E02A_L003",10,true],["EVENT_M01E02A_L004",10,true],["EVENT_M01E02A_L005",10,true],["EVENT_M01E02A_L006",10,true],["EVENT_M01E02B_L001",10,true],["EVENT_M01E02B_L002",10,true],["EVENT_M01E02B_L003",10,true],["EVENT_M01E02B_L004",10,true],["EVENT_M01E02B_L004B",10,true],["EVENT_M01E02B_L005",10,true],["EVENT_M01E02B_L006",10,true],["EVENT_M01E02B_L007",10,true],["EVENT_M01E02B_L008",10,true],["EVENT_M01E03A_L000",10,true],["EVENT_M01E03A_L001",10,true],["EVENT_M01E03A_L002",10,true],["EVENT_M01E03A_L003",10,true],["EVENT_M01E03A_L004",10,true],["EVENT_M01E03A_L005",10,true],["EVENT_M01E03A_L006",10,true],["EVENT_M01E03A_L007",10,true],["EVENT_M01E03A_L008",10,true],["EVENT_M01E03A_L009",10,true],["EVENT_M01E03A_L010",10,true],["EVENT_M01E03A_L011",10,true],["EVENT_M01E04A_L000",10,true],["EVENT_M01E04A_L001",10,true],["EVENT_M01E04A_L002",10,true],["EVENT_M01E04A_L003",10,true],["EVENT_M01E04A_L004",10,true],["EVENT_M01E04A_L005",12,true],["EVENT_M01E04A_L006",10,true],["EVENT_M01E04B_L000",10,true],["EVENT_M01E04B_L001",10,true],["EVENT_M01E04B_L002",10,true],["EVENT_M01E04B_L003",10,true],["EVENT_M01E04B_L004",10,true],["EVENT_M01E04B_L005",10,true],["EVENT_M01E04B_L006",10,true],["EVENT_M01E04B_L007",10,true],["EVENT_M01E05A_L000",10,true],["EVENT_M01E05A_L001",10,true],["EVENT_M01E05A_L002",10,true],["EVENT_M01E05A_L003",10,true],["EVENT_M01E05A_L004",10,true],["EVENT_M01E05A_L005",10,true],["EVENT_M01E05A_L006",10,true],["EVENT_M01E05B_L000",10,true],["EVENT_M01E05B_L001",10,true],["EVENT_M01E05B_L002",10,true],["EVENT_M01E05B_L003",12,true],["EVENT_M01E05B_L004",10,true],["EVENT_M01E05B_L005",10,true],["EVENT_M01E06A_L001",10,true],["EVENT_M01E06A_L002",10,true],["EVENT_M01E06A_L003",10,true],["EVENT_M01E07A_L001",10,true],["EVENT_M01E07A_L002",10,true],["EVENT_M01E07A_L003",10,true],["EVENT_M01E07A_L004",10,true],["EVENT_M01E07A_L005",10,true],["EVENT_M01E07A_T001",10,true],["EVENT_M01E07A_T002",10,true],["EVENT_M01E07B_L001",10,true],["EVENT_M01E07B_L002",10,true],["EVENT_M01E07B_L003",10,true],["EVENT_M01E07B_L004",10,true],["EVENT_M01E07B_L005",10,true],["EVENT_M01E07B_T001",10,true],["EVENT_M01E07B_T002",10,true],["EVENT_M01E08A_L001",10,true],["EVENT_M01E08A_L002",10,true],["EVENT_M01E08A_L003",10,true],["EVENT_M01E08A_L004",10,true],["EVENT_M01E08A_L005",10,true],["EVENT_M01E08A_T001",10,true],["EVENT_M01E08A_T002",10,true],["EVENT_M01E08B_L001",10,true],["EVENT_M01E08B_L002",10,true],["EVENT_M01E08B_L003",10,true],["EVENT_M01E08B_L004",10,true],["EVENT_M01E08B_L005",10,true],["EVENT_M01E08B_L006",10,true],["EVENT_M01E08B_T001",10,true],["EVENT_M01E08B_T002",10,true],["EVENT_M01E09A_L001",10,true],["EVENT_M01E09A_L002",10,true],["EVENT_M01E09A_L003",10,true],["EVENT_M01E09A_L004",10,true],["EVENT_M01E09A_L005",10,true],["EVENT_M01E09A_L006",10,true],["EVENT_M01E09A_L007",10,true],["EVENT_M01E09A_L008",10,true],["EVENT_M01E09A_L009",10,true],["EVENT_M01E09A_L010",10,true],["EVENT_M01E09A_L011",10,true],["EVENT_M01E09A_L012",10,true],["EVENT_M01E09A_L013",10,true],["EVENT_M01E09A_L014",10,true],["EVENT_M01E09A_L015",10,true],["EVENT_M01E10A_L001",10,true],["EVENT_M01E10A_L002",10,true],["EVENT_M01E10A_L003",10,true],["EVENT_M01E10A_L004",10,true],["EVENT_M01E10A_L005",10,true],["EVENT_M01E10A_L006",10,true],["EVENT_M01E10A_L007",10,true],["EVENT_M01E10A_L008",10,true],["EVENT_M01END_L001",10,true],["EVENT_M01END_L002",10,true],["EVENT_M02E01A_L001",10,true],["EVENT_M02E01A_L002",10,true],["EVENT_M02E01A_L003",10,true],["EVENT_M02E02A_L001",10,true],["EVENT_M02E02B_L001",10,true],["EVENT_M02E02C_L001",10,true],["EVENT_M02E02D_L001",10,true],["EVENT_M02E02E_L001",10,true],["EVENT_M02E02F_L001",10,true],["EVENT_M02E02G_L001",10,true],["EVENT_M02E02H_L001",10,true],["EVENT_M02END_L001",10,true],["EVENT_S00E01A_L001",10,true],["EVENT_S00E01A_L002",10,true],["EVENT_S00E01A_L003",10,true],["EVENT_S00E01A_L004",10,true],["EVENT_S01E01A_START",11,true],["EVENT_S01E01A_CONTINUE",11,true],["EVENT_S01E01A_END",11,true],["EVENT_S01E01A_L001",12,true],["EVENT_S01E01A_L002",10,true],["EVENT_S01E01A_L003",10,true],["EVENT_S01E01B_L001",10,true],["EVENT_S01E01B_L001L",12,true],["EVENT_S01E01C_L001",10,true],["EVENT_S01E02A_START",11,true],["EVENT_S01E02A_END",11,true],["EVENT_S01E02A_L001",10,true],["EVENT_S01E02A_L002",10,true],["EVENT_S01E02A_L002L",12,true],["EVENT_S01E02B_L001",12,true],["EVENT_S01E02B_L002",12,true],["EVENT_S02E01A_START",11,true],["EVENT_S02E01A_END",11,true],["EVENT_S02E01A_L001",12,true],["EVENT_S02E01A_L002",12,true],["EVENT_S02E01A_L003",12,true],["EVENT_S02E01A_L004",12,true],["EVENT_S02E01A_L004L",12,true],["EVENT_S02E02A_START",11,true],["EVENT_S02E02A_END",11,true],["EVENT_S02E02A_L001",12,true],["EVENT_S02E02A_L002",10,true],["EVENT_S02E02A_L003",12,true],["EVENT_S02E02A_L003L",12,true],["EVENT_S03E01A_START",11,true],["EVENT_S03E01A_CONTINUE",11,true],["EVENT_S03E01A_END",11,true],["EVENT_S03E01A_L001",10,true],["EVENT_S03E01A_L002",12,true],["EVENT_S03E01A_L002L",12,true],["EVENT_S04E01A_START",11,true],["EVENT_S04E01A_LAST",11,true],["EVENT_S04E01A_END",11,true],["EVENT_S04E01A_L001",10,true],["EVENT_S04E01A_L002",10,true],["EVENT_S04E01A_L002L",12,true],["EVENT_S04E01B_L001",10,true],["EVENT_S04E01B_L001L",12,true],["EVENT_S04E01C_L001",10,true],["EVENT_S04E01C_L001L",12,true],["EVENT_S04E01D_L001",10,true],["EVENT_S04E01D_L001L",12,true],["EVENT_S04E01E_L001",10,true],["EVENT_S04E01E_L001L",12,true],["EVENT_S04E01F_L001",12,true],["EVENT_S05E01A_START",11,true],["EVENT_S05E01A_CONTINUE",11,true],["EVENT_S05E01A_END",11,true],["EVENT_S05E01A_L001",10,true],["EVENT_S05E01A_L002",12,true],["EVENT_S05E01A_L002L",12,true],["EVENT_S06E01A_START",11,true],["EVENT_S06E01A_CONTINUE",11,true],["EVENT_S06E01A_END",11,true],["EVENT_S06E01A_L001",10,true],["EVENT_S06E01A_L002",10,true],["EVENT_S06E01A_L002L",12,true],["EVENT_S06E01B_L001",10,true],["EVENT_S06E01B_L002",10,true],["EVENT_S06E01B_L002L",12,true],["EVENT_S07E01A_START",11,true],["EVENT_S07E01A_END",11,true],["EVENT_S07E01A_L001",12,true],["EVENT_S07E01A_L002",12,true],["EVENT_S07E01A_L003",12,true],["EVENT_S07E01A_L003L",12,true],["EVENT_S08E01A_START",11,true],["EVENT_S08E01A_END",11,true],["EVENT_S08E01A_L001",12,true],["EVENT_S08E01A_L002",12,true],["EVENT_S08E01A_L003",12,true],["EVENT_S08E01A_L004",12,true],["EVENT_S08E01A_L005",12,true],["EVENT_S08E01A_L005B",10,true],["EVENT_S08E01A_L006",10,true],["EVENT_S08E01A_L006L",12,true],["EVENT_S08E01A_L007",12,true],["EVENT_S08E01A_L008",10,true],["EVENT_S08E01A_L008L",12,true],["EVENT_S08E01A_L008A",10,true],["EVENT_S08E01A_L008B",10,true],["EVENT_S08E01A_L008C",10,true],["EVENT_S09E01A_START",11,true],["EVENT_S09E01A_END",11,true],["EVENT_S09E01A_L001",12,true],["EVENT_S09E01A_L002",12,true],["EVENT_S09E01A_L003",12,true],["EVENT_S09E01A_L004",10,true],["EVENT_S09E01A_L004B",10,true],["EVENT_S09E01A_L005",10,true],["EVENT_S09E01A_L005L",12,true],["EVENT_S09E01B_L001",10,true],["EVENT_S09E01B_L001B",10,true],["EVENT_S09E01B_L002",10,true],["EVENT_S09E01B_L002L",12,true],["EVENT_S09E01C_L001",12,true],["EVENT_R00E01A_L001",7,true],["COMMON_ENTER",1,true],["DEBUG_ENTER",1,true],["GETOUT_NORMAL",2,false],["GETOUT_HABITAT",2,true],["GETOUT_M01E01A",2,true],["GETOUT_M01E02A",2,true],["GETOUT_M01E02B",2,true],["GETOUT_M01E03A",2,true],["GETOUT_M01E04A",2,true],["GETOUT_M01E04B",2,true],["GETOUT_M01E05A",2,true],["GETOUT_M01E07A",2,true],["GETOUT_M01E07B",2,true],["GETOUT_M01E08A",2,true],["GETOUT_M01E08B",2,true],["GETOUT_M01E09A",2,true],["GETOUT_M01E10A",2,true],["GETOUT_S00E01A",2,true],["GETOUT_S01E01A",2,true],["GETOUT_S01E02A",2,true],["GETOUT_S02E01A",2,true],["GETOUT_S02E02A",2,true],["GETOUT_S03E01A",2,true],["GETOUT_S04E01A",2,true],["GETOUT_S04E01B",2,true],["GETOUT_S04E01C",2,true],["GETOUT_S04E01D",2,true],["GETOUT_S04E01E",2,true],["GETOUT_S05E01A",2,true],["GETOUT_S06E01A",2,true],["GETOUT_S06E01B",2,true],["GETOUT_S07E01A",2,true],["GETOUT_S08E01A",2,true],["GETOUT_S09E01A",2,true],["GETOUT_S09E01B",2,true],["GETOUT_D62E01A",2,true],["GETOUT_D43E01A",2,true],["GETOUT_D44E01A",2,true],["GETOUT_D45E01A",2,true],["GETOUT_D46E01A",2,true],["GETOUT_U00E01A",2,true],["GETOUT_R00E01A",2,true],["GETOUT_T00E01A",2,true],["GETOUT_M01E07T",2,true],["GETOUT_M01E08T",2,true],["EVENT_CONTROL",7,false],["EVENT_WAKEUP",7,false],["EVENT_STATION",7,false],["STATION_CONTROL",8,false],["ENTER_CONTROL",1,false],["SETUP_DEBUG_CAMERA",7,true],["MOVE_DEBUG_CAMERA",5,true]];
const BASE=0x08000000;
function offset(rom,word){return word>=BASE&&word-BASE<rom.length?word-BASE:null;}
export function locateGroundFunctionTable(rom,stride,reference=REFERENCE,requiredRows=reference===REFERENCE?83:reference.length){
  if(![16,24].includes(stride)||reference.length<4||requiredRows<4||requiredRows>reference.length)return {status:"unsupported-profile",rows:[],candidates:[]};
  const needle=Buffer.from(reference[0][0]+"\0","ascii");
  const candidates=[];
  for(let n=rom.indexOf(needle);n>=0;n=rom.indexOf(needle,n+1)){
    const ptr=Buffer.alloc(4);ptr.writeUInt32LE(BASE+n);
    for(let hit=rom.indexOf(ptr);hit>=0;hit=rom.indexOf(ptr,hit+1)){
      const start=hit-4;
      if(start<0||start%4||start+requiredRows*12>rom.length)continue;
      const rows=[];
      for(let id=0;id<reference.length;id++){
        const at=start+id*12,[name,type,hasScript]=reference[id];
        if(at+12>rom.length)break;
        const nameOffset=offset(rom,rom.readUInt32LE(at+4));
        const scriptWord=rom.readUInt32LE(at+8),scriptOffset=offset(rom,scriptWord);
        if(rom.readInt16LE(at)!==id||rom.readInt16LE(at+2)!==type||nameOffset===null||
          !rom.subarray(nameOffset,nameOffset+name.length+1).equals(Buffer.from(name+"\0","ascii"))||
          (hasScript?(scriptOffset===null||scriptOffset%4!==0||scriptOffset+stride>rom.length||rom[scriptOffset]>0xf6):scriptWord!==0))break;
        rows.push({id,name,type,refOffset:at,nameOffset,scriptOffset});
      }
      if(rows.length>=4)candidates.push({offset:start,matchedRows:rows.length,rows});
    }
  }
  const full=candidates.filter(c=>c.matchedRows>=requiredRows);
  const unique=new Map(full.map(c=>[c.offset,c]));
  const diagnostics=[...new Map(candidates.map(c=>[c.offset,{offset:c.offset,matchedRows:c.matchedRows}])).values()];
  if(unique.size!==1)return {status:unique.size?"ambiguous-native-function-table":"unverified-native-function-table",
    expectedRows:reference.length,requiredRows,rows:[],candidates:diagnostics};
  const verified=[...unique.values()][0];
  return {status:"verified-native-function-prefix",offset:verified.offset,expectedRows:reference.length,
    requiredRows,rows:verified.rows,candidates:diagnostics,
    firstUnmatchedReference:verified.matchedRows<reference.length?{id:verified.matchedRows,name:reference[verified.matchedRows][0]}:null};
}
// Independent reference fingerprints: exact non-debug commands of
// INCOMPLETE_TALK and EXAMINE_MISS from ground_event_data.h.
// Match opcodes AND operands before inspecting the regional tail.
const DIALOGUE_PROBES=[
  {id:4,name:"INCOMPLETE_TALK",expected:[[0x32,0,-1,0,0],[0xe9,0,0,0,0]]},
  {id:9,name:"EXAMINE_MISS",expected:[[0x32,0,-1,0,0],[0x32,0,-1,0,0],[0xe9,0,0,0,0]]},
  {id:11,name:"UNIT_TALK",expected:[[0x54,0,2,0,0],[0x2d,7,0,0,0],[0xdb,0,1,0,0],
    [0x2e,null,0,0,0],[0x2e,0,1,-2,0],[0x34,0,1,0,0],[0xe9,0,0,0,0]]}
];
export function probeGroundFunctionDialogue(rom,stride,table){
  if(![16,24].includes(stride))return [];
  return DIALOGUE_PROBES.map(probe=>{
    const row=table.rows.find(r=>r.id===probe.id&&r.name===probe.name);
    const result={functionId:probe.id,name:probe.name,scriptOffset:row?.scriptOffset??null,
      status:"missing-native-reference",expected:probe.expected,records:[],messages:[],active:false};
    if(row?.scriptOffset==null)return result;
    const start=row.scriptOffset;
    const next=table.rows.flatMap(r=>[r.scriptOffset,r.nameOffset,r.refOffset])
      .filter(n=>Number.isInteger(n)&&n>start).sort((a,b)=>a-b)[0]??rom.length;
    result.nextKnownRecord=next;
    let at=start;
    if(rom[at]===0xf6)at+=stride;
    const count=Math.min(12,Math.max(0,Math.floor((next-at)/stride)));
    for(let i=0;i<count;i++){
      const pos=at+i*stride,raw=rom.subarray(pos,pos+stride);
      const operands=[raw[0],raw[1],raw.readInt16LE(2),raw.readInt32LE(4),raw.readInt32LE(8)];
      result.records.push({offset:pos,operands,rawHex:raw.toString("hex"),
        tailHex:raw.subarray(12).toString("hex"),
        words:Array.from({length:(stride-12)/4},(_,j)=>raw.readUInt32LE(12+j*4)),
        halfwords:Array.from({length:(stride-12)/2},(_,j)=>raw.readUInt16LE(12+j*2))});
    }
    const matched=probe.expected.every((expected,i)=>result.records[i]&&
      expected.every((v,j)=>v===null||v===result.records[i].operands[j]));
    result.status=matched?"reference-dialogue-command-sequence-matched":"reference-dialogue-command-sequence-mismatch";
    if(matched)for(const record of result.records.slice(0,probe.expected.length)){
      if(record.operands[0]!==0x32&&record.operands[0]!==0x34)continue;
      result.messages.push({offset:record.offset,opcode:record.operands[0],tailHex:record.tailHex,
        words:record.words.map((v,i)=>({wordIndex:i,...inspectActorMessagePointer(rom,v)})),
        halfwords:record.halfwords,localized:stride===24?readEuropeanMessageBlock(rom,record.offset):null,active:false});
    }
    return result;
  });
}
// B24P owner-ROM evidence: code is eight records; localized text is pooled.
// Match the entire observed code fingerprint, including all three pointer words.
// Text decoding remains independent of structural evidence.
export function recoverNativeDismissalSpan(rom,row,ceiling,stride){
  if(stride!==24||rom.toString("ascii",0xac,0xb0)!=="B24P"||!Number.isInteger(ceiling))return null;
  const layout={
    59:{name:"DISMISSAL_SALLY_MEMBER_FUNC",start:2618504,header:[0x0827f8bc,0x003e001d,0x0078005b]},
    61:{name:"DISMISSAL_SALLY_MEMBER3_FUNC",start:2620080,header:[0x0827fb70,0x0040001e,0x007c005e]}
  }[row?.id];
  if(!layout||row.name!==layout.name||row.scriptOffset!==layout.start)return null;
  const scriptOffset=layout.start,end=scriptOffset+8*stride;
  if(end>ceiling||end>rom.length)return null;
  const decoded=readBoundedStationCommands(rom,{scriptOffset,refOffset:end},stride,{terminalOpcodes:[0xee]});
  if(decoded.status!=="bounded"||decoded.commands.length!==8)return null;
  const zero=[0,0,0];
  const expected=[
    [0xf2,0,3,0,0,layout.header],
    [0x3b,9,0,0,0,zero],[0xcc,0,0,0,0,zero],
    [0x32,0,-1,0,0,[0x0827f760,0x006d003f,0x010f00c4]],
    [0x32,0,-1,0,0,[0x0827f548,0x00c4005c,0x01a20140]],
    [0x30,0,0,0,0,zero],[0xf4,0,0,0,0,zero],[0xee,0,0,0,0,zero]
  ];
  const commands=decoded.commands.map(c=>({...c,pointerWords:Array.from({length:3},(_,i)=>rom.readUInt32LE(c.offset+12+i*4))}));
  if(!commands.every((c,i)=>{
    const [op,b,h,a1,a2,words]=expected[i];
    return c.op===op&&c.argByte===b&&c.argShort===h&&c.arg1===a1&&c.arg2===a2&&
      words.every((v,j)=>v===c.pointerWords[j]);
  }))return null;
  // All five language pointers must address ROM bytes, even when text is
  // shared before this function or outside its immediate code boundary.
  for(const c of [commands[0],commands[3],commands[4]]){
    const base=c.pointerWords[0]-BASE;
    const offsets=[0,...Array.from({length:4},(_,i)=>rom.readUInt16LE(c.offset+16+i*2))];
    if(base<0||offsets.some((v,i)=>base+v>=rom.length||i>0&&v<=offsets[i-1]))return null;
  }
  return {status:"structural-span-candidate",commands,
    boundary:{offset:end,kinds:["native-dismissal-exact-fingerprint"]},recovery:"native-dismissal-reference-layout",
    localizedMessageStatus:commands.slice(3,5).map(c=>({offset:c.offset,status:readEuropeanMessageBlock(rom,c.offset).status})),
    active:false};
}
export function buildGroundFunctionEvidence(rom,stride,actorInteractions,table=locateGroundFunctionTable(rom,stride)){
  const byId=new Map(table.rows.map(r=>[r.id,r]));
  const callSites=actorInteractions.functions.map(f=>{
    const row=byId.get(f.functionIdRaw);
    return {...f,resolution:row?.scriptOffset!=null?"verified-native-function-reference":row?"native-null-function":"unresolved-function",
      target:row??null,active:false};
  });
  const defaults=["INCOMPLETE_TALK","LIVES_MOVE_NORMAL","LIVES_REPLY_NORMAL"];
  const starts=[...new Set(table.rows.flatMap(r=>[r.scriptOffset,r.nameOffset,r.refOffset]).filter(n=>Number.isInteger(n)))].sort((a,b)=>a-b);
  const targets=new Map();
  for(const row of table.rows){
    if(row.scriptOffset===null)continue;
    if(!targets.has(row.scriptOffset))targets.set(row.scriptOffset,[]);
    targets.get(row.scriptOffset).push(row.id);
  }
  let variableTable=null;
  const getoutReferenceProbes=[],eventDivideReferenceProbes=[];
  const scripts=[...targets].map(([scriptOffset,ids])=>{
    const ceiling=starts.find(n=>n>scriptOffset);
    let spanCandidate=inspectActorScriptSpan(rom,scriptOffset,ceiling===undefined?null:{offset:ceiling,kinds:["native-function-record-or-target"]},stride);
    if(spanCandidate.status!=="structural-span-candidate")for(const id of ids){
      const row=byId.get(id);
      if(!row.name.startsWith("GETOUT_")&&row.name!=="EVENT_DIVIDE")continue;
      variableTable??=locateGroundStoryVariables(rom);
      const probe=probeGetoutReferenceSpan(rom,row,ceiling,stride,variableTable,table);
      if(!probe)continue;
      const {commands,...diagnostic}=probe;
      (row.name==="EVENT_DIVIDE"?eventDivideReferenceProbes:getoutReferenceProbes).push({id,scriptOffset,previousStatus:spanCandidate.status,...diagnostic});
      if(probe.status==="structural-span-candidate"){spanCandidate=probe;break;}
    }
    // Two B24P chapter exceptions observed in the owner-ROM probe.
    // Keep them static and require native identity, exact layout and terminal shape.
    if(stride===24&&spanCandidate.status!=="structural-span-candidate"&&Number.isInteger(ceiling)){
      const name=byId.get(ids[0])?.name;
      let end=null,terminal=null,expected=null;
      if(name==="EVENT_S01E01A_L001"&&ceiling-scriptOffset===264){
        end=ceiling;terminal=0xec;expected=[0xae,0xa9,0xef,0xa9,0xa9,0xab,0xa6,0xa6,0xa6,0xa6,0xec];
      }else if(name==="EVENT_S08E01A_L008"&&ceiling-scriptOffset===1180&&rom[scriptOffset]===0xf2){
        const base=rom.readUInt32LE(scriptOffset+12)-BASE;
        const offsets=[0,...Array.from({length:4},(_,i)=>rom.readUInt16LE(scriptOffset+16+i*2))];
        if(base===scriptOffset+45*stride&&offsets.every((v,i)=>i===0||v>offsets[i-1])&&
          offsets.every((v,i)=>{const start=base+v,stop=rom.indexOf(0,start);return start<ceiling&&stop>start&&stop<ceiling&&
            (i===4||stop===base+offsets[i+1]-1);})) {
          end=base;terminal=0xe9;expected=[0xf2,0xc0,0xcc,0xa6,0xa6,0xa6,0xa6,0xe8,0xa6,0xa9,0xe8,0xe9,0xf4,0xc3,0xcc,0xcc,0xf4,0x3b,0xcc,0xf4,0x1e,0x3b,0xcc,0x1e,0xe7,0xf4,0x3b,0xcc,0xf4,0x1e,0xe7,0xf4,0x3b,0xcc,0xcc,0x3b,0xcc,0x1e,0xe7,0xf4,0xe8,0xa6,0xa9,0xe8,0xe9];
        }
      }
      if(end!==null){
        const decoded=readBoundedStationCommands(rom,{scriptOffset,refOffset:end},stride,{terminalOpcodes:[terminal]});
        if(decoded.status==="bounded"&&decoded.commands.length===expected.length&&decoded.commands.every((c,i)=>c.op===expected[i]&&(c.trailingZero||i===0&&c.op===0xf2))){
          spanCandidate={status:"structural-span-candidate",commands:decoded.commands.map(c=>({...c,pointerWords:Array.from({length:3},(_,i)=>rom.readUInt32LE(c.offset+12+i*4))})),
            boundary:{offset:end,kinds:["native-chapter-probe-boundary"]},recovery:"native-chapter-probe-layout"};
        }
      }
    }
    if(spanCandidate.status!=="structural-span-candidate"){
      const recovered=recoverNativeDismissalSpan(rom,byId.get(ids[0]),ceiling,stride);
      if(recovered)spanCandidate=recovered;
    }
    // Owner B24P auxiliary routines: the native text pointer establishes
    // the code boundary independently of the first return instruction.
    if(stride===24&&spanCandidate.status!=="structural-span-candidate"&&Number.isInteger(ceiling)){
      const counts=new Map([[104,13],[105,59],[106,41],[110,38]]);
      const row=byId.get(ids[0]),count=counts.get(row?.id);
      if(count&&row.name.startsWith("EVENT_DIVIDE_")&&rom.toString("ascii",0xac,0xb0)==="B24P"){
        const end=scriptOffset+count*stride;
        const pointers=[];
        for(let at=scriptOffset;at+stride<=Math.min(end,ceiling);at+=stride){
          const ptr=rom.readUInt32LE(at+12)-BASE;
          if(ptr>=end&&ptr<ceiling)pointers.push(ptr);
        }
        if(end<ceiling&&pointers.length&&Math.min(...pointers)===end){
          const decoded=readBoundedStationCommands(rom,{scriptOffset,refOffset:end},stride,{terminalOpcodes:[0xee]});
          if(decoded.status==="bounded"&&decoded.commands.every(c=>c.trailingZero||
            c.op===0xf2||[0x34,0xd0,0xd1].includes(c.op))){
            spanCandidate={status:"structural-span-candidate",commands:decoded.commands.map(c=>({...c,
              pointerWords:Array.from({length:3},(_,i)=>rom.readUInt32LE(c.offset+12+i*4))})),
              boundary:{offset:end,kinds:["native-auxiliary-text-pointer"]},recovery:"native-auxiliary-text-boundary"};
          }
        }
      }
    }
    return {scriptOffset,functionIds:ids,status:"unverified-script-bound",spanCandidate,uses:ids.map(id=>({functionId:id,name:byId.get(id).name}))};
  });
  // Static chapter inventory: reuse structural spans and preserve internal branches.
  const chapterFunctions=table.rows.filter(r=>/^EVENT_(?:M\d{2}|S\d{2}|R\d{2})/.test(r.name));
  const scriptByOffset=new Map(scripts.map(s=>[s.scriptOffset,s.spanCandidate]));
  const chapters=chapterFunctions.map(row=>{
    const span=scriptByOffset.get(row.scriptOffset);
    const commands=span?.status==="structural-span-candidate"?span.commands:[];
    const calls=commands.filter(c=>[0xe8,0xe9].includes(c.op)&&c.argByte===0&&c.arg1===0&&c.arg2===0&&c.trailingZero).map(c=>({
      offset:c.offset,opcode:c.op,kind:c.op===0xe8?"call":"transfer",targetId:c.argShort,
      target:byId.get(c.argShort)?.name??null,continuationOffset:c.op===0xe8?c.offset+stride:null,active:false
    }));
    return {id:row.id,name:row.name,scriptOffset:row.scriptOffset,status:span?.status??"missing-span",
      commandCount:commands.length,calls,active:false};
  });
  const chapterEvidence={status:"static-chapter-evidence",active:false,functions:chapters,
    summary:{functions:chapters.length,structuralCandidates:chapters.filter(c=>c.status==="structural-span-candidate").length,
      commands:chapters.reduce((n,c)=>n+c.commandCount,0),calls:chapters.reduce((n,c)=>n+c.calls.length,0),
      unresolvedCalls:chapters.reduce((n,c)=>n+c.calls.filter(x=>x.target===null).length,0)},
    note:"Structural evidence only; calls are not executed or proven reachable."};
  const interactions=buildGroundActorInteractionEvidence(rom,{stride,scripts});
  const dialogueProbes=probeGroundFunctionDialogue(rom,stride,table);
  const resolved=callSites.filter(f=>f.resolution==="verified-native-function-reference");
  const unresolvedIds=[...new Set(callSites.filter(f=>f.resolution==="unresolved-function").map(f=>f.functionIdRaw))].sort((a,b)=>a-b);
  const sharedCallSites=interactions.functions.map(f=>{
    const target=byId.get(f.functionIdRaw)??null;
    return {...f,target,resolution:target?.scriptOffset!=null?"verified-native-function-reference":target?"native-null-function":"unresolved-function",active:false};
  });
  return {status:table.status,table,callSites,defaultFunctions:table.rows.filter(r=>defaults.includes(r.name)),scripts,interactions,dialogueProbes,unresolvedIds,sharedCallSites,getoutReferenceProbes,eventDivideReferenceProbes,chapterEvidence,
    summary:{actorNativeFunctionRows:table.rows.length,
      actorEventDivideReferenceRecovered:eventDivideReferenceProbes.filter(p=>p.status==="structural-span-candidate").length,
      actorGetoutReferenceProbes:getoutReferenceProbes.length,
      actorGetoutReferenceRecovered:getoutReferenceProbes.filter(p=>p.status==="structural-span-candidate").length,actorResolvedFunctionCallSites:resolved.length,
      actorResolvedDistinctFunctionIds:new Set(resolved.map(f=>f.functionIdRaw)).size,
      actorUnresolvedFunctionCallSites:callSites.filter(f=>f.resolution==="unresolved-function").length,
      actorNullFunctionCallSites:callSites.filter(f=>f.resolution==="native-null-function").length,
      actorSharedResolvedFunctionCallSites:sharedCallSites.filter(f=>f.resolution==="verified-native-function-reference").length,
      actorSharedFunctionSpanCandidates:interactions.summary.actorInteractionAnalyzedScripts,
      actorSharedFunctionMessageCommands:interactions.summary.actorMessageCommands,
      actorSharedFunctionTextCandidates:interactions.summary.actorMessageTextPointerCandidates,
      actorSharedLocalizedMessageBlocks:interactions.summary.actorLocalizedMessageBlocks,
      actorSharedSpanishMessageCandidates:interactions.summary.actorSpanishMessageCandidates,
      actorSharedChoiceTextCommands:interactions.summary.actorChoiceTextCommands,
      actorSharedLocalizedChoiceBlocks:interactions.summary.actorLocalizedChoiceBlocks,
      actorSharedTextBoundSpanCandidates:scripts.filter(s=>s.spanCandidate.recovery==="localized-text-boundary").length,
      actorReferenceLocalizedBlocks:dialogueProbes.flatMap(p=>p.messages).filter(m=>m.localized?.status==="validated-five-language-block").length,
      actorReferenceDialogueMatches:dialogueProbes.filter(p=>p.status==="reference-dialogue-command-sequence-matched").length,
      actorReferenceMessageCommands:dialogueProbes.reduce((n,p)=>n+p.messages.length,0),
      actorReferenceMessageTextCandidates:dialogueProbes.flatMap(p=>p.messages).flatMap(m=>m.words).filter(w=>w.status==="western-text-candidate").length},
    note:"Only the uniquely anchored contiguous native name/type/ID prefix is verified; any regional suffix mismatch stops extension. Function spans remain candidates; reference dialogue probes are independent diagnostics; no recursive execution or actor activation. Localized previews are not rendered dialogue."};
}
