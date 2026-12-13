/**
 * Original ordinary spawn tables for the first two dungeons and Sky Tower.
 * pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
 * data/dungeon/{TinyWoods,ThunderwaveCave,SkyTower}/pokemon_found.json
 * SkyTower/floor_id.json and include/constants/monster.h.
 * The renderer uses National Dex IDs, not the original internal PMD IDs.
 * Zero-probability special spawns are excluded.
 */
export interface RedSpawn {readonly dexId:number;readonly pmdId:number;readonly level:number;readonly weight:number}
const spawn=(dexId:number,pmdId:number,level:number,weight:number):RedSpawn=>({dexId,pmdId,level,weight});
const tinyEarly=[spawn(16,16,1,3333),spawn(191,191,1,3334),spawn(265,290,1,3333)];
const tinyLate=[spawn(16,16,1,2857),spawn(102,102,1,1429),spawn(191,191,1,2857),spawn(265,290,1,2857)];
const caveEarly=[spawn(19,19,3,5000),spawn(29,29,4,2500),spawn(261,286,3,2500)];
const caveMid=[spawn(19,19,3,4167),spawn(29,29,4,2083),spawn(100,100,3,1667),spawn(261,286,3,2083)];
const caveLate=[spawn(100,100,3,3846),spawn(239,264,4,3077),spawn(311,336,3,1539),spawn(312,337,3,1538)];
// Sky Tower: source Pokemon table IDs 97..109; floor_id.json maps all 25 floors.
// Exclude zero-probability special spawns, preserve source ordering and weights.
const skyTower:readonly (readonly [lastFloor:number,spawns:readonly RedSpawn[]])[]=[
 [5,[spawn(205,230,23,2581),spawn(284,309,27,1290),spawn(292,317,5,968),spawn(337,362,24,2580),spawn(353,381,28,2581)]],
 [6,[spawn(205,230,23,2857),spawn(284,309,27,1429),spawn(337,362,24,2857),spawn(353,381,28,2857)]],
 [8,[spawn(284,309,27,2000),spawn(337,362,24,4000),spawn(355,383,27,4000)]],
 [9,[spawn(109,109,24,3333),spawn(337,362,24,3334),spawn(355,383,27,3333)]],
 [11,[spawn(109,109,24,2581),spawn(166,166,24,2258),spawn(337,362,24,2580),spawn(355,383,27,2581)]],
 [14,[spawn(109,109,24,2051),spawn(166,166,24,1795),spawn(334,359,24,2051),spawn(338,363,24,2052),spawn(355,383,27,2051)]],
 [16,[spawn(109,109,24,2051),spawn(166,166,24,1795),spawn(212,237,24,2051),spawn(334,359,24,2052),spawn(338,363,24,2051)]],
 [17,[spawn(166,166,24,1795),spawn(212,237,24,2051),spawn(334,359,24,2051),spawn(338,363,24,2052),spawn(356,384,24,2051)]],
 [19,[spawn(212,237,24,2500),spawn(334,359,24,2500),spawn(338,363,24,2500),spawn(356,384,24,2500)]],
 [20,[spawn(49,49,18,2500),spawn(212,237,24,2500),spawn(338,363,24,2500),spawn(356,384,24,2500)]],
 [21,[spawn(49,49,18,2222),spawn(142,142,25,2222),spawn(212,237,24,2223),spawn(330,355,27,1111),spawn(356,384,24,2222)]],
 [23,[spawn(49,49,18,2500),spawn(142,142,25,2500),spawn(330,355,27,1250),spawn(356,384,24,2500),spawn(357,385,27,1250)]],
 [25,[spawn(49,49,18,3333),spawn(142,142,25,3334),spawn(330,355,27,1666),spawn(357,385,27,1667)]],
];
export function redOriginalSpawns(stage:string,floor:number):readonly RedSpawn[]{
 if(!Number.isInteger(floor)||floor<1)return [];
 if(stage==="tiny-woods")return floor<=2?tinyEarly:floor===3?tinyLate:[];
 if(stage==="sky-tower")return skyTower.find(([last])=>floor<=last)?.[1]??[];
 if(stage==="thunderwave-cave")return floor<=2?caveEarly:floor===3?caveMid:floor<=5?caveLate:[];
 return [];
}
