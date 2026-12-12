-- Mystery Dungeon voluntary exit is terminal and never awards world progress.
-- Preserve cleared/fainted runs and the unique active-run-per-trainer index.
-- Reconnect can now discard a saved expedition without deleting its audit row.
ALTER TABLE dungeon_runs
  DROP CONSTRAINT IF EXISTS dungeon_runs_status_check;

ALTER TABLE dungeon_runs
  ADD CONSTRAINT dungeon_runs_status_check
  CHECK (status IN ('active', 'cleared', 'fainted', 'abandoned'));
