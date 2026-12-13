/** Source NPC positions from PMDO .rsground, initially hidden by Lua progression. */
import { PMDO_TOWN_MAIL_FLAGS } from "../../../../shared/pmdo-town-mail-flags.js";
export { PMDO_TOWN_MAIL_FLAGS };
export { validPmdoStoryFlag } from "../../../../shared/pmdo-story-flags.js";
export interface PmdoVisibleNpc {
  readonly id:string;readonly mapId:string;readonly species:number;
  readonly x:number;readonly y:number;
  /** Original PMDO serializationLoc pixel anchor, independent of tile collision. */
  readonly pixelX?:number;readonly pixelY?:number;
}
interface NpcRule extends PmdoVisibleNpc {readonly requires:string}

const RULES:readonly NpcRule[]=[
  {id:'Noctowl',mapId:'base_camp',species:164,x:1,y:31,requires:'base.exposition'},
  {id:'NPC_Entrance',mapId:'base_camp',species:404,x:35,y:7,requires:'base.exposition'},
  {id:'NPC_Coast',mapId:'base_camp',species:278,x:23,y:52,requires:'base.exposition'},
  {id:'Lapras',mapId:'base_camp',species:131,x:33,y:61,requires:'base.ferry'},
  {id:'NPC_Unlucky',mapId:'base_camp',species:52,x:49,y:40,requires:'quest.unlucky'},
  {id:'NPC_Steel_1',mapId:'base_camp',species:208,x:26,y:15,requires:'quest.steel'},
  {id:'NPC_Steel_2',mapId:'base_camp',species:212,x:29,y:13,requires:'quest.steel.partner'},
  {id:'NPC_Catch_1',mapId:'base_camp',species:19,x:24,y:46,requires:'quest.catch'},
  {id:'NPC_Catch_2',mapId:'base_camp',species:263,x:37,y:46,requires:'quest.catch'},
  {id:'Noctowl',mapId:'guild_hut',species:164,x:23,y:35,requires:'hut.noctowl'},
  {id:'Family_Sister',mapId:'guild_hut',species:152,x:21,y:24,requires:'hut.sister'},
  {id:'Family_Mother',mapId:'guild_hut',species:277,x:24,y:24,requires:'hut.mother'},
  {id:'Family_Father',mapId:'guild_hut',species:184,x:27,y:23,requires:'hut.father'},
  {id:'Family_Brother',mapId:'guild_hut',species:194,x:18,y:23,requires:'hut.brother'},
  {id:'Family_Pet',mapId:'guild_hut',species:612,x:30,y:22,requires:'hut.pet'},
  {id:'Family_Grandma',mapId:'guild_hut',species:703,x:27,y:27,requires:'hut.grandma'},
];

/** Originally enabled NPCs from Data/Ground/base_camp_2.rsground and
 * post_office.rsground. Source-disabled citizens remain story-gated.
 * Coordinates are original 8px collision cells; all nine are walkable.
 */
const SOURCE_ENABLED_NPCS:readonly PmdoVisibleNpc[]=[
  {id:'Shop_Owner',mapId:'base_camp_2',species:352,x:30,y:62},
  {id:'Tutor_Owner',mapId:'base_camp_2',species:257,x:44,y:64},
  {id:'Swap_Owner',mapId:'base_camp_2',species:302,x:58,y:64},
  {id:'Appraisal_Owner',mapId:'base_camp_2',species:100,x:72,y:62},
  {id:'Music_Owner',mapId:'base_camp_2',species:402,x:30,y:16},
  {id:'Juice_Owner',mapId:'base_camp_2',species:213,x:72,y:15},
  {id:'NPC_Interactive',mapId:'base_camp_2',species:59,x:55,y:41},
  {id:'Connect_Owner',mapId:'post_office',species:279,x:21,y:19},
  {id:'Rescue_Owner',mapId:'post_office',species:279,x:28,y:19},
];

/** Verified Data/Ground/*.rsground MapChar serializationLoc coordinates.
 * Do not derive sprite anchors from the centre of the collision cell. */
const PIXEL_ANCHORS:Readonly<Record<string,Readonly<Record<string,readonly [number,number]>>>>={
  base_camp:{Noctowl:[8,252],NPC_Entrance:[280,56],NPC_Coast:[184,416],
    Lapras:[264,488],NPC_Unlucky:[392,320],NPC_Steel_1:[208,120],
    NPC_Steel_2:[232,104],NPC_Catch_1:[192,368],NPC_Catch_2:[296,368]},
  guild_hut:{Noctowl:[184,284],Family_Sister:[168,192],Family_Mother:[192,192],
    Family_Father:[216,184],Family_Brother:[144,184],Family_Pet:[240,176],
    Family_Grandma:[216,216]},
  post_office:{Connect_Owner:[168,158],Rescue_Owner:[224,158]},
};

function withSourceAnchor(npc:PmdoVisibleNpc):PmdoVisibleNpc {
  const pixels=PIXEL_ANCHORS[npc.mapId]?.[npc.id];
  if(!pixels)return npc; // Base Town is pending full source collider/entity extraction.
  return {...npc,pixelX:pixels[0],pixelY:pixels[1]};
}

/** An external, persisted story adapter must supply these flags; default is no NPCs. */
export function visiblePmdoNpcs(mapId:string,flags:ReadonlySet<string>):readonly PmdoVisibleNpc[] {
  return [
    ...SOURCE_ENABLED_NPCS.filter(npc=>npc.mapId===mapId),
    ...RULES.filter(npc=>npc.mapId===mapId&&flags.has(npc.requires))
      .map(({id,mapId,species,x,y})=>({id,mapId,species,x,y})),
  ].map(withSourceAnchor);
}
