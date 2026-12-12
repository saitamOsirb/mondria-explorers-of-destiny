/** Pinned source: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
 * data/dungeon/main_data.inc includes the stage records in order;
 * each floor_id.json MainData is a GLOBAL index, not local to the stage.
 * FloorProperties (include/structs/str_dungeon.h) is 28 bytes:
 * tileset +2, weather +4, fixedRoomNumber +18, visibilityRange +22.
 * These are source metadata, NOT the current generated floor's weather,
 * secondary terrain, or geometry. All 187 campaign floors are covered.
 */
import {floorCell} from "./layout.js";
import type {DungeonFloor,DungeonPoint} from "./types.js";
import type {RedChargeTerrain} from "./red-charge-rules.js";
type Span=readonly [lastFloor:number,tileset:number,weather:number,visibility:number,fixedRoom:number];
const spans:Readonly<Record<string,readonly Span[]>>={
 "tiny-woods":[[3,14,0,0,0]],
 "thunderwave-cave":[[5,50,0,0,0]],
 "mt-steel":[[5,39,0,0,0],[8,40,0,0,0],[9,64,0,0,1]],
 "sinister-woods":[[4,41,0,0,0],[7,41,0,2,0],[10,41,0,0,0],[12,41,0,2,0],[13,65,0,0,2]],
 "silent-chasm":[[9,2,0,0,0]],
 "mt-thunder":[[10,42,0,0,0]],
 "mt-thunder-peak":[[2,43,0,0,0],[3,66,0,0,3]],
 "great-canyon":[[12,44,0,0,0]],
 "lapis-cave":[[4,45,0,2,0],[8,45,0,0,0],[14,45,0,2,0]],
 "mt-blaze":[[12,46,0,0,0]],
 "mt-blaze-peak":[[2,46,0,0,0],[3,67,0,0,4]],
 "frosty-forest":[[9,36,0,0,0]],
 "frosty-grotto":[[4,36,7,0,0],[5,68,0,0,5]],
 "mt-freeze":[[8,47,0,0,0],[15,47,7,0,0]],
 "mt-freeze-peak":[[4,47,0,0,0],[5,69,0,0,6]],
 "magma-cavern":[[7,46,0,2,0],[17,59,0,2,0],[23,48,0,2,0]],
 "magma-cavern-pit":[[1,48,0,2,0],[2,48,0,0,20],[3,70,0,0,7]],
 "sky-tower":[[6,35,0,0,0],[7,35,4,0,0],[10,35,0,0,0],[11,35,5,0,0],[12,35,3,0,0],[14,35,0,0,0],[15,35,5,0,0],[17,35,0,0,0],[18,35,5,0,0],[20,35,0,0,0],[21,35,3,0,0],[23,35,0,0,0],[24,35,1,0,0],[25,35,0,0,0]],
 "sky-tower-summit":[[1,35,0,0,0],[2,35,1,0,0],[3,35,0,0,0],[4,35,3,0,0],[5,35,0,0,0],[6,35,4,0,0],[8,35,0,0,0],[9,71,0,0,8]],
};
export interface RedOriginalFloorEnvironment{
 readonly tilesetId:number;readonly weatherId:number;readonly visibilityRange:number;readonly fixedRoomNumber:number;
}
/** Deterministically derived from persisted server floor identity.
 * Unknown/synthetic floors deliberately have no original metadata. */
export function redOriginalFloorEnvironment(dungeonId:string,number:number):RedOriginalFloorEnvironment|undefined{
 if(!Number.isSafeInteger(number)||number<1||!Object.prototype.hasOwnProperty.call(spans,dungeonId))return;
 const span=spans[dungeonId]?.find(s=>number<=s[0]);
 if(!span)return;
 return {tilesetId:span[1],weatherId:span[2],visibilityRange:span[3],fixedRoomNumber:span[4]};
}
/** Only cells actually represented by the present Mondria generator are
 * classified. No fabricated water/lava or out-of-bounds Dive eligibility. */
export function redFloorChargeTerrain(floor:DungeonFloor,point:DungeonPoint):RedChargeTerrain|undefined{
 if(!Number.isInteger(point.x)||!Number.isInteger(point.y)||point.x<0||point.y<0||point.x>=floor.width||point.y>=floor.height)return;
 const cell=floorCell(floor,point);
 if(cell==="."||cell===">")return {isGround:true,isNormalTerrain:true};
 if(cell==="#"&&floor.redSecondaryTerrain?.waterTraversal&&floor.redSecondaryTerrain.cells.some(c=>c.kind==="water"&&c.x===point.x&&c.y===point.y))return {isGround:false,isNormalTerrain:false};
 return undefined;
}

/** Source IsTileGround/IsWaterTileset (dungeon_map_access.c). The five
 * special water tilesets are not the same as gDungeonWaterType water.
 * Raw flags 0..3 are the original two terrain bits. */
export function redIsTileGround(tileset:number,terrain:0|1|2|3,isLava:boolean):boolean{
 return [0,49,32,33,54].includes(tileset)?terrain===0:terrain!==2||isLava;
}
/** Terrain-dependent charge pilot: authoritative known campaign floor,
 * actual traversable liquid, no synthetic/fixed rooms or solid walls.
 * Legacy charge terrain classification remains unchanged. */
export function redOriginalChargeTerrain(floor:DungeonFloor,point:DungeonPoint):RedChargeTerrain|undefined{
 const env=redOriginalFloorEnvironment(floor.dungeonId,floor.number);
 if(!env||env.fixedRoomNumber!==0||!Number.isInteger(point.x)||!Number.isInteger(point.y)||point.x<=0||point.y<=0||point.x>=floor.width-1||point.y>=floor.height-1)return;
 const cell=floorCell(floor,point);
 if(cell==="."||cell===">")return {isGround:redIsTileGround(env.tilesetId,1,false),isNormalTerrain:true};
 if(cell!=="#")return;
 const overlay=floor.redSecondaryTerrain;
 const liquid=overlay?.cells.find(c=>c.x===point.x&&c.y===point.y);
 if(!overlay?.waterTraversal||!liquid||(liquid.kind==="lava"&&!overlay.lavaTraversal))return;
 return {isGround:redIsTileGround(env.tilesetId,2,liquid.kind==="lava"),isNormalTerrain:false};
}
