-- Server-authoritative, mode-only Pokémon progression.
-- No foreign keys to mutable party slots or PC ordinals.
CREATE TABLE IF NOT EXISTS dungeon_pokemon_progress (
  pokemon_individual_id UUID PRIMARY KEY,
  owner_player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  dungeon_level INTEGER NOT NULL DEFAULT 0 CHECK (dungeon_level BETWEEN 0 AND 100),
  dungeon_experience INTEGER NOT NULL DEFAULT 0 CHECK (dungeon_experience >= 0),
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS dungeon_pokemon_progress_owner_idx
  ON dungeon_pokemon_progress(owner_player_id);

-- A run belongs to exactly one authenticated trainer and one owned Pokémon.
CREATE TABLE IF NOT EXISTS dungeon_runs (
  run_id UUID PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  pokemon_individual_id UUID NOT NULL
    REFERENCES dungeon_pokemon_progress(pokemon_individual_id) ON DELETE CASCADE,
  run_json JSONB NOT NULL CHECK (jsonb_typeof(run_json) = 'object'),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  status VARCHAR(12) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'cleared', 'fainted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS dungeon_runs_one_active_per_trainer_idx
  ON dungeon_runs(player_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS dungeon_runs_pokemon_idx
  ON dungeon_runs(pokemon_individual_id);

-- All reads/writes must separately verify live ownership in party + PC.
-- A cross-trainer trade with stale dungeon progress remains gated.

-- Ownership query is by UUID across all trainers; owner-first indexes from
-- migration 028 are not suitable for this global uniqueness check.
CREATE INDEX IF NOT EXISTS player_party_individual_lookup_idx
  ON player_party(individual_id);
CREATE INDEX IF NOT EXISTS captured_pokemon_individual_lookup_idx
  ON captured_pokemon(individual_id);
