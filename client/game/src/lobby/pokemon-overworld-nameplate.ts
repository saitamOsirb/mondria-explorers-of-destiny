/** Compact shared identity tag for Pokémon in Explorers' surface maps.
 * Names are text-only and level is taken from the authenticated roster.
 */
export interface OverworldIdentity {
  readonly name:string;
  readonly level?:number;
  readonly npc?:boolean;
}

export function pokemonOverworldNameplate(doc:Document,identity:OverworldIdentity,self=false):HTMLElement {
  const plate=doc.createElement('span');
  plate.className='md-overworld-nameplate';
  updatePokemonOverworldNameplate(plate,identity,self);
  return plate;
}

export function updatePokemonOverworldNameplate(
  plate:HTMLElement,identity:OverworldIdentity,self=false,
):void {
  const level=Number.isInteger(identity.level)&&
    (identity.level??0)>=1&&(identity.level??0)<=100?identity.level:null;
  plate.dataset.self=String(self);
  plate.dataset.npc=String(identity.npc===true);
  const name=plate.ownerDocument.createElement('span');
  name.className='md-overworld-nameplate__name';
  name.textContent=identity.name;
  name.title=identity.name;
  plate.replaceChildren(name);
  if(level!==null){
    const badge=plate.ownerDocument.createElement('span');
    badge.className='md-overworld-nameplate__level';
    badge.textContent='Nv. '+level;
    plate.append(badge);
  }
}

export const POKEMON_OVERWORLD_NAMEPLATE_CSS=[
  '.md-overworld-nameplate{display:inline-flex;align-items:center;justify-content:center;gap:5px;max-width:190px;min-height:18px;padding:2px 5px;border-radius:5px;background:#142b33e8;border:1px solid #75929b;box-shadow:0 2px 5px #0009;color:#fff5df;font:600 11px/1.2 system-ui,sans-serif;white-space:nowrap;pointer-events:none;box-sizing:border-box}',
  '.md-overworld-nameplate[data-self=true]{border-color:#ebc979;background:#3a3428ef}',
  '.md-overworld-nameplate[data-npc=true]{border-color:#749b7d;color:#d9ebd8;background:#21382be8}',
  '.md-overworld-nameplate__name{overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:125px}',
  '.md-overworld-nameplate__level{flex:none;border-radius:3px;background:#416a53;color:#f9ffe9;padding:2px 4px;font-size:10px;font-weight:800;font-variant-numeric:tabular-nums}',
  '.md-overworld-nameplate[data-self=true] .md-overworld-nameplate__level{background:#8e6328;color:#fff4ca}',
].join('\n');
