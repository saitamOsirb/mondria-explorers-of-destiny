export enum PokemonTypeId {
  Normal = 0,
  Fire = 1,
  Water = 2,
  Electric = 3,
  Grass = 4,
  Ice = 5,
  Fighting = 6,
  Poison = 7,
  Ground = 8,
  Flying = 9,
  Psychic = 10,
  Bug = 11,
  Rock = 12,
  Ghost = 13,
  Dragon = 14,
  Dark = 15,
  Steel = 16,
  Typeless = 17,
  Fairy = 18,
}

const TYPE_EFFECTIVENESS: readonly (readonly number[])[] = [
  [1,1,1,1,1,1,1,1,1,1,1,1,0.5,0,1,1,0.5,1,1],
  [1,0.5,0.5,1,2,2,1,1,1,1,1,2,0.5,1,0.5,1,2,1,0.5],
  [1,2,0.5,1,0.5,1,1,1,2,1,1,1,2,1,0.5,1,1,1,1],
  [1,1,2,0.5,0.5,1,1,1,0,2,1,1,1,1,0.5,1,1,1,1],
  [1,0.5,2,1,0.5,1,1,0.5,2,0.5,1,0.5,2,1,0.5,1,0.5,1,1],
  [1,0.5,0.5,1,2,0.5,1,1,2,2,1,1,1,1,2,1,0.5,1,1],
  [2,1,1,1,1,2,1,0.5,1,0.5,0.5,0.5,2,0,1,2,2,1,0.5],
  [1,1,1,1,2,1,1,0.5,0.5,1,1,1,0.5,0.5,1,1,0,1,2],
  [1,2,1,2,0.5,1,1,2,1,0,1,0.5,2,1,1,1,2,1,1],
  [1,1,1,0.5,2,1,2,1,1,1,1,2,0.5,1,1,1,0.5,1,1],
  [1,1,1,1,1,1,2,2,1,1,0.5,1,1,1,1,0,0.5,1,1],
  [1,0.5,1,1,2,1,0.5,0.5,1,0.5,2,1,1,0.5,1,2,0.5,1,0.5],
  [1,2,1,1,1,2,0.5,1,0.5,2,1,2,1,1,1,1,0.5,1,1],
  [0,1,1,1,1,1,1,1,1,1,2,1,1,2,1,0.5,0.5,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,0.5,1,1],
  [1,1,1,1,1,1,0.5,1,1,1,2,1,1,2,1,0.5,0.5,1,0.5],
  [1,0.5,0.5,0.5,1,2,1,1,1,1,1,1,2,1,1,1,0.5,1,2],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0.5,1,1,1,1,2,0.5,1,1,1,1,1,1,2,2,0.5,1,1],
];

const LEGACY_TYPE_SPECIAL: readonly boolean[] = [
  false,true,true,true,true,true,false,false,false,false,true,false,false,false,true,true,false,false,false,
];

export function getTypeMultiplier(
  attacking: PokemonTypeId,
  defending: PokemonTypeId,
): number {
  const row = TYPE_EFFECTIVENESS[attacking];
  if (row === undefined) throw new RangeError(`Unknown attacking type: ${attacking}`);
  const value = row[defending];
  if (value === undefined) throw new RangeError(`Unknown defending type: ${defending}`);
  return value;
}

export function getCombinedTypeEffectiveness(
  attacking: PokemonTypeId,
  defending: readonly PokemonTypeId[],
): number {
  let multiplier = 1;
  for (const type of defending) multiplier *= getTypeMultiplier(attacking, type);
  return multiplier;
}

export function isLegacyTypeSpecial(type: PokemonTypeId): boolean {
  return LEGACY_TYPE_SPECIAL[type] ?? false;
}
