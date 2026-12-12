/** Stable party revision used by Chronicles and the remote Arena service. */
export interface ArenaRevisionPokemon {
  readonly species: string;
  readonly pokedexNumber: number;
  readonly level: number;
  readonly exp: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shiny: boolean;
  readonly gender: number;
  readonly originalTrainer: string;
  readonly status?: string;
  readonly sleepTurns?: number;
  readonly toxicTurns?: number;
  readonly moves: readonly ({ readonly name: string; readonly pp: number; readonly maxPp: number } | null)[];
}

export function arenaWorldPartyRevision(party: readonly (ArenaRevisionPokemon | null)[]): string {
  return JSON.stringify(party.map(pokemon => pokemon === null ? null : ({
    species: pokemon.species, pokedexNumber: pokemon.pokedexNumber,
    level: pokemon.level, exp: pokemon.exp, hp: pokemon.hp, maxHp: pokemon.maxHp,
    shiny: pokemon.shiny, gender: pokemon.gender, originalTrainer: pokemon.originalTrainer,
    status: pokemon.status ?? "none",
    sleepTurns: pokemon.sleepTurns ?? 0, toxicTurns: pokemon.toxicTurns ?? 0,
    moves: pokemon.moves.map(move => move === null ? null :
      [move.name, move.pp, move.maxPp]),
  })));
}
