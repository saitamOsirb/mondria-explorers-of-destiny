-- The one-time starter choice owns a dungeon-only display name.
-- Previous starters can assign a name once without changing their locked UUID.
ALTER TABLE dungeon_starters ADD COLUMN IF NOT EXISTS nickname VARCHAR(64);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dungeon_starter_nickname_format') THEN
    ALTER TABLE dungeon_starters ADD CONSTRAINT dungeon_starter_nickname_format
      CHECK (nickname IS NULL OR char_length(nickname) BETWEEN 1 AND 16);
  END IF;
END $$;
