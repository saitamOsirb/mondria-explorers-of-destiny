import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectPmdoResourceTree } from './audit-pmdo-local.mjs';

test('atlas PNGs never count as verified PMDO maps', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmdo-audit-'));
  try {
    mkdirSync(join(root, 'Tile', '24x24'), { recursive: true });
    writeFileSync(join(root, 'Tile', '24x24', 'TownBase.png'), 'fake');
    writeFileSync(join(root, 'Tile', '24x24', 'PostOffice.png'), 'fake');
    const found = inspectPmdoResourceTree(root);
    assert.deepEqual(found.maps, []);
    assert.deepEqual(found.atlases, ['PostOffice', 'TownBase']);
    assert.equal(found.candidates.every(candidate => candidate.pngFound &&
      !candidate.mapDataVerified), true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('ground sources are listed independently of their atlas filenames', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmdo-audit-ground-'));
  try {
    mkdirSync(join(root, 'Data', 'Ground'), { recursive: true });
    writeFileSync(join(root, 'Data', 'Ground', 'town_square.rsground'), 'fixture');
    assert.deepEqual(inspectPmdoResourceTree(root).maps.map(map => map.id), ['town_square']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
