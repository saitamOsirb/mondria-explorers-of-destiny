#!/usr/bin/env node
/**
 * Synthesise ORIGINAL Mondria dungeon audio without ROM samples or game rips.
 * Run from any directory: node tools/mystery-dungeon/generate-original-audio.mjs
 * Output: client/public/audio/mystery-dungeon/{sfx,stages}/*.wav
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const stageSource = resolve(root, "client/game/src/lobby/stages.ts");
const outputRoot = resolve(root, "client/public/audio/mystery-dungeon");
const RATE = 22_050;
const TAU = Math.PI * 2;

function hash(input) {
  let value = 2_166_136_261;
  for (const letter of input) value = Math.imul(value ^ letter.charCodeAt(0), 16_777_619);
  return value >>> 0;
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x1_0000_0000;
  };
}

function envelope(t, duration, attack = 0.015, release = 0.09) {
  return Math.min(1, t / attack, Math.max(0, (duration - t) / release));
}

function wave(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-0.96, Math.min(0.96, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buffer;
}

function sound(name, duration, tone) {
  const nextRandom = random(hash(name));
  const samples = new Float32Array(Math.round(duration * RATE));
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE;
    const p = t / duration;
    const noise = nextRandom() * 2 - 1;
    const soundSample = tone({ t, p, noise, duration });
    samples[i] = soundSample * envelope(t, duration);
  }
  return wave(samples);
}

const SFX = {
  "walk-grass": [0.13, ({ p, noise }) => noise * 0.12 * (1-p) + Math.sin(TAU * 96 * p) * 0.08],
  "walk-stone": [0.1, ({ t, p, noise }) => noise * 0.18 * (1-p) + Math.sin(TAU * (210 - p*45) * t) * 0.15],
  "walk-snow": [0.16, ({ p, noise }) => noise * 0.10 * Math.sin(Math.PI * p) + Math.sin(TAU * 60 * p) * 0.09],
  "walk-volcanic": [0.14, ({ t, p, noise }) => noise * 0.15 * (1-p) + Math.sin(TAU * (105-p*20) * t) * 0.11],
  "attack-melee": [0.23, ({ t, p, noise }) => Math.sin(TAU * (430-p*330) * t) * 0.22 * (1-p) + noise * 0.05],
  "attack-move": [0.4, ({ t, p }) => (Math.sin(TAU * (240+p*550) * t) + Math.sin(TAU * 360 * t)) * 0.16 * (1-p)],
  "attack-hit": [0.22, ({ t, p, noise }) => noise * 0.3 * (1-p) + Math.sin(TAU * (120-p*70) * t) * 0.22],
  "pokemon-fainted": [0.6, ({ t, p }) => (Math.sin(TAU * (260-p*185) * t) + Math.sin(TAU * (390-p*290) * t)) * 0.18 * (1-p)],
  "item-picked": [0.25, ({ t, p }) => Math.sin(TAU * (510+p*220) * t) * 0.21],
  "stairs": [0.52, ({ t, p }) => (Math.sin(TAU * (215+p*150) * t) + Math.sin(TAU * (430+p*300) * t)) * 0.12],
  "npc-talk": [0.105, ({ t, p }) => (Math.sin(TAU * (440+p*55) * t) + Math.sin(TAU * 660 * t)) * 0.11],
  "mission-accepted": [0.7, ({ t }) => [329.63,392,523.25][Math.min(2, Math.floor(t / 0.22))] === undefined ? 0 :
    Math.sin(TAU * [329.63,392,523.25][Math.min(2, Math.floor(t / 0.22))] * t) * 0.16],
  "mission-complete": [0.95, ({ t }) => Math.sin(TAU * [392,493.88,587.33,783.99][Math.min(3, Math.floor(t / 0.23))] * t) * 0.19],
  "boss-warning": [0.95, ({ t, p }) => (Math.sin(TAU * 78 * t) + Math.sin(TAU * (164-p*31) * t)) * 0.19],
};

function ambientStage(id, biome) {
  const duration = 12;
  const seed = hash(id);
  const nextRandom = random(seed);
  const samples = new Float32Array(duration * RATE);
  const base = biome === "ember" ? 78 : biome === "moonstone" ? 145 : 110;
  const notes = [0, 3, 5, 7, 10, 12];
  const pattern = Array.from({ length: 8 }, () => notes[Math.floor(nextRandom() * notes.length)]);
  const detune = 1 + (seed % 11) / 100;
  const tonic = base * detune;
  // Integer cycles per loop guarantee phase continuity at the seam.
  const drone = Math.round(tonic * duration) / duration;
  const fifth = Math.round(tonic * 1.5 * duration) / duration;
  const pulse = biome === "ember" ? 3 : biome === "moonstone" ? 6 : 4;
  const noise = random(seed ^ 0x10_00_01);
  let filteredNoise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE;
    const noteIndex = Math.floor(t / 1.5);
    const position = (t % 1.5) / 1.5;
    const freq = tonic * Math.pow(2, pattern[noteIndex] / 12);
    const pad = Math.sin(TAU * drone * t) * 0.10 + Math.sin(TAU * fifth * t) * 0.07;
    const noteEnv = Math.pow(Math.sin(Math.PI * position), 2);
    const melody = Math.sin(TAU * freq * t + Math.sin(TAU * 0.25 * t) * 0.12) * noteEnv * 0.075;
    filteredNoise = filteredNoise * 0.995 + (noise() * 2 - 1) * 0.005;
    const atmosphere = filteredNoise * (biome === "ember" ? 0.14 : 0.07);
    const rhythm = Math.sin(TAU * pulse * t) * (biome === "ember" ? 0.035 : 0.012);
    const fade = Math.min(1, t / 0.06, (duration - t) / 0.06);
    samples[i] = (pad + melody + atmosphere + rhythm) * Math.max(0, fade);
  }
  return wave(samples);
}

export async function generateDungeonAudio() {
  const text = await readFile(stageSource, "utf8");
  const stageMatches = [...text.matchAll(/\bid: "([a-z0-9-]+)"[^\n]*\bbiome: "([a-z]+)"/g)];
  const stages = stageMatches.map((match) => ({ id: match[1], biome: match[2] }));
  if (stages.length !== 19 || new Set(stages.map(stage => stage.id)).size !== stages.length)
    throw new Error("Expected 19 unique Red Rescue Team story stage IDs");
  await mkdir(resolve(outputRoot, "sfx"), { recursive: true });
  await mkdir(resolve(outputRoot, "stages"), { recursive: true });
  for (const [cue, [seconds, synth]] of Object.entries(SFX))
    await writeFile(resolve(outputRoot, "sfx", `${cue}.wav`), sound(cue, seconds, synth));
  for (const { id, biome } of stages)
    await writeFile(resolve(outputRoot, "stages", `${id}.wav`), ambientStage(id, biome));
  return { effects: Object.keys(SFX).length, stages: stages.length, outputRoot };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateDungeonAudio().then(console.log).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
