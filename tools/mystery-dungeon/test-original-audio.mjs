#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateDungeonAudio } from "./generate-original-audio.mjs";

function checksum(bytes) { return createHash("sha256").update(bytes).digest("hex"); }

function validateWav(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WAVE");
  assert.equal(bytes.readUInt32LE(24), 22_050);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt16LE(34), 16);
  assert.equal(bytes.length - 44, bytes.readUInt32LE(40));
  let max = 0;
  for (let i = 44; i < bytes.length; i += 2)
    max = Math.max(max, Math.abs(bytes.readInt16LE(i)));
  assert.ok(max > 1000 && max <= 32767, `invalid signal peak: ${max}`);
}

const testDirectory = dirname(fileURLToPath(import.meta.url));
const stagesSource = await readFile(resolve(testDirectory,
  "../../client/game/src/lobby/stages.ts"), "utf8");
const beatsSource = await readFile(resolve(testDirectory,
  "../../client/game/src/lobby/campaign-content.ts"), "utf8");
const ids = [...stagesSource.matchAll(/\bid: "([a-z0-9-]+)"/g)].map(match => match[1]);
const beatIds = [...beatsSource.matchAll(/^\s{2}"([a-z0-9-]+)": \{ kind:/gm)]
  .map(match => match[1]);
assert.equal(ids.length, 19);
assert.deepEqual(beatIds, ids);
assert.equal([...beatsSource.matchAll(/\bintroEs: "/g)].length, 19);
assert.equal([...beatsSource.matchAll(/\bsuccessEs: "/g)].length, 19);

const first = await generateDungeonAudio();
assert.equal(first.stages, 19);
assert.equal(first.effects, 14);
const stageFiles = ids.map(id => `stages/${id}.wav`);
const cueFiles = ["walk-grass", "walk-stone", "walk-snow", "walk-volcanic",
  "attack-melee", "attack-move", "attack-hit", "pokemon-fainted",
  "item-picked", "stairs", "npc-talk", "mission-accepted",
  "mission-complete", "boss-warning"].map(id => `sfx/${id}.wav`);
const files = [...stageFiles, ...cueFiles];
const digests = [];
for (const path of files) {
  const bytes = await readFile(resolve(first.outputRoot, path));
  validateWav(bytes);
  digests.push(checksum(bytes));
}
const second = await generateDungeonAudio();
for (const [index, path] of files.entries()) {
  const bytes = await readFile(resolve(second.outputRoot, path));
  assert.equal(checksum(bytes), digests[index], `nondeterministic ${path}`);
}
console.log(`Validated ${first.stages} stage loops, ${first.effects} cues and all campaign beats.`);
