// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8
// include/constants/script_cmd.h SpecialTextKind, src/ground_script.c ASK handlers.
// Static menu groups and SPECIAL_TEXT calls only; never run branch logic.
const SPECIAL_TEXT_NAMES=["SPECIAL_TEXT_UNK_0","SPECIAL_TEXT_UNK_1","SPECIAL_TEXT_WAITING","SPECIAL_TEXT_UNK_3","SPECIAL_TEXT_PLAYER_NAME_INPUT","SPECIAL_TEXT_TEAM_NAME_INPUT","SPECIAL_TEXT_PASSWORD_INPUT","SPECIAL_TEXT_FRIEND_MENU","SPECIAL_TEXT_MENU","SPECIAL_TEXT_YES_NO_WITH_LARGE_BOX","SPECIAL_TEXT_LARGE_TEXT_BOX","SPECIAL_TEXT_BUY_FRIEND_AREAS","SPECIAL_TEXT_DUNGEON_LIST","SPECIAL_TEXT_DOJO_LIST","SPECIAL_TEXT_SAVE_1","SPECIAL_TEXT_SAVE_2","SPECIAL_TEXT_STORAGE_WITH_DIALOG","SPECIAL_TEXT_STORAGE","SPECIAL_TEXT_UNK_12","SPECIAL_TEXT_BANK","SPECIAL_TEXT_UNK_14","SPECIAL_TEXT_UNK_15","SPECIAL_TEXT_FRIEND_AREA_SELECT","SPECIAL_TEXT_GREEN_KECLEON_SHOP","SPECIAL_TEXT_PURPLE_KECLEON_SHOP","SPECIAL_TEXT_LINK_SHOP","SPECIAL_TEXT_LUMINOUS_CAVE","SPECIAL_TEXT_FRIEND_SHOP","SPECIAL_TEXT_FRIEND_RESCUE","SPECIAL_TEXT_UNK_1D","SPECIAL_TEXT_THANK_YOU_MAIL","SPECIAL_TEXT_PPO_HELP_COUNTER","SPECIAL_TEXT_BULLETIN_BOARD_JOBS","SPECIAL_TEXT_BULLETIN_BOARD","SPECIAL_TEXT_UNK_22","SPECIAL_TEXT_UNK_23","SPECIAL_TEXT_DOJO_ENTER","SPECIAL_TEXT_DOJO_SUCCESS","SPECIAL_TEXT_DOJO_FAILURE","SPECIAL_TEXT_DOJO_ALL_CLEARED","SPECIAL_TEXT_PERSONALITY_QUIZ","SPECIAL_TEXT_UNK_29","SPECIAL_TEXT_SCRIPTING_MENU","SPECIAL_TEXT_ITEM_REWARD","SPECIAL_TEXT_UNK_2C","SPECIAL_TEXT_TOOL_BOX","SPECIAL_TEXT_CREDITS_NAME"];
export function inspectGroundInteractionCommands(commands,stride){
  const labels=new Map(),menus=[],services=[],attached=new Set();
  for(const c of commands)if(c.op===0xf4){
    if(!labels.has(c.argShort))labels.set(c.argShort,[]);
    labels.get(c.argShort).push(c.offset);
  }
  const labelCandidate=id=>{
    const matches=labels.get(id)??[];
    return {labelRaw:id,status:matches.length===1?"unique-local-label-candidate":
      matches.length?"ambiguous-local-label":"no-local-label",offset:matches.length===1?matches[0]:null};
  };
  for(let i=0;i<commands.length;i++){
    const c=commands[i];
    if(c.op===0x3c){
      const name=SPECIAL_TEXT_NAMES[c.argByte]??null;
      services.push({commandOffset:c.offset,serviceId:c.argByte,name,
        status:!name?"unknown-service-id":name.includes("_UNK_")?"named-unknown-service":"reference-service-kind",
        argShort:c.argShort,arg1:c.arg1,arg2:c.arg2,active:false});
    }
    if(c.op<0xd2||c.op>0xd8)continue;
    let j=i+1;
    const alternatives=[],options=[];
    const consecutive=()=>j<commands.length&&commands[j].offset===commands[j-1].offset+stride;
    if(c.op>=0xd6){
      for(const opcode of [0xd0,0xd1])while(consecutive()&&commands[j].op===opcode){
        const a=commands[j++];alternatives.push({commandOffset:a.offset,opcode,selectorRaw:a.argShort});
      }
    }
    while(consecutive()&&commands[j].op===0xd9){
      const q=commands[j++];
      options.push({commandOffset:q.offset,menuAction:options.length+1,
        labelCandidate:labelCandidate(q.argShort)});
      attached.add(q.offset);
    }
    menus.push({commandOffset:c.offset,opcode:c.op,
      kind:c.op===0xd2?"debug-ask":c.op>=0xd6?"variable-ask":"text-ask",
      flagRaw:c.argByte,defaultRaw:c.argShort,speakerIdRaw:c.arg1,
      variableIdRaw:c.op>=0xd6?c.arg2:null,alternatives,options,
      continuationOffset:consecutive()?commands[j].offset:null,
      status:options.length?"contiguous-choice-list-candidate":"no-contiguous-options",
      reachability:"not-evaluated",active:false});
  }
  return {menus,services,orphanChoiceOffsets:commands.filter(c=>c.op===0xd9&&!attached.has(c.offset)).map(c=>c.offset)};
}
