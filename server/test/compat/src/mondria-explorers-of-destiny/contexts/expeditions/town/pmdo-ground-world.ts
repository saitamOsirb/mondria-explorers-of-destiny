import {pmdoMove, pmdoWalkable, verifyPmdoGroundSpawn, type PmdoGroundSpawn,
  type PmdoGroundTerrain, type PmdoStep} from './pmdo-ground-runtime.js';

export interface PmdoGroundPortal {
  readonly id: string;
  readonly at: PmdoGroundSpawn;
  /** Authentic GroundObject touch region in inclusive 8px tile coordinates. */
  readonly touch?: {readonly minX:number;readonly maxX:number;readonly minY:number;readonly maxY:number};
  readonly destination: string;
  readonly arrival: PmdoGroundSpawn;
}
export interface PmdoGroundDefinition {
  readonly terrain: PmdoGroundTerrain;
  readonly spawn: PmdoGroundSpawn;
  readonly portals: readonly PmdoGroundPortal[];
}
export interface PmdoGroundPlayer {
  readonly id: number;
  readonly mapId: string;
  readonly x: number;
  readonly y: number;
}

const within=(p:PmdoGroundSpawn,portal:PmdoGroundPortal,padding=0):boolean=>{
  const t=portal.touch;
  if(!t)return Math.max(Math.abs(p.x-portal.at.x),Math.abs(p.y-portal.at.y))<=padding;
  return p.x>=t.minX-padding&&p.x<=t.maxX+padding&&
    p.y>=t.minY-padding&&p.y<=t.maxY+padding;
};

/** Sessionless world core; socket identity and rate limits remain responsibilities
 * of the authenticated transport adapter. No Lua or untrusted destinations. */
export class PmdoGroundWorld {
  private readonly maps = new Map<string,PmdoGroundDefinition>();
  private readonly players = new Map<number,PmdoGroundPlayer>();

  constructor(definitions: readonly PmdoGroundDefinition[]) {
    for (const map of definitions) {
      verifyPmdoGroundSpawn(map.terrain,map.spawn);
      if (this.maps.has(map.terrain.id)) throw new Error('Duplicate PMDO map');
      this.maps.set(map.terrain.id,map);
    }
    for (const map of definitions) for (const portal of map.portals) {
      const destination=this.maps.get(portal.destination);
      const t=portal.touch;
      if(t&&(!Number.isInteger(t.minX)||!Number.isInteger(t.maxX)||
        !Number.isInteger(t.minY)||!Number.isInteger(t.maxY)||t.minX<0||t.minY<0||
        t.minX>t.maxX||t.minY>t.maxY||t.maxX>=map.terrain.width||
        t.maxY>=map.terrain.height||!within(portal.at,portal)))
        throw new Error('Invalid PMDO source trigger');
      if (!/^[\w-]+$/.test(portal.id) ||
          !pmdoWalkable(map.terrain,portal.at.x,portal.at.y) || !destination ||
          !pmdoWalkable(destination.terrain,portal.arrival.x,portal.arrival.y))
        throw new Error(`Invalid PMDO portal: ${map.terrain.id}/${portal.id}`);
    }
  }

  join(authenticatedPlayerId:number,mapId:string):PmdoGroundPlayer | null {
    if (!Number.isSafeInteger(authenticatedPlayerId) || authenticatedPlayerId<=0) return null;
    // A reconnect keeps the server position. Client-provided spawns are ignored.
    const existing=this.players.get(authenticatedPlayerId);
    if (existing) return {...existing};
    const map=this.maps.get(mapId);
    if (!map) return null;
    const player={id:authenticatedPlayerId,mapId,x:map.spawn.x,y:map.spawn.y};
    this.players.set(authenticatedPlayerId,player);
    return {...player};
  }

  move(authenticatedPlayerId:number,direction:PmdoStep):PmdoGroundPlayer | null {
    const player=this.players.get(authenticatedPlayerId);
    if (!player) return null;
    const map=this.maps.get(player.mapId)!;
    const step=pmdoMove(map.terrain,player,direction);
    const next={...player,x:step.x,y:step.y};
    this.players.set(authenticatedPlayerId,next);
    return {...next};
  }

  interact(authenticatedPlayerId:number,portalId:string):PmdoGroundPlayer | null {
    const player=this.players.get(authenticatedPlayerId);
    if (!player || typeof portalId!=='string') return null;
    const portal=this.maps.get(player.mapId)?.portals.find(item=>item.id===portalId);
    if (!portal || !within(player,portal,1)) return null;
    const next={...player,mapId:portal.destination,x:portal.arrival.x,y:portal.arrival.y};
    this.players.set(authenticatedPlayerId,next);
    return {...next};
  }

  /** Movement activates the walkable portion of the original GroundObject
   * trigger, not an arrival marker. No cascading transitions on arrival. */
  enterOnStep(authenticatedPlayerId:number):PmdoGroundPlayer | null {
    const player=this.players.get(authenticatedPlayerId);
    if(!player)return null;
    const portal=this.maps.get(player.mapId)?.portals.find(item=>
      within(player,item));
    return portal?this.interact(authenticatedPlayerId,portal.id):null;
  }

  occupants(mapId:string):readonly PmdoGroundPlayer[] {
    return [...this.players.values()].filter(player=>player.mapId===mapId).map(player=>({...player}));
  }

  leave(authenticatedPlayerId:number):void {this.players.delete(authenticatedPlayerId);}
}
