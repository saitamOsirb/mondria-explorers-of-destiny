import type {PmdoGroundPlayer} from './pmdo-ground-world.js';

/** Verified ground-object coordinates from PMDO .rsground, in source pixels. */
export interface PmdoGroundObject {
  readonly id:string;
  readonly mapId:string;
  readonly x:number;readonly y:number;
  readonly width:number;readonly height:number;
  readonly interaction:'sign'|'assembly'|'storage'|'journal'|'novel';
}
export const PMDO_GROUND_OBJECTS:readonly PmdoGroundObject[]=[
  {id:'Sign',mapId:'base_camp',x:312,y:208,width:24,height:24,interaction:'sign'},
  {id:'Assembly',mapId:'base_camp',x:168,y:200,width:24,height:24,interaction:'assembly'},
  {id:'Storage',mapId:'base_camp',x:144,y:216,width:24,height:24,interaction:'storage'},
  {id:'Storage',mapId:'guild_hut',x:280,y:192,width:24,height:24,interaction:'storage'},
  {id:'Journal',mapId:'guild_hut',x:128,y:192,width:16,height:16,interaction:'journal'},
  {id:'Novel',mapId:'guild_hut',x:104,y:183,width:16,height:16,interaction:'novel'},
];

/** Interaction distances use source pixel rectangles and the authoritative 8px grid. */
export function nearestPmdoGroundObject(player:PmdoGroundPlayer,objectId:string):PmdoGroundObject|null {
  if(typeof objectId!=='string'||objectId.length>48)return null;
  const px=player.x*8+4,py=player.y*8+4;
  return PMDO_GROUND_OBJECTS.find(object=>{
    if(object.id!==objectId||object.mapId!==player.mapId)return false;
    const dx=Math.max(object.x-px,0,px-(object.x+object.width));
    const dy=Math.max(object.y-py,0,py-(object.y+object.height));
    return Math.max(dx,dy)<=16;
  })??null;
}

export function groundObjectResponse(object:PmdoGroundObject,flags:ReadonlySet<string>=new Set()):{
  action:'interaction';objectId:string;interaction:PmdoGroundObject['interaction'];
  status:'info'|'unavailable'|'available';lines?:readonly string[]
} {
  // These are original Mondria texts. Reading never grants items, rewards or progression.
  if(object.interaction==='journal')return {action:'interaction',objectId:object.id,
    interaction:object.interaction,status:'info',lines:flags.has('base.exposition')
      ? ['Diario de exploración','Leí el tablón del campamento y conocí a los primeros exploradores.',
          'El camino del gremio y la cabaña están abiertos para seguir investigando.']
      : ['Diario de exploración','Todavía no he comenzado mi historia en el campamento.',
          'Quizás el tablón de Base Camp pueda orientarme.']};
  if(object.interaction==='novel')return {action:'interaction',objectId:object.id,
    interaction:object.interaction,status:'info',lines:[
      'Relatos de exploradores — capítulo primero',
      'Al amanecer, el viajero abrió los ojos frente a un mundo desconocido.',
      'Cada sendero prometía una aventura, pero primero debía encontrar un lugar al que llamar hogar.'
    ]};
  // Gameplay services require server adapters; storage cannot mutate inventory yet.
  return {action:'interaction',objectId:object.id,interaction:object.interaction,
    status:object.interaction==='sign'?'info':object.interaction==='assembly'?'available':'unavailable'};
}
