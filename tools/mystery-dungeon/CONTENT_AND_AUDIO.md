# Mondria Mystery Dungeon — campaign content and original audio

This batch complements the existing 19 `Red Rescue Team` story stage definitions.

## What is playable

- The lobby stage detail shows an **original Spanish-language NPC request**.
- Completing a local preview shows that mission's **original NPC response**.
- The local preview sends footsteps, special moves, contact attacks, hit, item,
  stair, mission and boss event cues to the central audio manager.
- The authoritative dungeon UI sends stage, action, walking, damage, floor and
  completion audio events after **accepted server replies**. Audio never
  changes the server state or grants rewards.
- Stage selection chooses an individual stage recording. The shipped
  `pixel-adventure.mp3` remains the fallback until the generated WAV files are
  installed. The in-game mute and volume controls apply to the new audio.

## Generate and install the asset ZIP

These are **33 original procedurally synthesised WAV files**, not game rips.
Each of the 19 stages receives its own 12-second atmospheric loop, with 14
short action effects. The loops are intentionally minimal ambient tracks,
not arrangements of any Nintendo music.

```sh
node tools/mystery-dungeon/generate-original-audio.mjs
node tools/mystery-dungeon/test-original-audio.mjs
```

All files are written under:

`client/mondria-explorers-of-destiny/public/audio/mystery-dungeon/stages/*.wav` and
`client/mondria-explorers-of-destiny/public/audio/mystery-dungeon/sfx/*.wav`.

For manual upload, unpack the supplied ZIP **inside**
`client/mondria-explorers-of-destiny/public/audio/mystery-dungeon/` preserving the `stages/` and `sfx/`
subfolders. No PNG/UI art is changed by this audio batch.

## Mission and Pokémon provenance

- `client/mondria-explorers-of-destiny/src/lobby/stages.ts` and the matching server module
  already define 19 stage IDs, their floors, enemies, bosses and objectives.
- `client/mondria-explorers-of-destiny/src/lobby/campaign-content.ts` adds 19 new Spanish
  mission dialogue pairs with speaker species IDs where applicable. The text
  is written for Mondria, **not a transcription** from the commercial game.
- `speakerSpeciesId: null` deliberately means the player's own partner. It
  is not silently replaced with an arbitrary Pokémon.
- The player and recruit system remains under the authoritative server/DB;
  this content batch **does not** invent catches, alter species records, award
  eggs, finish persistent quests, or bypass stage unlocks.
- English and Portuguese dialogue is intentionally absent until approved
  localization exists; the English/Portuguese UI remains usable without it.

## Original game assets — separate user-owned import

The existing `tools/mystery-dungeon/fetch-pmd-red.mjs` pulls a pinned public
research decompilation outside version control. Publicly accessible research
code does **not** license redistribution of the commercial game scripts,
voices, music, ROM or sound sequences. Keep any user-owned extracted assets
local and out of Git unless their redistribution is authorized. Their import
requires a verified source package and explicit license decision.

## Pending work, not claimed as done

- Persistent server-authoritative mission acceptance and settlement.
- Full NPC interactions/cutscenes and dialogue choices in the expedition.
- Complete recruit/egg/transfer implementation and Pokémon-specific moves.
- Human-authored multilingual scripts and full music composition/mastering.
- Any faithful import of protected original audio or dialogue supplied with
  appropriate rights and exact source version.

## Optimized Explorers title recording

The independent entry uses the existing `pixel-adventure.mp3` recording, not
the Chronicles title track. Generate the equivalent Ogg Opus asset (stereo,
64 kb/s VBR, 48 kHz) from the tracked MP3:

```sh
node tools/mystery-dungeon/optimize-title-audio.mjs
```

The script requires FFmpeg and ffprobe on PATH, validates the codec, duration
and size before replacing the output, and never modifies the source MP3.
Commit `client/mondria-explorers-of-destiny/public/audio/mystery-dungeon/pixel-adventure.opus` if the
recording's redistribution is authorized. Until the optimized asset is
installed, the title automatically falls back to the original MP3. Audio
stops before the independent campaign/awakening begins.
