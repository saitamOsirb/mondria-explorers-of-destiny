-- Shared Mystery Dungeon expeditions: one authoritative instance per rescue team.
-- This is intentionally separate from solo dungeon_runs (one trainer per run).
CREATE TABLE IF NOT EXISTS dungeon_coop_instances (
  instance_id UUID PRIMARY KEY,
  stage_id VARCHAR(80) NOT NULL,
  snapshot_json JSONB NOT NULL CHECK (jsonb_typeof(snapshot_json) = 'object'),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  status VARCHAR(12) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','cleared','fainted','abandoned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dungeon_coop_members (
  instance_id UUID NOT NULL REFERENCES dungeon_coop_instances(instance_id) ON DELETE CASCADE,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  pokemon_individual_id UUID NOT NULL
    REFERENCES dungeon_pokemon_progress(pokemon_individual_id) ON DELETE RESTRICT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (instance_id, player_id),
  UNIQUE (instance_id, pokemon_individual_id)
);
-- A player or Pokémon cannot be active in more than one rescue instance.
CREATE UNIQUE INDEX IF NOT EXISTS dungeon_coop_one_active_trainer_idx
  ON dungeon_coop_members(player_id) WHERE active;
CREATE UNIQUE INDEX IF NOT EXISTS dungeon_coop_one_active_pokemon_idx
  ON dungeon_coop_members(pokemon_individual_id) WHERE active;
CREATE INDEX IF NOT EXISTS dungeon_coop_members_instance_idx
  ON dungeon_coop_members(instance_id);
