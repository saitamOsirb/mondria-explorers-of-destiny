// pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
// src/rescue_scenario.c sub_80973A8, src/code_80A26CC.c
// sRescueToScriptDungeonIdTable, constants/script_dungeon_id.h.
// This is the reference mapping, not an independently decoded B24P table.
const STORY_RESCUE_TO_SCRIPT=[0,1,2,4,6,7,9,10,11,13,15,17,19,null,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,39];

export function projectRescueJobWrites(variableTable,id,enabled){
  if(!Number.isInteger(id)||id<0||id>=STORY_RESCUE_TO_SCRIPT.length||
    STORY_RESCUE_TO_SCRIPT[id]===null||typeof enabled!=="boolean")return null;
  const rows=variableTable?.rows??[];
  const order=rows.find(r=>r.name==="RESCUE_SCENARIO_ORDER_LIST");
  const jobs=rows.find(r=>r.name==="RESCUE_SCENARIO_JOB_LIST");
  const select=rows.find(r=>r.name==="DUNGEON_SELECT");
  if(jobs?.type!==1||jobs.arrayLength!==64||
    (enabled&&(order?.type!==1||order.arrayLength!==64||select?.type!==5||select.arrayLength!==1)))return null;
  return {
    arrayWrites:[...(enabled?[{variable:order.name,arrayIndex:id,value:0}]:[]),
      {variable:jobs.name,arrayIndex:id,value:Number(enabled)}],
    selection:enabled?{variable:{idRaw:select.id,name:select.name},valueRaw:STORY_RESCUE_TO_SCRIPT[id]}:null
  };
}
