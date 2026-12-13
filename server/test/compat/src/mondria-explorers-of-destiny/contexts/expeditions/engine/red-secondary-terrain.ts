/** Source: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
 * FloorProperties offsets 0 (layout), 12 (secondaryStructuresBudget),
 * 13 (roomFlags), 21 (standaloneLakeDensity); src/dungeon_data.c
 * gDungeonWaterType[76]; dungeon_generation.c GenerateFloor.
 * A tileset's liquid type is not evidence that a cell contains liquid.
 */
import {redOriginalFloorEnvironment} from "./red-floor-environment.js";
import type {DungeonFloor,DungeonPoint} from "./types.js";
type Span=readonly [last:number,layout:number,flags:number,density:number];
// All campaign records have secondaryStructuresBudget=0.
// Spans are inclusive and preserve the original layout, flags and density bytes.
const spans:Readonly<Record<string,readonly Span[]>>={
 "tiny-woods":[[3,1,0,0]],
 "thunderwave-cave":[[5,11,0,10]],
 "mt-steel":[[3,11,0,11],[8,8,0,11],[9,0,0,11]],
 "sinister-woods":[[4,11,0,12],[6,0,0,12],[7,11,0,12],[8,1,1,12],[9,11,1,12],[10,0,1,12],[13,0,0,12]],
 "silent-chasm":[[4,13,0,25],[5,13,1,25],[9,0,1,25]],
 "mt-thunder":[[2,11,0,10],[6,0,0,10],[7,3,0,10],[8,4,0,10],[9,3,0,10],[10,4,0,10]],
 "mt-thunder-peak":[[3,0,1,10]],
 "great-canyon":[[4,11,1,10],[7,0,1,10],[9,13,1,10],[12,0,1,10]],
 "lapis-cave":[[4,1,0,10],[7,1,1,10],[8,1,1,20],[10,1,0,20],[12,1,0,30],[13,1,0,40],[14,1,1,40]],
 "mt-blaze":[[3,11,0,40],[12,11,1,40]],
 "mt-blaze-peak":[[3,0,0,40]],
 "frosty-forest":[[3,11,0,40],[4,11,1,40],[6,0,1,40],[9,11,0,40]],
 "frosty-grotto":[[2,11,1,10],[5,0,0,10]],
 "mt-freeze":[[2,11,1,20],[8,11,1,10],[10,0,1,10],[15,11,1,10]],
 "mt-freeze-peak":[[1,11,1,30],[2,11,1,20],[3,0,1,20],[5,0,1,10]],
 "magma-cavern":[[2,0,0,0],[4,11,0,0],[8,0,1,0],[10,11,1,0],[12,0,1,0],[13,0,0,0],[15,11,0,0],[17,0,0,0],[18,11,0,0],[19,11,1,0],[23,0,1,0]],
 "magma-cavern-pit":[[2,15,0,0],[3,15,0,20]],
 "sky-tower":[[2,11,1,0],[3,0,1,0],[5,11,1,0],[6,0,1,0],[8,11,1,0],[9,0,1,0],[11,11,1,0],[12,0,1,0],[13,11,1,0],[17,0,1,0],[20,7,1,0],[25,0,1,0]],
 "sky-tower-summit":[[1,6,1,0],[3,4,1,0],[4,6,1,0],[6,4,1,0],[7,6,1,0],[9,4,1,0]],
};
export type RedTilesetLiquid="none"|"water"|"lava";
export function redTilesetLiquid(tileset:number):RedTilesetLiquid|undefined{
 if(!Number.isInteger(tileset)||tileset<0||tileset>=76)return;
 if(tileset===9||tileset===35)return "water";
 if(tileset===46||tileset===48||tileset===59||tileset===70)return "lava";
 return "none";
}
export function redOriginalSecondaryEnvironment(dungeonId:string,number:number){
 const floor=redOriginalFloorEnvironment(dungeonId,number);
 if(!floor||!Object.prototype.hasOwnProperty.call(spans,dungeonId))return;
 const span=spans[dungeonId]?.find(s=>number<=s[0]);
 if(!span)return;
 const [,layout,roomFlags,standaloneLakeDensity]=span;
 // GenerateFloor's switch enables the formation pass for default and
 // standard layouts, but not monster houses, cross or beetle.
 const formationsAllowed=floor.fixedRoomNumber===0&&(roomFlags&1)!==0&&![2,5,7,9].includes(layout);
 return {...floor,layout,roomFlags,standaloneLakeDensity,secondaryStructuresBudget:0,
  liquid:redTilesetLiquid(floor.tilesetId)!,formationsAllowed};
}
export type RedSecondaryCell=Readonly<DungeonPoint&{kind:"water"|"lava"}>;
/** Experimental Mondria-only preview, NOT the cartridge RNG/geometry.
 * Replace only interior wall candidates. Never modify a normal tile,
 * stair, room floor or persisted run. Unknown liquid semantics and fixed
 * rooms fail closed. A zero lake density does not disable river candidates.
 * Activation requires separate locomotion, rendering and persistence gates.
 */
export function planRedSecondaryTerrain(floor:DungeonFloor,seed:number):readonly RedSecondaryCell[]{
 if(!Number.isSafeInteger(seed))throw RangeError("invalid-red-terrain-seed");
 const env=redOriginalSecondaryEnvironment(floor.dungeonId,floor.number);
 if(!env?.formationsAllowed||env.liquid==="none")return [];
 const kind=env.liquid;
 const eligible=(x:number,y:number)=>x>0&&y>0&&x<floor.width-1&&y<floor.height-1&&floor.rows[y]?.[x]==="#"&&
  !(x===floor.spawn.x&&y===floor.spawn.y)&&!(x===floor.stairs.x&&y===floor.stairs.y)&&
  !floor.rooms.some(r=>x>=r.x&&y>=r.y&&x<r.x+r.width&&y<r.y+r.height);
 const mix=(x:number,y:number)=>{
  let h=(seed^Math.imul(floor.number,0x9e3779b1)^Math.imul(env.tilesetId,0x85ebca6b)^Math.imul(x+1,0x7feb352d)^Math.imul(y+1,0x846ca68b))>>>0;
  h=Math.imul(h^(h>>>16),0x7feb352d)>>>0;
  return (h^(h>>>15))>>>0;
 };
 const candidates:DungeonPoint[]=[];
 for(let y=1;y<floor.height-1;y++)for(let x=1;x<floor.width-1;x++)if(eligible(x,y)&&
  [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>floor.rows[y+dy!]?.[x+dx!]==="."))candidates.push({x,y});
 candidates.sort((a,b)=>mix(a.x,a.y)-mix(b.x,b.y)||a.y-b.y||a.x-b.x);
 const cells:RedSecondaryCell[]=[];
 const seen=new Set<string>();
 // Bounded connected wall patches: deliberately provisional sizing.
 const count=Math.min(candidates.length,1+Math.floor(env.standaloneLakeDensity/10));
 for(const origin of candidates.slice(0,count)){
  for(const [dx,dy] of [[0,0],[1,0],[0,1],[-1,0],[0,-1]] as const){
   const x=origin.x+dx,y=origin.y+dy,key=x+":"+y;
   if(eligible(x,y)&&!seen.has(key)){seen.add(key);cells.push({x,y,kind});}
  }
 }
 return cells.sort((a,b)=>a.y-b.y||a.x-b.x);
}
