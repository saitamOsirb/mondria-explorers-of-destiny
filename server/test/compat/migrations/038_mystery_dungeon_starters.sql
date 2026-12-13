-- A trainer commits to one world-owned starter on their first solo expedition.
CREATE TABLE IF NOT EXISTS dungeon_starters (
  player_id BIGINT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  pokemon_individual_id UUID NOT NULL,
  chosen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
